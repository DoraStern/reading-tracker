import {
  addBook,
  addShelfToBook,
  findExisting,
  type BookStatus,
  type NewBook,
} from "./db";

import { addReadingDateIfMissing, updateImportedBookStatus } from "./db";

const STATUS_SHELVES = new Set([
  "read",
  "currently-reading",
  "currently reading",
  "to-read",
  "to read",
  "reading",
]);

function isStatusShelf(name: string) {
  return STATUS_SHELVES.has(name.trim().toLowerCase());
}

type ExternalAuthor = {
  author_name?: string;
  author_url?: string;
  author_id?: string;
  author_image?: string;
  author_description?: string;
};

type ExternalBook = {
  book_title?: string;
  book_description?: string;
  book_url?: string;
  book_image?: string;
  book_series_uri?: string;
  year_first_published?: string | number;
  num_pages?: number;
  genres?: string[];
  author?: ExternalAuthor;
  rating?: number;
  dates_read?: (string | { read_on?: string; date?: string })[];
  date_started?: string[];
  shelves?: string[];
  exclusive_shelf?: string;
};

type BackupBook = NewBook & {
  shelves?: string[];
  reading_dates?: {
    read_on?: string;
    started_on?: string | null;
    finished_on?: string | null;
  }[];
};

function mapShelf(shelf: string): BookStatus {
  const value = shelf.trim().toLowerCase();

  switch (value) {
    case "read":
      return "read";

    case "currently-reading":
      return "reading";

    case "to-read":
      return "to-read";

    default:
      return "to-read";
  }
}

function cleanDate(raw?: string) {
  const value = (raw ?? "").trim();

  // Already in YYYY-MM-DD format
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00Z`);

    if (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    ) {
      return value;
    }
  }

  // Goodreads format: Oct 04, 2023
  const match = value.match(/^([A-Za-z]{3})\s+(\d{1,2}),?\s+(\d{4})$/);

  if (match) {
    const months: Record<string, string> = {
      jan: "01",
      feb: "02",
      mar: "03",
      apr: "04",
      may: "05",
      jun: "06",
      jul: "07",
      aug: "08",
      sep: "09",
      oct: "10",
      nov: "11",
      dec: "12",
    };

    const month = months[match[1].toLowerCase()];
    const day = match[2].padStart(2, "0");
    const year = match[3];

    if (!month) return null;

    const result = `${year}-${month}-${day}`;
    const date = new Date(`${result}T00:00:00Z`);

    if (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === result
    ) {
      return result;
    }
  }

  return null;
}

function isExternal(row: ExternalBook | BackupBook): row is ExternalBook {
  return typeof (row as ExternalBook).book_title === "string";
}

function authorJson(author?: ExternalAuthor): string | null {
  if (!author?.author_name) return null;
  return JSON.stringify([
    {
      name: author.author_name,
      url: author.author_url ?? undefined,
      id: author.author_id,
      image: author.author_image,
      description: author.author_description,
    },
  ]);
}

export async function importBackup(json: string) {
  const parsed = JSON.parse(json) as
    | ExternalBook
    | BackupBook
    | (ExternalBook | BackupBook)[];

  const rows = Array.isArray(parsed) ? parsed : [parsed];

  let imported = 0;
  let updated = 0;
  let skipped = 0;

  for (const row of rows) {
    if (isExternal(row)) {
      const title = row.book_title?.trim();
      const authors = row.author?.author_name ?? "";

      if (!title) {
        skipped++;
        continue;
      }

      const existingId = await findExisting(title, authors, null);

      let id: number;

      if (existingId) {
        id = existingId;

        // Update the existing book's reading status
        if (row.exclusive_shelf) {
          await updateImportedBookStatus(id, mapShelf(row.exclusive_shelf));
        }

        updated++;
      } else {
        id = await addBook({
          title,
          authors,
          authors_json: authorJson(row.author),
          goodreads_url: row.book_url ?? null,
          cover_url: row.book_image ?? null,
          description: row.book_description ?? null,
          page_count: Number(row.num_pages) || null,
          genres: (row.genres ?? []).join(", "),
          series_url: row.book_series_uri ?? null,
          status: mapShelf(row.exclusive_shelf ?? ""),
          rating: Number(row.rating) || null,
        });

        imported++;
      }

      // Import all shelves, including for existing books
      for (const name of row.shelves ?? []) {
        const trimmed = name.trim();
        if (trimmed && !isStatusShelf(trimmed)) {
          await addShelfToBook(id, trimmed);
        }
      }

      // Import reading dates and their matching start dates
      const datesRead = row.dates_read ?? [];
      const datesStarted = row.date_started ?? [];

      const dateCount = Math.max(datesRead.length, datesStarted.length);

      for (let i = 0; i < dateCount; i++) {
        const dateEntry = datesRead[i];

        const finishedValue =
          typeof dateEntry === "string"
            ? dateEntry
            : (dateEntry?.read_on ?? dateEntry?.date);

        const finishedOn = cleanDate(finishedValue);
        const startedOn = cleanDate(datesStarted[i]);

        // A finished book has both dates.
        if (finishedOn) {
          await addReadingDateIfMissing(id, finishedOn, startedOn, finishedOn);
        }
        // A start date without a finish date means the book is still in progress.
        else if (startedOn) {
          await addReadingDateIfMissing(id, startedOn, startedOn, null);
        }
      }

      continue;
    }

    // Internal backup format
    if (!row.title) {
      skipped++;
      continue;
    }

    const existingId = await findExisting(
      row.title,
      row.authors ?? "",
      row.isbn13 ?? null,
    );

    let id: number;

    if (existingId) {
      id = existingId;

      if (row.status) {
        await updateImportedBookStatus(id, row.status);
      }

      updated++;
    } else {
      id = await addBook(row);
      imported++;
    }

    for (const name of row.shelves ?? []) {
      if (!isStatusShelf(name)) {
        await addShelfToBook(id, name);
      }
    }

    for (const date of row.reading_dates ?? []) {
      if (date.read_on) {
        const readOn = cleanDate(date.read_on);

        if (readOn) {
          await addReadingDateIfMissing(
            id,
            readOn,
            cleanDate(date.started_on ?? undefined),
            cleanDate(date.finished_on ?? undefined),
          );
        }
      }
    }
  }

  return { imported, updated, skipped };
}

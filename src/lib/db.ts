import * as SQLite from "expo-sqlite";

export type BookStatus = "to-read" | "reading" | "read";

export type Book = {
  id: number;
  goodreads_url: string | null;
  title: string;
  authors: string | null;
  isbn13: string | null;
  page_count: number | null;
  cover_url: string | null;
  description: string | null;
  genres: string | null;
  status: BookStatus;
  rating: number | null;
  notes: string | null;
  average_rating?: number | null;
  ratings_count?: number | null;
  first_published?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  series?: string | null;
  series_position?: string | null;
  series_url?: string | null;
  authors_json?: string | null;
};

export type NewBook = {
  goodreads_url?: string | null;
  title: string;
  authors?: string | null;
  isbn13?: string | null;
  page_count?: number | null;
  cover_url?: string | null;
  description?: string | null;
  genres?: string | null;
  status?: BookStatus;
  rating?: number | null;
  notes?: string | null;
  average_rating?: number | null;
  ratings_count?: number | null;
  first_published?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  series?: string | null;
  series_position?: string | null;
  series_url?: string | null;
  authors_json?: string | null;
};

export type ReadingDate = {
  id: number;
  book_id: number;
  read_on: string;
  note: string | null;
  started_on?: string | null;
  finished_on?: string | null;
};

export type Shelf = { id: number; name: string };

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync("reading.db");
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS books (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          goodreads_url TEXT,
          title TEXT NOT NULL,
          authors TEXT,
          isbn13 TEXT,
          page_count INTEGER,
          cover_url TEXT,
          description TEXT,
          status TEXT NOT NULL DEFAULT 'to-read',
          current_page INTEGER NOT NULL DEFAULT 0,
          rating REAL,
          started_at TEXT,
          finished_at TEXT,
          notes TEXT
        );
        CREATE TABLE IF NOT EXISTS shelves (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE COLLATE NOCASE
        );
        CREATE TABLE IF NOT EXISTS book_shelves (
          book_id INTEGER NOT NULL,
          shelf_id INTEGER NOT NULL,
          PRIMARY KEY (book_id, shelf_id)
        );
        CREATE TABLE IF NOT EXISTS reading_dates (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          book_id INTEGER NOT NULL,
          read_on TEXT NOT NULL,
          note TEXT
        );
      `);
      const cols = await db.getAllAsync<{ name: string }>(
        "PRAGMA table_info(books)",
      );
      const wanted: [string, string][] = [
        ["genres", "TEXT"],
        ["average_rating", "REAL"],
        ["ratings_count", "INTEGER"],
        ["first_published", "TEXT"],
        ["created_at", "TEXT"],
        ["updated_at", "TEXT"],
        ["series", "TEXT"],
        ["series_position", "TEXT"],
        ["series_url", "TEXT"],
        ["authors_json", "TEXT"],
      ];
      for (const [name, type] of wanted) {
        if (!cols.some((col) => col.name === name)) {
          await db.execAsync(`ALTER TABLE books ADD COLUMN ${name} ${type}`);
        }
      }
      const rdCols = await db.getAllAsync<{ name: string }>(
        "PRAGMA table_info(reading_dates)",
      );
      for (const name of ["started_on", "finished_on"]) {
        if (!rdCols.some((c) => c.name === name)) {
          await db.execAsync(
            `ALTER TABLE reading_dates ADD COLUMN ${name} TEXT`,
          );
        }
      }
      await db.execAsync(
        "UPDATE reading_dates SET finished_on = read_on WHERE finished_on IS NULL AND started_on IS NULL",
      );
      await db.execAsync(`
  UPDATE books SET created_at = datetime('now') WHERE created_at IS NULL;
  UPDATE books SET updated_at = datetime('now') WHERE updated_at IS NULL;
`);
      await db.execAsync(`
        UPDATE books SET status = 'to-read' WHERE status = 'want';
        UPDATE books SET status = 'read' WHERE status = 'finished';
      `);
      return db;
    })();
  }
  return dbPromise;
}

export async function listBooks(status?: BookStatus, shelfId?: number) {
  const db = await getDb();
  if (shelfId) {
    const sql = status
      ? `SELECT b.* FROM books b
         JOIN book_shelves bs ON bs.book_id = b.id
         WHERE bs.shelf_id = ? AND b.status = ?
         ORDER BY b.title COLLATE NOCASE`
      : `SELECT b.* FROM books b
         JOIN book_shelves bs ON bs.book_id = b.id
         WHERE bs.shelf_id = ?
         ORDER BY b.title COLLATE NOCASE`;
    return status
      ? db.getAllAsync<Book>(sql, shelfId, status)
      : db.getAllAsync<Book>(sql, shelfId);
  }
  if (!status) {
    return db.getAllAsync<Book>(
      "SELECT * FROM books ORDER BY title COLLATE NOCASE",
    );
  }
  return db.getAllAsync<Book>(
    "SELECT * FROM books WHERE status = ? ORDER BY title COLLATE NOCASE",
    status,
  );
}

export async function getBook(id: number) {
  const db = await getDb();
  return db.getFirstAsync<Book>("SELECT * FROM books WHERE id = ?", id);
}

export async function addBook(book: NewBook) {
  const db = await getDb();
  const result = await db.runAsync(
    `INSERT INTO books (
      goodreads_url, title, authors, isbn13, page_count, cover_url, description, genres,
      status, rating, notes, average_rating, ratings_count, first_published,
      series, series_position, series_url, authors_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
    book.goodreads_url ?? null,
    book.title,
    book.authors ?? null,
    book.isbn13 ?? null,
    book.page_count ?? null,
    book.cover_url ?? null,
    book.description ?? null,
    book.genres ?? null,
    book.status ?? "to-read",
    book.rating ?? null,
    book.notes ?? null,
    book.average_rating ?? null,
    book.ratings_count ?? null,
    book.first_published ?? null,
    book.series ?? null,
    book.series_position ?? null,
    book.series_url ?? null,
    book.authors_json ?? null,
  );
  return result.lastInsertRowId;
}

export async function updateDetails(
  id: number,
  info: {
    goodreads_url: string;
    authors: string;
    isbn13: string | null;
    page_count: number | null;
    cover_url: string | null;
    description: string;
    genres: string;
    average_rating?: number | null;
    ratings_count?: number | null;
    first_published?: string | null;
    series?: string | null;
    series_position?: string | null;
    series_url?: string | null;
    authors_json?: string | null;
  },
) {
  const db = await getDb();
  await db.runAsync(
    `UPDATE books SET
       goodreads_url = ?, authors = ?, isbn13 = coalesce(?, isbn13), page_count = ?,
       cover_url = ?, description = ?, genres = ?,
       average_rating = ?, ratings_count = ?, first_published = ?,
       series = ?, series_position = ?, series_url = ?, authors_json = ?,
       updated_at = datetime('now')
     WHERE id = ?`,
    info.goodreads_url,
    info.authors,
    info.isbn13,
    info.page_count,
    info.cover_url,
    info.description,
    info.genres,
    info.average_rating ?? null,
    info.ratings_count ?? null,
    info.first_published ?? null,
    info.series ?? null,
    info.series_position ?? null,
    info.series_url ?? null,
    info.authors_json ?? null,
    id,
  );
}

export async function findExisting(
  title: string,
  authors: string,
  isbn13: string | null,
) {
  const db = await getDb();
  if (isbn13) {
    const byIsbn = await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM books WHERE isbn13 = ?",
      isbn13,
    );
    if (byIsbn) return byIsbn.id;
  }
  const byTitle = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM books WHERE title = ? AND ifnull(authors, '') = ?",
    title,
    authors,
  );
  return byTitle?.id ?? null;
}

export async function saveBook(
  id: number,
  fields: { status: BookStatus; rating: number | null; notes: string },
) {
  const db = await getDb();
  await db.runAsync(
    "UPDATE books SET status = ?, rating = ?, notes = ?, updated_at = datetime('now') WHERE id = ?",
    fields.status,
    fields.rating,
    fields.notes,
    id,
  );
}

export async function deleteLibrary() {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM reading_dates");
    await db.runAsync("DELETE FROM book_shelves");
    await db.runAsync("DELETE FROM shelves");
    await db.runAsync("DELETE FROM books");
    // Reset AUTOINCREMENT counters so ids start from 1 again
    await db.runAsync(
      "DELETE FROM sqlite_sequence WHERE name IN ('books', 'shelves', 'reading_dates')",
    );
  });
}

export async function updateImportedBookStatus(id: number, status: BookStatus) {
  const db = await getDb();

  await db.runAsync(
    "UPDATE books SET status = ?, updated_at = datetime('now') WHERE id = ?",
    status,
    id,
  );
}

export async function addReadingDateIfMissing(
  bookId: number,
  readOn: string,
  startedOn: string | null = null,
  finishedOn: string | null = null,
) {
  const db = await getDb();

  // If the date already exists, fill in any missing period dates.
  await db.runAsync(
    `UPDATE reading_dates
     SET
       started_on = COALESCE(started_on, ?),
       finished_on = COALESCE(?, finished_on)
     WHERE book_id = ? AND read_on = ?`,
    startedOn,
    finishedOn,
    bookId,
    readOn,
  );

  // Otherwise, insert a new reading date.
  await db.runAsync(
    `INSERT INTO reading_dates (book_id, read_on, started_on, finished_on)
     SELECT ?, ?, ?, ?
     WHERE NOT EXISTS (
       SELECT 1 FROM reading_dates
       WHERE book_id = ? AND read_on = ?
     )`,
    bookId,
    readOn,
    startedOn,
    finishedOn ?? (startedOn ? null : readOn),
    bookId,
    readOn,
  );
}
export async function removeBook(id: number) {
  const db = await getDb();
  await db.runAsync("DELETE FROM reading_dates WHERE book_id = ?", id);
  await db.runAsync("DELETE FROM book_shelves WHERE book_id = ?", id);
  await db.runAsync("DELETE FROM books WHERE id = ?", id);
}

export async function listShelves() {
  const db = await getDb();
  return db.getAllAsync<Shelf>(
    "SELECT id, name FROM shelves ORDER BY name COLLATE NOCASE",
  );
}

export async function shelvesForBook(bookId: number) {
  const db = await getDb();
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT s.name FROM shelves s
     JOIN book_shelves bs ON bs.shelf_id = s.id
     WHERE bs.book_id = ?
     ORDER BY s.name COLLATE NOCASE`,
    bookId,
  );
  return rows.map((row) => row.name);
}

export async function shelfNamesByBook() {
  const db = await getDb();
  const rows = await db.getAllAsync<{ book_id: number; name: string }>(
    `SELECT bs.book_id, s.name
     FROM book_shelves bs JOIN shelves s ON s.id = bs.shelf_id
     ORDER BY s.name COLLATE NOCASE`,
  );
  const map: Record<number, string[]> = {};
  for (const row of rows) {
    (map[row.book_id] ??= []).push(row.name);
  }
  return map;
}

export async function renameShelf(id: number, name: string) {
  const db = await getDb();
  await db.runAsync("UPDATE shelves SET name = ? WHERE id = ?", [
    name.trim(),
    id,
  ]);
}

export async function deleteShelf(id: number) {
  const db = await getDb();
  await db.runAsync("DELETE FROM book_shelves WHERE shelf_id = ?", [id]);
  await db.runAsync("DELETE FROM shelves WHERE id = ?", [id]);
}

export async function addShelfToBook(bookId: number, rawName: string) {
  const name = rawName.trim();
  if (!name) return;
  const db = await getDb();
  await db.runAsync("INSERT OR IGNORE INTO shelves (name) VALUES (?)", name);
  const shelf = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM shelves WHERE name = ? COLLATE NOCASE",
    name,
  );
  if (!shelf) return;
  await db.runAsync(
    "INSERT OR IGNORE INTO book_shelves (book_id, shelf_id) VALUES (?, ?)",
    bookId,
    shelf.id,
  );
}

export async function removeShelfFromBook(bookId: number, name: string) {
  const db = await getDb();
  await db.runAsync(
    `DELETE FROM book_shelves
     WHERE book_id = ? AND shelf_id = (SELECT id FROM shelves WHERE name = ? COLLATE NOCASE)`,
    bookId,
    name,
  );
}

export async function readingDates(bookId: number) {
  const db = await getDb();
  return db.getAllAsync<ReadingDate>(
    "SELECT * FROM reading_dates WHERE book_id = ? ORDER BY read_on",
    bookId,
  );
}

export async function addReadingDate(bookId: number, readOn: string) {
  const db = await getDb();
  await db.runAsync(
    "INSERT INTO reading_dates (book_id, read_on) VALUES (?, ?)",
    bookId,
    readOn,
  );
}

export async function removeReadingDate(id: number) {
  const db = await getDb();
  await db.runAsync("DELETE FROM reading_dates WHERE id = ?", id);
}

export async function exportLibrary() {
  const books = await listBooks();
  const exported = [];
  for (const book of books) {
    exported.push({
      ...book,
      shelves: await shelvesForBook(book.id),
      reading_dates: await readingDates(book.id),
    });
  }
  return exported;
}

export function displayTitle(b: {
  title: string;
  series?: string | null;
  series_position?: string | null;
}) {
  if (!b.series) return b.title;
  return `${b.title} (${b.series}${b.series_position ? ` #${b.series_position}` : ""})`;
}

export async function listBooksBy(field: "series" | "author", value: string) {
  const db = await getDb();
  if (field === "series") {
    return db.getAllAsync<Book>(
      "SELECT * FROM books WHERE series = ? COLLATE NOCASE ORDER BY CAST(series_position AS REAL), title COLLATE NOCASE",
      value,
    );
  }
  return db.getAllAsync<Book>(
    "SELECT * FROM books WHERE ', ' || ifnull(authors, '') || ', ' LIKE ? ORDER BY title COLLATE NOCASE",
    `%, ${value}, %`,
  );
}

export async function addReadingPeriod(
  bookId: number,
  startedOn: string | null,
  finishedOn: string | null,
) {
  const db = await getDb();
  await db.runAsync(
    "INSERT INTO reading_dates (book_id, read_on, started_on, finished_on) VALUES (?, ?, ?, ?)",
    bookId,
    finishedOn ?? startedOn,
    startedOn,
    finishedOn,
  );
}

export async function lastReadDates() {
  const db = await getDb();
  const rows = await db.getAllAsync<{ book_id: number; d: string }>(
    "SELECT book_id, MAX(COALESCE(finished_on, read_on)) AS d FROM reading_dates GROUP BY book_id",
  );
  const map: Record<number, string> = {};
  for (const r of rows) map[r.book_id] = r.d;
  return map;
}

export type ReadingActivity = {
  id: number;
  book_id: number;
  title: string;
  cover_url: string | null;
  page_count: number | null;
  rating: number | null;
  genres: string | null;
  authors: string | null;
  read_on: string;
  started_on: string | null;
  finished_on: string | null;
};

export async function listReadingActivity(year: number) {
  const db = await getDb();

  return db.getAllAsync<ReadingActivity>(
    `SELECT
       rd.id,
       rd.book_id,
       b.title,
       b.cover_url,
       b.page_count,
       b.rating,
       b.genres,
       b.authors,
       rd.read_on,
       rd.started_on,
       rd.finished_on
     FROM reading_dates rd
     JOIN books b ON b.id = rd.book_id
     WHERE
       (
         COALESCE(rd.started_on, rd.read_on) <= ?
         AND COALESCE(rd.finished_on, rd.read_on) >= ?
       )
     ORDER BY COALESCE(rd.started_on, rd.read_on)`,
    `${year}-12-31`,
    `${year}-01-01`,
  );
}

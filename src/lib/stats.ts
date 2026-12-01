import type { ReadingActivity } from "./db";

export function getReadingSummary(activity: ReadingActivity[]) {
  // Count each book once, even if it has multiple reading dates.
  const uniqueBooks = Array.from(
    new Map(activity.map((item) => [item.book_id, item])).values(),
  );

  const totalPages = uniqueBooks.reduce(
    (sum, book) => sum + (book.page_count ?? 0),
    0,
  );

  const readingDays = new Set(
    activity.map((item) => item.read_on.slice(0, 10)),
  );

  return {
    totalBooks: uniqueBooks.length,
    totalPages,
    readingDays: readingDays.size,
  };
}

export function getBooksForDate(activity: ReadingActivity[], date: string) {
  return activity.filter((book) => {
    const start = book.started_on ?? book.read_on;
    const end = book.finished_on ?? book.read_on;

    return date >= start && date <= end;
  });
}

export function getMonthlyStats(activity: ReadingActivity[], year: number) {
  // Each month gets a set so a book is only counted once.
  const finishedBooks = Array.from({ length: 12 }, () => new Set<number>());

  for (const item of activity) {
    if (!item.finished_on) continue;

    const finishedDate = item.finished_on.slice(0, 10);
    const [finishedYear, month] = finishedDate.split("-").map(Number);

    if (finishedYear !== year || month < 1 || month > 12) continue;

    finishedBooks[month - 1].add(item.book_id);
  }

  return finishedBooks.map((books, index) => ({
    month: String(index + 1).padStart(2, "0"),
    count: books.size,
  }));
}

export function getGenreStats(activity: ReadingActivity[]) {
  const uniqueBooks = Array.from(
    new Map(activity.map((item) => [item.book_id, item])).values(),
  );

  const counts: Record<string, number> = {};

  for (const book of uniqueBooks) {
    if (!book.genres) continue;

    let genres: string[] = [];

    try {
      const parsed = JSON.parse(book.genres);

      if (Array.isArray(parsed)) {
        genres = parsed;
      } else {
        genres = book.genres.split(",");
      }
    } catch {
      genres = book.genres.split(",");
    }

    for (const genre of genres) {
      const name = String(genre).trim();

      if (name) {
        counts[name] = (counts[name] ?? 0) + 1;
      }
    }
  }

  return Object.entries(counts)
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count);
}

import { BIBLIOREADS_BASE } from "./config";

export type SearchHit = {
  title: string;
  author: string;
  cover: string;
  bookURL: string;
  rating: string;
};

export type BookInfo = {
  goodreads_url: string;
  title: string;
  authors: string;
  isbn13: string | null;
  page_count: number | null;
  cover_url: string | null;
  description: string;
  genres: string;
  average_rating: number | null;
  ratings_count: number | null;
  first_published: string | null;
  series: string | null;
  series_position: string | null;
  series_url: string | null;
  authors_json: string | null;
};

function base() {
  return BIBLIOREADS_BASE.replace(/\/$/, "");
}

export function coverProxy(url: string | null) {
  if (!url) return null;
  return `${base()}/api/image-proxy?url=${encodeURIComponent(url)}`;
}

export async function searchBooks(q: string) {
  const res = await fetch(`${base()}/api/search/books`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      queryURL: `https://www.goodreads.com/search?q=${encodeURIComponent(q)}`,
    }),
  });
  const data = await res.json();
  if (data.status !== "Received")
    throw new Error(data.status ?? "Search failed");
  return (data.result ?? []) as SearchHit[];
}

export async function bookDetails(bookURL: string): Promise<BookInfo> {
  const url = bookURL.startsWith("http")
    ? bookURL
    : `https://www.goodreads.com${bookURL}`;
  const res = await fetch(`${base()}/api/book-scraper`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ queryURL: url }),
  });
  const data = await res.json();

  if (data.status !== "Received")
    throw new Error(data.status ?? "Book lookup failed");

  const pages =
    Number(String(data.bookEdition ?? "").match(/(\d+)\s+pages/)?.[1]) || null;
  const authors = (data.author ?? [])
    .map((a: { name?: string }) => a.name)
    .filter(Boolean)
    .join(", ");

  return {
    goodreads_url: url,
    title: data.title,
    authors,
    isbn13: data.isbn13 ?? null,
    page_count: pages,
    cover_url: data.cover ?? null,
    description: data.descText ?? "",
    genres: (data.genres ?? []).join(", "),
    average_rating: Number(data.rating) || null,
    ratings_count:
      Number(String(data.ratingCount ?? "").replace(/[^\d]/g, "")) || null,
    first_published: data.publishDate
      ? new Date(data.publishDate).toISOString().slice(0, 10)
      : null,
    series:
      typeof data.series === "string"
        ? data.series
        : (data.series?.title ?? data.series?.name ?? null),
    series_url: data.seriesURL ?? data.series?.url ?? null,
    series_position:
      data.seriesPosition != null ? String(data.seriesPosition) : null,
    authors_json: JSON.stringify(
      (data.author ?? []).map((a: { name?: string; url?: string }) => ({
        name: a.name,
        url: a.url,
      })),
    ),
  };
}

export type ListBook = {
  title: string;
  cover: string | null;
  bookURL: string;
  author: string;
  rating: string;
};

function toListBooks(list: any[]): ListBook[] {
  return list.map((b) => ({
    title: b.title,
    cover: b.cover ?? null,
    bookURL: b.bookURL ?? b.url ?? "",
    author: String(b.author ?? "")
      .replace(/\s+/g, " ")
      .trim(),
    rating: String(b.rating ?? "")
      .replace(/\s+/g, " ")
      .trim(),
  }));
}

async function post(path: string, body: object) {
  const res = await fetch(`${base()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (data.status !== "Received")
    throw new Error(data.status ?? "Request failed");
  return data;
}

const gr = (path: string) =>
  path.startsWith("http") ? path : `https://www.goodreads.com${path}`;

export async function authorBooks(authorUrl: string, page = 1) {
  const url = gr(authorUrl).replace("/author/show/", "/author/list/");
  const data = await post("/api/author/books", { queryURL: url, page });
  return { books: toListBooks(data.books ?? []), hasMore: !!data.nextPage };
}

function pickBooks(data: any): any[] {
  const arrays = Object.values(data).filter(
    (v): v is any[] =>
      Array.isArray(v) && v.length > 0 && typeof v[0] === "object",
  );
  return arrays.sort((a, b) => b.length - a.length)[0] ?? [];
}

export async function seriesBooks(seriesUrl: string) {
  const data = await post("/api/series-scraper", { queryURL: gr(seriesUrl) });
  console.log(
    "series response:",
    Object.entries(data).map(([k, v]) =>
      Array.isArray(v) ? `${k}[${v.length}]` : k,
    ),
  );
  return toListBooks(pickBooks(data));
}

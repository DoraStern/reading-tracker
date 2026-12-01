// Talks to your import server. Set the base URL (HTTPS in production) and API key.
const BASE_URL = "https://your-server.example.com";
const API_KEY = "same-value-as-server-API_KEY"; // optional; remove the header if the server has no API_KEY

export type ImportProgress = { status: string; booksScraped: number };
export type ImportResult = { books: any[]; warning: string | null };

const headers = { "Content-Type": "application/json", "X-API-Key": API_KEY };
const sleep = (ms: number) =>
  new Promise<void>((r) => setTimeout(() => r(), ms));

/** Accepts "12345", "12345-name", or a full goodreads profile / "my books" URL. */
export function parseUserId(input: string): string | null {
  const m =
    input.match(/\/(?:user\/show|review\/list)\/(\d+)/) ??
    input.match(/^\s*(\d+)(?:-[\w-]*)?\s*$/);
  return m ? m[1] : null;
}

/**
 * Returns the books array (same shape as library.json) plus an optional warning
 * (set when Goodreads rate-limited some books, so the export is partial).
 * Throws on failure or abort.
 */
export async function importFromGoodreads(opts: {
  userId: string;
  cookie: string;
  skipAuthors?: boolean;
  onProgress?: (p: ImportProgress) => void;
  signal?: AbortSignal;
}): Promise<ImportResult> {
  const start = await fetch(`${BASE_URL}/import`, {
    method: "POST",
    headers,
    signal: opts.signal,
    body: JSON.stringify({
      user_id: opts.userId.trim(),
      cookie: opts.cookie.trim(),
      skip_authors: opts.skipAuthors ?? false,
    }),
  });
  if (!start.ok) throw new Error(`Could not start import (${start.status})`);
  const { job_id } = await start.json();

  try {
    while (true) {
      await sleep(3000);
      if (opts.signal?.aborted) throw new Error("Import cancelled");
      const res = await fetch(`${BASE_URL}/import/${job_id}`, {
        headers,
        signal: opts.signal,
      });
      if (!res.ok) throw new Error(`Status check failed (${res.status})`);
      const s = await res.json();
      opts.onProgress?.({ status: s.status, booksScraped: s.books_scraped });

      if (s.status === "failed") throw new Error(s.error ?? "Import failed");
      if (s.status === "done") {
        const r = await fetch(`${BASE_URL}/import/${job_id}/result`, {
          headers,
          signal: opts.signal,
        });
        if (!r.ok) throw new Error(`Could not download result (${r.status})`);
        return { books: await r.json(), warning: s.warning ?? null };
      }
    }
  } finally {
    fetch(`${BASE_URL}/import/${job_id}`, { method: "DELETE", headers }).catch(
      () => {},
    );
  }
}

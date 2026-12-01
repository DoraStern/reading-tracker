import type { BookInfo } from "./biblioreads";

let current: BookInfo | null = null;

export function setPreview(book: BookInfo) {
  current = book;
}

export function getPreview() {
  return current;
}

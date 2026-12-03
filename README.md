# Reading Tracker

A local-first reading tracker for Android and iOS, built with Expo and React Native. Search for books, shelve them, log when you started and finished them, and see your reading habits over the year. Your library lives in an on-device SQLite database, so there is no account and no sync server.

<p align="center">
  <img src="docs/screenshots/library.jpeg" alt="Reading Tracker library screen" width="260" />
</p>

## Features

- **Library with shelves.** Built-in shelves for *All*, *To read*, *Reading* and *Read*, plus your own custom shelves. Each shelf shows a count and the covers of your three most recent books.
- **Book search.** Look up books by title or author. Results include covers and ratings, and you can preview a book before adding it.
- **Sortable shelves.** Shelf pages list covers, ratings, publish dates, page counts and your start and finish dates, with a sort selector (for example by average rating).
- **Rich book details.** Status buttons (*Want to read*, *Currently reading*, *Read*), cover, authors, description, genre chips, page count, ISBN, series and position, average rating and first-published date. A "More by this author" row (and series pages) lets you browse related books.
- **Personal tracking.** Your own star rating, free-text notes, shelf membership, and reading dates (start and finish, with support for re-reads).
- **Stats.** Pick a year and see books finished, pages read and reading days. There is a calendar view (month and week), a books-finished-per-month chart and a genre breakdown. Tap a day to see what you were reading.
- **Backup and restore.** Export your whole library as a JSON file and import it again later. The importer also understands Goodreads-style exports, including shelves and read dates.
- **Refresh metadata.** Re-fetch ratings, series, authors and other details for all books, or only the ones missing data.

## Screenshots

| Library | Shelf | Search |
| :---: | :---: | :---: |
| <img src="docs/screenshots/library.jpeg" width="240" /> | <img src="docs/screenshots/shelf.jpeg" width="240" /> | <img src="docs/screenshots/search.jpeg" width="240" /> |
| *Shelves with cover previews* | *Sortable shelf with ratings and dates* | *Search by title or author* |

| Book details | Genres, shelves, dates | More by this author |
| :---: | :---: | :---: |
| <img src="docs/screenshots/bookdetails.jpeg" width="240" /> | <img src="docs/screenshots/bookdetails2.jpeg" width="240" /> | <img src="docs/screenshots/bookdetails3.jpeg" width="240" /> |
| *Status, rating and description* | *Genres, custom shelves, reading dates* | *Notes and other books by the author* |

| Stats | Reading calendar | Settings |
| :---: | :---: | :---: |
| <img src="docs/screenshots/stats.jpeg" width="240" /> | <img src="docs/screenshots/stats2.jpeg" width="240" /> | <img src="docs/screenshots/settings.jpeg" width="240" /> |
| *Yearly summary* | *Which book you read on which day* | *Backup, import and metadata refresh* |

## Tech stack

- [Expo](https://expo.dev) SDK 58 with [Expo Router](https://docs.expo.dev/router/introduction) (file-based routing, typed routes)
- React Native 0.88, React 19, React Compiler enabled
- [`expo-sqlite`](https://docs.expo.dev/versions/latest/sdk/sqlite/) for local storage
- `expo-document-picker`, `expo-file-system` and `expo-sharing` for backup import and export
- TypeScript

## Getting started

### Prerequisites

- Node.js (a current LTS release) and npm
- For running on a device or emulator: [Android Studio](https://docs.expo.dev/workflow/android-studio-emulator/) and/or [Xcode](https://docs.expo.dev/workflow/ios-simulator/) (macOS only), or an [EAS](https://docs.expo.dev/eas/) account for cloud builds

### Install and run

```bash
npm install
npx expo start
```

The app uses native modules that are not all available in Expo Go (for example `@react-native-cookies/cookies`), so use a development build:

```bash
npm run android   # expo run:android
npm run ios       # expo run:ios
```

Other useful commands:

```bash
npm run lint           # expo lint
npx tsc --noEmit       # type check
npx expo-doctor        # diagnose dependency and config issues
npx expo install --fix # align package versions with the SDK
```

> Always add packages with `npx expo install <package>` so you get the SDK-compatible version.

## Configuration

Book search and metadata come from a [BiblioReads](https://github.com/nesaku/BiblioReads) instance, which scrapes Goodreads. The instance URL is set in one place:

```ts
// src/lib/config.ts
export const BIBLIOREADS_BASE = "https://biblioreads.mooo.com";
```

Public instances can be slow or go offline. To use your own, deploy BiblioReads and change this value. Search, book previews, author and series pages, cover images and the metadata refresh all depend on it. Your library, shelves, notes and stats work offline.

## Importing and exporting data

**Export:** *Settings → Export JSON backup* saves `reading-library-YYYY-MM-DD.json` and opens the share sheet.

**Import:** *Settings → Import JSON backup* accepts either:

- a backup exported from this app, or
- a Goodreads-style export (title, author, shelves, rating, dates read, and so on).

The import reports how many books were imported, updated and skipped. Books that already exist are matched and updated rather than duplicated. Status shelves such as `read`, `currently-reading` and `to-read` map to the built-in statuses, and any other Goodreads shelf becomes a custom shelf.

**Delete:** *Settings → Delete entire library* permanently removes all books, shelves and reading dates from the device. Export a backup first.

## Project structure

```
src/
  app/                  Expo Router screens
    (tabs)/             Library, Search, Stats, Settings
    book/               Book details ([id]) and preview
    shelf/[id].tsx      Books on a shelf
    books/[type].tsx    Books by author or series
  components/           Shared UI (stats charts and calendar, dialogs, Goodreads import)
  lib/
    db.ts               SQLite schema, migrations and queries
    biblioreads.ts      Search and book-detail API client
    import.ts           Goodreads and backup parsing
    importBackup.ts     File picking, export and delete helpers
    stats.ts            Summary, monthly and genre calculations
    config.ts           BiblioReads base URL
  constants/, hooks/    Theme and color-scheme helpers
assets/                 Icons and images
docs/screenshots/       README screenshots
```

## Data and privacy

Everything you add is stored in a local SQLite database (`reading.db`) on your device. The app only makes network requests to the configured BiblioReads instance (and the Goodreads pages it proxies) when you search, preview a book, load covers, or refresh metadata. Nothing is uploaded otherwise.

## Building for release

This project uses [EAS Build](https://docs.expo.dev/build/introduction/):

```bash
npx eas-cli@latest build --platform android
npx eas-cli@latest build --platform ios
```

Before publishing, change the Android package (`com.anonymous.readingtracker`) in `app.json` to your own identifier, and set an iOS bundle identifier.

## License

Released under the [MIT License](LICENSE).
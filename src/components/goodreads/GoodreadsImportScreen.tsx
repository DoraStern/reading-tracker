import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import GoodreadsLogin, { GoodreadsSession } from "./GoodreadsLogin";
import { importFromGoodreads } from "./goodreadsImport";

type Props = {
  /** Receives the books array (same shape as library.json). Plug your existing JSON import in here. */
  onImported: (books: any[]) => void | Promise<void>;
  onClose?: () => void;
};

type Phase = "intro" | "login" | "importing" | "done" | "error";

export default function GoodreadsImportScreen({ onImported, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [count, setCount] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const run = async (session: GoodreadsSession) => {
    setPhase("importing");
    setCount(0);
    setMessage(null);
    abort.current = new AbortController();
    try {
      const { books, warning } = await importFromGoodreads({
        userId: session.userId,
        cookie: session.cookie,
        signal: abort.current.signal,
        onProgress: (p) => setCount(p.booksScraped),
      });
      await onImported(books);
      setCount(books.length);
      setMessage(
        warning
          ? `Imported ${books.length} books, but some couldn't be fetched (Goodreads may be rate-limiting). Run the import again later to get the rest.`
          : `Imported ${books.length} books.`,
      );
      setPhase("done");
    } catch (e: any) {
      if (abort.current?.signal.aborted) {
        setPhase("intro");
      } else {
        setMessage(e?.message ?? "Import failed");
        setPhase("error");
      }
    }
    // `session` goes out of scope here; the cookie is never persisted by the app.
  };

  if (phase === "login") {
    return (
      <GoodreadsLogin onSession={run} onCancel={() => setPhase("intro")} />
    );
  }

  return (
    <View style={styles.root}>
      {phase === "intro" && (
        <>
          <Text style={styles.h1}>Import from Goodreads</Text>
          <Text style={styles.p}>
            Sign in on Goodreads' own page and we'll bring in your shelves,
            ratings and dates. Your password is never stored. A temporary
            session is sent to the import server to read your shelves, then
            discarded. Email or Amazon sign-in works best (Google sign-in is
            often blocked inside in-app browsers).
          </Text>
          <Pressable style={styles.button} onPress={() => setPhase("login")}>
            <Text style={styles.buttonText}>Sign in to Goodreads</Text>
          </Pressable>
        </>
      )}

      {phase === "importing" && (
        <>
          <ActivityIndicator size="large" />
          <Text style={styles.p}>
            {count > 0
              ? `Imported ${count} books so far…`
              : "Finding your shelves…"}
          </Text>
          <Text style={styles.small}>
            Large libraries can take several minutes. Keep the app open.
          </Text>
          <Pressable onPress={() => abort.current?.abort()}>
            <Text style={styles.link}>Cancel</Text>
          </Pressable>
        </>
      )}

      {(phase === "done" || phase === "error") && (
        <>
          <Text style={styles.h1}>
            {phase === "done" ? "Done" : "Import failed"}
          </Text>
          <Text style={styles.p}>{message}</Text>
          {phase === "error" && (
            <Pressable style={styles.button} onPress={() => setPhase("login")}>
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
          )}
          {onClose && (
            <Pressable onPress={onClose}>
              <Text style={styles.link}>Close</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 24, justifyContent: "center", gap: 16 },
  h1: { fontSize: 24, fontWeight: "700" },
  p: { fontSize: 16, color: "#333" },
  small: { fontSize: 13, color: "#777" },
  button: {
    backgroundColor: "#409d69",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  link: { color: "#0a66c2", fontSize: 16, textAlign: "center" },
});

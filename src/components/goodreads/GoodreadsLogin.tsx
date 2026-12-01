import CookieManager from "@react-native-cookies/cookies";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { WebView, WebViewMessageEvent } from "react-native-webview";
import { parseUserId } from "./goodreadsImport";

export type GoodreadsSession = { userId: string; cookie: string };

type Props = {
  onSession: (session: GoodreadsSession) => void;
  onCancel: () => void;
};

const GR = "https://www.goodreads.com";
const SIGN_IN_URL = `${GR}/user/sign_in`;

// Runs inside the page (must be on goodreads.com). /review/list redirects to the
// signed-in user's own shelf (/review/list/<id>...), which gives us the user id.
const PROBE_JS = String.raw`
(async function () {
  function send(o) { window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
  try {
    var r = await fetch('/review/list', { credentials: 'include' });
    var u = r.url || '';
    var m = u.match(/\/review\/list\/(\d+)/);
    if (m) return send({ signedIn: true, userId: m[1] });
    if (/sign_in|\/ap\/|signin/i.test(u)) return send({ signedIn: false, userId: null });
    var links = document.querySelectorAll('header a[href], nav a[href], .siteHeader a[href]');
    for (var i = 0; i < links.length; i++) {
      var h = links[i].getAttribute('href') || '';
      var n = h.match(/\/user\/show\/(\d+)/);
      if (n) return send({ signedIn: true, userId: n[1] });
    }
    send({ signedIn: null, userId: null });
  } catch (e) { send({ signedIn: null, userId: null }); }
})();
true;
`;

export default function GoodreadsLogin({ onSession, onCancel }: Props) {
  const webRef = useRef<any>(null); // loosely typed: WebView's generic ref type differs between versions
  const currentUrl = useRef(SIGN_IN_URL);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ready, setReady] = useState(false); // cookies wiped, safe to show the WebView
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [askId, setAskId] = useState(false);
  const [idInput, setIdInput] = useState("");

  // Start from a clean slate so a leftover session from another account is never picked up.
  useEffect(() => {
    CookieManager.clearAll(true)
      .catch(() => {})
      .finally(() => setReady(true));
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const finish = async (userId: string) => {
    try {
      const jar = await CookieManager.get(GR, true); // includes HttpOnly cookies
      const cookie = Object.values(jar)
        .map((c) => `${c.name}=${c.value}`)
        .join("; ");
      if (!cookie) throw new Error("No session found");
      await CookieManager.clearAll(true).catch(() => {}); // don't leave the session in the WebView
      onSession({ userId, cookie });
    } catch {
      setBusy(false);
      setError("Couldn't read the login session. Please try signing in again.");
    }
  };

  const onContinue = () => {
    setError(null);
    if (!/^https:\/\/www\.goodreads\.com\//.test(currentUrl.current)) {
      setError("Finish signing in first. You should end up back on Goodreads.");
      return;
    }
    setBusy(true);
    timer.current = setTimeout(() => {
      setBusy(false);
      setError(
        "Couldn't confirm the sign-in. Try again, or enter your user ID manually.",
      );
      setAskId(true);
    }, 10000);
    webRef.current?.injectJavaScript(PROBE_JS);
  };

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: { signedIn: boolean | null; userId: string | null };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    if (msg.signedIn === false) {
      setBusy(false);
      setError("You're not signed in yet. Sign in above, then tap Continue.");
    } else if (msg.userId) {
      finish(msg.userId);
    } else {
      setBusy(false);
      setAskId(true); // couldn't detect the id automatically
    }
  };

  const submitManualId = () => {
    const id = parseUserId(idInput);
    if (!id) {
      setError(
        "Paste your profile link or the number from it (goodreads.com/user/show/12345).",
      );
      return;
    }
    setBusy(true);
    finish(id);
  };

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <Pressable onPress={onCancel} hitSlop={12}>
          <Text style={styles.link}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>Sign in to Goodreads</Text>
        <View style={{ width: 48 }} />
      </View>

      {ready ? (
        <WebView
          ref={webRef}
          source={{ uri: SIGN_IN_URL }}
          style={styles.web}
          onNavigationStateChange={(n) => (currentUrl.current = n.url)}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={(req) => /^https?:/.test(req.url)}
          setSupportMultipleWindows={false}
          domStorageEnabled
          thirdPartyCookiesEnabled
        />
      ) : (
        <ActivityIndicator style={styles.web} />
      )}

      <View style={styles.panel}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {askId ? (
          <>
            <Text style={styles.hint}>
              Open your Goodreads profile and paste its link (or the number in
              it) here:
            </Text>
            <TextInput
              style={styles.input}
              value={idInput}
              onChangeText={setIdInput}
              placeholder="https://www.goodreads.com/user/show/12345-name"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable
              style={styles.button}
              onPress={submitManualId}
              disabled={busy}
            >
              <Text style={styles.buttonText}>Use this ID</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.hint}>
              After signing in and landing on Goodreads, tap Continue.
            </Text>
            <Pressable
              style={[styles.button, busy && styles.disabled]}
              onPress={onContinue}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Continue</Text>
              )}
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
  },
  title: { fontSize: 16, fontWeight: "600" },
  link: { color: "#0a66c2", fontSize: 16 },
  web: { flex: 1 },
  panel: {
    padding: 14,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#ccc",
  },
  hint: { color: "#555" },
  error: { color: "#b00020" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10 },
  button: {
    backgroundColor: "#409d69",
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
  },
  disabled: { opacity: 0.6 },
  buttonText: { color: "#fff", fontWeight: "600" },
});

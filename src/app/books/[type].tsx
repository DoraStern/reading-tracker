import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  Text,
  View,
} from "react-native";
import {
  authorBooks,
  bookDetails,
  coverProxy,
  seriesBooks,
  type ListBook,
} from "../../lib/biblioreads";
import { findExisting } from "../../lib/db";
import { setPreview } from "../../lib/preview"; // use the same function search.tsx uses

export default function BooksByScreen() {
  const router = useRouter();
  const { type, url, name } = useLocalSearchParams<{
    type: string;
    url: string;
    name?: string;
  }>();
  const [books, setBooks] = useState<ListBook[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  function parseRating(text: string) {
    const m = text.match(
      /(\d+(?:\.\d+)?)\s*avg rating\s*[—–-]?\s*([\d,]+)\s*ratings?/i,
    );
    return m ? { avg: Number(m[1]), count: m[2] } : null;
  }

  function stars(avg: number) {
    const n = Math.round(avg);
    return "★".repeat(n) + "☆".repeat(5 - n) + `  ${avg.toFixed(2)}`;
  }

  const meta = { color: "#767676", fontSize: 13 };

  async function load(p: number) {
    setLoading(true);
    try {
      if (type === "author") {
        const r = await authorBooks(url, p);
        setBooks((cur) => (p === 1 ? r.books : [...cur, ...r.books]));
        setHasMore(r.hasMore);
      } else {
        setBooks(await seriesBooks(url));
      }
    } catch (e) {
      Alert.alert("Could not load", String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1);
  }, [type, url]);

  async function open(b: ListBook) {
    try {
      const info = await bookDetails(b.bookURL);
      const existing = await findExisting(
        info.title,
        info.authors,
        info.isbn13,
      );
      if (existing) {
        router.push({
          pathname: "/book/[id]",
          params: { id: String(existing) },
        });
      } else {
        setPreview(info);
        router.push({ pathname: "/book/[id]", params: { id: "new" } });
      }
    } catch (e) {
      Alert.alert("Could not open", String(e));
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: name ?? "Books" }} />
      <FlatList
        contentContainerStyle={{
          paddingTop: 25,
          paddingHorizontal: 16,
          paddingBottom: 40,
        }}
        data={books}
        keyExtractor={(b, i) => b.bookURL + i}
        ListEmptyComponent={
          <View>
            {!loading ? (
              <Text style={{ padding: 16 }}>No books found.</Text>
            ) : null}
          </View>
        }
        ListFooterComponent={
          <View>
            {loading ? (
              <ActivityIndicator style={{ padding: 16 }} />
            ) : hasMore ? (
              <Pressable
                onPress={() => {
                  setPage(page + 1);
                  load(page + 1);
                }}
                style={{ padding: 16 }}
              >
                <Text
                  style={{
                    textAlign: "center",
                    color: "#409D69",
                    fontWeight: "600",
                  }}
                >
                  Load more
                </Text>
              </Pressable>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const cover = coverProxy(item.cover);
          return (
            <Pressable
              onPress={() => open(item)}
              style={{ flexDirection: "row", gap: 12, padding: 12 }}
            >
              {cover ? (
                <Image
                  source={{ uri: cover }}
                  style={{ width: 48, height: 72 }}
                />
              ) : (
                <View
                  style={{ width: 48, height: 72, backgroundColor: "#ddd" }}
                />
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontWeight: "700" }}>{item.title}</Text>
                <Text>{item.author}</Text>
                {(() => {
                  const r = parseRating(item.rating);
                  return r ? (
                    <>
                      <Text style={{ color: "#E87400" }}>{stars(r.avg)}</Text>
                      <Text style={meta}>{r.count} ratings</Text>
                    </>
                  ) : item.rating ? (
                    <Text style={meta}>{item.rating}</Text>
                  ) : null;
                })()}
              </View>
            </Pressable>
          );
        }}
      />
    </>
  );
}

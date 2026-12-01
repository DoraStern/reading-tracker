import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  bookDetails,
  coverProxy,
  searchBooks,
  type SearchHit,
} from "../../lib/biblioreads";
import { findExisting } from "../../lib/db";
import { setPreview } from "../../lib/preview";

const COLORS = {
  background: "#FBF9F6",
  paper: "#F7F2ED",
  cell: "#F2ECE7",
  lavender: "#E9DFEC",
  lavenderDark: "#B49ABB",
  plum: "#76647D",
  text: "#514951",
  muted: "#A49AA1",
  border: "#E8DFE7",
  white: "#FFFFFF",
};

export default function SearchScreen() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);

  async function runSearch() {
    const q = query.trim();
    if (!q) return;

    setBusy(true);
    try {
      setHits(await searchBooks(q));
      setSearched(true);
    } catch (error) {
      Alert.alert("Search failed", String(error));
    } finally {
      setBusy(false);
    }
  }

  async function openHit(hit: SearchHit) {
    setBusy(true);

    try {
      const info = await bookDetails(hit.bookURL);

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
        return;
      }

      setPreview(info);
      router.push({
        pathname: "/book/[id]",
        params: { id: "new" },
      });
    } catch (error) {
      Alert.alert("Could not open that book", String(error));
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <View style={{ gap: 24 }}>
      {/* HEADER */}
      <Text
        style={{
          fontSize: 28,
          fontWeight: "700",
          color: COLORS.text,
        }}
      >
        Find a book
      </Text>

      {/* SEARCH CARD */}
      <View
        style={{
          backgroundColor: COLORS.background,
          borderRadius: 22,
          padding: 16,
          gap: 18,
          borderWidth: 1,
          borderColor: COLORS.border,
        }}
      >
        {/* SEARCH INPUT */}
        <View
          style={{
            backgroundColor: COLORS.cell,
            borderRadius: 30,
            borderWidth: 1,
            borderColor: COLORS.border,
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
          }}
        >
          <Text style={{ fontSize: 17, color: COLORS.lavenderDark }}>⌕</Text>

          <TextInput
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              const q = text.trim();

              if (q.length < 2) {
                setHits([]);
                setSearched(false);
                return;
              }

              searchBooks(q)
                .then((results) => {
                  setHits(results);
                  setSearched(true);
                })
                .catch(() => setHits([]));
            }}
            onSubmitEditing={runSearch}
            returnKeyType="search"
            placeholder="Search by book title or author..."
            placeholderTextColor={COLORS.muted}
            style={{
              flex: 1,
              paddingHorizontal: 10,
              paddingVertical: 13,
              fontSize: 14,
              color: COLORS.text,
            }}
          />

          {query.length > 0 && (
            <Pressable
              onPress={() => {
                setQuery("");
                setHits([]);
                setSearched(false);
              }}
            >
              <Text style={{ color: COLORS.muted, fontSize: 18 }}>×</Text>
            </Pressable>
          )}
        </View>

        {/* SEARCH BUTTON */}
        <Pressable
          onPress={runSearch}
          disabled={busy || !query.trim()}
          style={{
            backgroundColor: COLORS.plum,
            borderRadius: 25,
            paddingVertical: 12,
            alignItems: "center",
            opacity: !query.trim() || busy ? 0.55 : 1,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: "600",
              letterSpacing: 1,
              color: COLORS.white,
            }}
          >
            SEARCH
          </Text>
        </Pressable>

        {busy && <ActivityIndicator size="small" color={COLORS.plum} />}
      </View>

      {/* RESULTS HEADER */}
      {hits.length > 0 && (
        <View style={{ gap: 3 }}>
          <Text
            style={{
              fontSize: 10,
              letterSpacing: 2,
              color: COLORS.lavenderDark,
              fontWeight: "700",
            }}
          >
            YOUR DISCOVERIES
          </Text>

          <Text
            style={{
              fontSize: 20,
              fontWeight: "600",
              color: COLORS.text,
            }}
          >
            Search results
          </Text>

          <Text
            style={{
              fontSize: 12,
              color: COLORS.muted,
            }}
          >
            {hits.length} {hits.length === 1 ? "book" : "books"} found
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      style={{
        flex: 1,
        backgroundColor: COLORS.background,
      }}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 70,
        paddingBottom: 40,
        gap: 12,
      }}
      keyboardShouldPersistTaps="handled"
      data={hits}
      keyExtractor={(item) => item.bookURL}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={{ marginBottom: 12 }}
      ListEmptyComponent={
        searched && !busy ? (
          <View
            style={{
              backgroundColor: COLORS.paper,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: COLORS.border,
              padding: 28,
              alignItems: "center",
              gap: 10,
            }}
          >
            <Text style={{ fontSize: 32, color: COLORS.lavenderDark }}>✧</Text>

            <Text
              style={{
                fontSize: 16,
                fontWeight: "600",
                color: COLORS.text,
              }}
            >
              No books found
            </Text>

            <Text
              style={{
                fontSize: 12,
                color: COLORS.muted,
                textAlign: "center",
              }}
            >
              Try searching for another title or author.
            </Text>
          </View>
        ) : undefined
      }
      renderItem={({ item, index }) => {
        const cover = coverProxy(item.cover);

        return (
          <Pressable
            onPress={() => openHit(item)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              padding: 12,
              backgroundColor: COLORS.paper,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: COLORS.border,
              marginBottom: 2,
            }}
          >
            {/* BOOK COVER */}
            {cover ? (
              <Image
                source={{ uri: cover }}
                style={{
                  width: 52,
                  height: 76,
                  borderRadius: 5,
                }}
                resizeMode="cover"
              />
            ) : (
              <View
                style={{
                  width: 52,
                  height: 76,
                  borderRadius: 5,
                  backgroundColor: COLORS.lavender,
                }}
              />
            )}

            {/* BOOK DETAILS */}
            <View style={{ flex: 1, gap: 5 }}>
              <Text
                numberOfLines={2}
                style={{
                  fontWeight: "600",
                  color: COLORS.text,
                  fontSize: 14,
                  lineHeight: 19,
                }}
              >
                {item.title}
              </Text>

              <Text
                numberOfLines={1}
                style={{
                  color: COLORS.muted,
                  fontSize: 12,
                }}
              >
                {item.author}
              </Text>

              <Text
                style={{
                  color: COLORS.lavenderDark,
                  fontSize: 9,
                  letterSpacing: 1,
                  fontWeight: "700",
                }}
              >
                DISCOVER BOOK {String(index + 1).padStart(2, "0")}
              </Text>
            </View>

            <Text
              style={{
                color: COLORS.plum,
                fontSize: 24,
                fontWeight: "300",
              }}
            >
              ›
            </Text>
          </Pressable>
        );
      }}
    />
  );
}

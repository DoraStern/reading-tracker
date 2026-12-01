import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Image, Pressable, Text, View } from "react-native";
import { coverProxy } from "../../lib/biblioreads";
import { listBooks, listShelves, type Book } from "../../lib/db";
import { COLORS } from "../../lib/theme";
type Row = {
  key: string;
  name: string;
  count: number;
  covers: (string | null)[];
};

const builtIn = [
  { key: "all", name: "All" },
  { key: "to-read", name: "To read" },
  { key: "reading", name: "Reading" },
  { key: "read", name: "Read" },
];

// size, left offset, top offset for front, middle, back covers
const slots = [
  { w: 60, h: 90, left: 0, top: 0 },
  { w: 52, h: 78, left: 18, top: 6 },
  { w: 44, h: 66, left: 34, top: 12 },
];

function Covers({ covers }: { covers: (string | null)[] }) {
  const list = covers ?? [];
  const items = list.length ? list.slice(0, 3) : [null];
  return (
    <View style={{ width: 80, height: 90 }}>
      {items.map((uri, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: slots[i].left,
            top: slots[i].top,
            width: slots[i].w,
            height: slots[i].h,
            zIndex: 3 - i,
            borderRadius: 3,
            borderWidth: 1,
            borderColor: "#fff",
            backgroundColor: "#ddd",
            overflow: "hidden",
            elevation: 3 - i,
          }}
        >
          {uri ? (
            <Image source={{ uri }} style={{ width: "100%", height: "100%" }} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

export default function LibraryScreen() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const custom = (await listShelves()).map((s) => ({
          key: String(s.id),
          name: s.name,
        }));
        const all = [...builtIn, ...custom];
        const result = await Promise.all(
          all.map(async (shelf) => {
            const isNum = /^\d+$/.test(shelf.key);
            const status =
              isNum || shelf.key === "all" ? undefined : (shelf.key as any);
            const books: Book[] =
              (await listBooks(
                status,
                isNum ? Number(shelf.key) : undefined,
              )) ?? [];
            // newest first (id is a stand-in for date added)
            const latest = [...books].sort((a, b) => b.id - a.id).slice(0, 3);
            return {
              ...shelf,
              count: books.length,
              covers: latest.map((b) => coverProxy(b.cover_url) ?? null),
            };
          }),
        );
        setRows(result);
      })();
    }, []),
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 70,
        paddingBottom: 40,
      }}
      data={rows}
      keyExtractor={(item) => item.key}
      ListHeaderComponent={
        <View style={{ marginBottom: 20 }}>
          <Text
            style={{
              fontSize: 28,
              fontWeight: "700",
              color: COLORS.text,
            }}
          >
            My books
          </Text>

          <Text
            style={{
              fontSize: 11,
              letterSpacing: 1.5,
              color: COLORS.muted,
              marginTop: 8,
            }}
          >
            MANAGE YOUR BOOKS AND SHELVES
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/shelf/[id]",
              params: { id: item.key, name: item.name },
            })
          }
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
            padding: 16,
            borderBottomWidth: 1,
            borderColor: "#E5E1D8",
          }}
        >
          <Covers covers={item.covers} />

          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: "600", color: "#382110" }}>
              {item.name}
            </Text>

            <Text style={{ marginTop: 4, color: "#767676" }}>
              {item.count} {item.count === 1 ? "book" : "books"}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

import {
  Stack,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Image, Pressable, Text, View } from "react-native";
import ActionMenu from "../../components/ActionMenu1";
import ConfirmDialog from "../../components/ConfirmDialog";
import PromptDialog from "../../components/PromptDialog";
import { coverProxy } from "../../lib/biblioreads";
import {
  deleteShelf,
  lastReadDates,
  listBooks,
  readingDates,
  renameShelf,
  type Book,
} from "../../lib/db";
import { COLORS } from "../../lib/theme";

// Field names are guesses; change them to match your books table.
const sorts = [
  { label: "Date updated", key: "updated_at" },
  { label: "Title", key: "title" },
  { label: "Author", key: "authors" },
  { label: "Average rating", key: "average_rating" },
  { label: "Number of ratings", key: "ratings_count" },
  { label: "Page count", key: "page_count" },
  { label: "Date added", key: "created_at" },
  { label: "Date read", key: "last_read" },
];

function sortBooks(books: Book[], key: string, dir: "asc" | "desc") {
  return [...books].sort((a: any, b: any) => {
    const x = a[key],
      y = b[key];
    if (x == null && y == null) return 0;
    if (x == null) return 1; // missing values always last
    if (y == null) return -1;
    const r = typeof x === "string" ? x.localeCompare(y) : x - y;
    return dir === "asc" ? r : -r;
  });
}

function stars(rating?: number | null) {
  if (rating == null) return "No rating";
  const n = Math.round(rating);
  return "★".repeat(n) + "☆".repeat(5 - n) + `  ${rating.toFixed(2)}`;
}

function fmtDate(value?: string | number | null) {
  if (!value) return "Unknown";
  const d = new Date(value);
  return isNaN(d.getTime()) ? String(value) : d.toLocaleDateString();
}

export default function ShelfScreen() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);

  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const custom = /^\d+$/.test(id);
  const [books, setBooks] = useState<Book[]>([]);
  const [sortKey, setSortKey] = useState(
    id === "read" ? "last_read" : "created_at",
  );
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [showSort, setShowSort] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(name ?? "");

  useFocusEffect(
    useCallback(() => {
      const status = custom || id === "all" ? undefined : (id as any);
      Promise.all([
        listBooks(status, custom ? Number(id) : undefined),
        lastReadDates(),
      ]).then(async ([bs, map]) => {
        const withDates = await Promise.all(
          bs.map(async (b) => {
            const periods = await readingDates(b.id);
            // Most recent period: latest finish date, otherwise latest start date
            const latest = [...periods].sort((p, q) =>
              String(q.finished_on ?? q.started_on ?? "").localeCompare(
                String(p.finished_on ?? p.started_on ?? ""),
              ),
            )[0];
            return {
              ...b,
              last_read: map[b.id] ?? null,
              started_on: latest?.started_on ?? null,
              finished_on: latest?.finished_on ?? null,
            } as any;
          }),
        );
        setBooks(withDates);
      });
    }, [id]),
  );

  function pickSort(key: string) {
    if (key === sortKey) setDir(dir === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setDir(key === "title" || key === "authors" ? "asc" : "desc");
    }
    setShowSort(false);
  }

  async function saveName() {
    if (!title.trim()) return;
    await renameShelf(Number(id), title);
    setEditing(false);
    router.setParams({ name: title.trim() });
  }

  // iOS can't show two modals at once, so wait for the menu to finish closing.
  function openRename() {
    setMenuOpen(false);
    setTimeout(() => setRenameOpen(true), 200);
  }

  function openDelete() {
    setMenuOpen(false);
    setTimeout(() => setConfirmOpen(true), 200);
  }

  async function renameConfirmed(newName: string) {
    setRenameOpen(false);
    await renameShelf(Number(id), newName);
    router.setParams({ name: newName });
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <Stack.Screen
        options={{
          title: name ?? "Shelf",
          headerStyle: { backgroundColor: COLORS.background },
          headerShadowVisible: false,
          headerTintColor: COLORS.plum,
          headerTitleStyle: { color: COLORS.text },
          headerRight: custom
            ? () => (
                <Pressable
                  onPress={() => setMenuOpen(true)}
                  hitSlop={12}
                  style={{ paddingHorizontal: 8 }}
                >
                  <Text
                    style={{ fontSize: 26, color: COLORS.text, lineHeight: 28 }}
                  >
                    ⋯
                  </Text>
                </Pressable>
              )
            : undefined,
        }}
      />

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          padding: 12,
          borderBottomWidth: 1,
          borderBottomColor: COLORS.border,
        }}
      >
        <Pressable onPress={() => setShowSort(!showSort)} style={{ flex: 1 }}>
          <Text style={{ color: COLORS.plum, fontWeight: "600" }}>
            Sort: {sorts.find((s) => s.key === sortKey)?.label}{" "}
            {showSort ? "▴" : "▾"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setDir(dir === "asc" ? "desc" : "asc")}
          hitSlop={8}
          style={{
            paddingVertical: 6,
            paddingHorizontal: 12,
          }}
        >
          <Text style={{ color: COLORS.plum, fontWeight: "600" }}>
            {dir === "asc" ? "↑↓" : "↓↑"}
          </Text>
        </Pressable>
      </View>
      {showSort
        ? sorts.map((s) => (
            <Pressable
              key={s.key}
              onPress={() => pickSort(s.key)}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 24,
                backgroundColor:
                  s.key === sortKey ? COLORS.lavender : "transparent",
              }}
            >
              <Text
                style={{
                  color: COLORS.text,
                  fontWeight: s.key === sortKey ? "700" : "400",
                }}
              >
                {s.label}
              </Text>
            </Pressable>
          ))
        : null}

      <FlatList
        data={sortBooks(books, sortKey, dir)}
        keyExtractor={(b) => String(b.id)}
        ListEmptyComponent={
          <Text style={{ padding: 16, color: COLORS.muted }}>
            No books here.
          </Text>
        }
        renderItem={({ item }) => {
          const cover = coverProxy(item.cover_url);
          const started = (item as any).started_on;
          const finished = (item as any).finished_on;
          return (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/book/[id]",
                  params: { id: String(item.id) },
                })
              }
              style={{
                flexDirection: "row",
                gap: 12,
                padding: 12,
                borderBottomWidth: 1,
                borderBottomColor: COLORS.border,
              }}
            >
              {cover ? (
                <Image
                  source={{ uri: cover }}
                  style={{ width: 96, aspectRatio: 2 / 3 }}
                  resizeMode="contain"
                />
              ) : (
                <View
                  style={{
                    width: 96,
                    aspectRatio: 2 / 3,
                    backgroundColor: COLORS.lavender,
                  }}
                />
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontWeight: "700", color: COLORS.text }}>
                  {item.title}
                </Text>
                <Text style={{ color: COLORS.text }}>{item.authors}</Text>
                <Text style={{ color: COLORS.accent }}>
                  {stars((item as any).average_rating)}
                </Text>

                <Text style={meta}>
                  Published {fmtDate((item as any).first_published)}
                </Text>
                <Text style={meta}>
                  {item.page_count
                    ? `${item.page_count} pages`
                    : "Page count unknown"}
                </Text>
                <Text style={meta}>
                  {id === "read" ? (
                    <View style={{ flexDirection: "column", gap: 2 }}>
                      {started && finished ? (
                        <Text style={meta}>
                          Started reading {fmtDate(started)}
                        </Text>
                      ) : null}
                      {finished ? (
                        <Text style={{ ...meta, fontWeight: "bold" }}>
                          Finished reading {fmtDate(finished)}
                        </Text>
                      ) : null}
                    </View>
                  ) : (
                    <Text style={meta}>
                      Updated {fmtDate((item as any).updated_at)}
                    </Text>
                  )}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
      <ActionMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        items={[
          { label: "Rename shelf", icon: "✏️", onPress: openRename },
          {
            label: "Delete shelf",
            icon: "🗑",
            destructive: true,
            onPress: openDelete,
          },
        ]}
      />

      <PromptDialog
        visible={renameOpen}
        title="Rename shelf"
        initialValue={name ?? ""}
        placeholder="Shelf name"
        onSubmit={renameConfirmed}
        onCancel={() => setRenameOpen(false)}
      />

      <ConfirmDialog
        visible={confirmOpen}
        icon="🗂"
        destructive
        title="Delete shelf?"
        message="Books stay in your library."
        confirmLabel="Delete"
        onConfirm={async () => {
          setConfirmOpen(false);
          await deleteShelf(Number(id));
          router.back();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </View>
  );
}

const meta = { color: COLORS.muted, fontSize: 13 };

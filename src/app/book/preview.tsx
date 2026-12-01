import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { coverProxy, type BookInfo } from "../../lib/biblioreads";
import {
  addBook,
  addShelfToBook,
  listShelves,
  type BookStatus,
} from "../../lib/db";
import { getPreview } from "../../lib/preview";

const statuses: BookStatus[] = ["to-read", "reading", "read"];

export default function PreviewScreen() {
  const router = useRouter();
  const [info, setInfo] = useState<BookInfo | null>(null);
  const [shelves, setShelves] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [shelfInput, setShelfInput] = useState("");

  useEffect(() => {
    setInfo(getPreview());
    listShelves().then((rows) => setShelves(rows.map((row) => row.name)));
  }, []);

  if (!info)
    return <Text style={{ padding: 16 }}>Open a book from search first.</Text>;
  const cover = coverProxy(info.cover_url);

  function toggle(name: string) {
    setSelected((current) =>
      current.includes(name)
        ? current.filter((shelf) => shelf !== name)
        : [...current, name],
    );
  }

  function addTypedShelf() {
    const name = shelfInput.trim();
    if (!name) return;
    setShelves((current) =>
      current.includes(name) ? current : [...current, name],
    );
    setSelected((current) =>
      current.includes(name) ? current : [...current, name],
    );
    setShelfInput("");
  }

  async function addWithStatus(status: BookStatus) {
    if (!info) return;
    const title = info.title;
    if (!title) {
      Alert.alert("Could not add", "Book title is missing.");
      return;
    }
    const id = await addBook({ ...info, title, status });
    for (const name of selected) await addShelfToBook(id, name);
    router.replace({ pathname: "/book/[id]", params: { id: String(id) } });
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
    >
      {cover ? (
        <Image
          source={{ uri: cover }}
          style={{
            width: 160,
            height: 240,
            alignSelf: "center",
            borderRadius: 8,
          }}
        />
      ) : null}
      <Text style={{ fontSize: 22, fontWeight: "700" }}>{info.title}</Text>
      <Text>{info.authors}</Text>
      <Text>
        {info.page_count ? `${info.page_count} pages` : "Page count unknown"}
      </Text>
      {info.isbn13 ? <Text>ISBN {info.isbn13}</Text> : null}
      {info.genres ? <Text>{info.genres}</Text> : null}
      {info.description ? <Text>{info.description}</Text> : null}

      <Text style={{ fontWeight: "700" }}>Shelves</Text>
      <View style={{ flexDirection: "row", gap: 12, flexWrap: "wrap" }}>
        {shelves.map((name) => (
          <Pressable
            key={name}
            onPress={() => toggle(name)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 16,
              backgroundColor: selected.includes(name) ? "#222" : "#eee",
            }}
          >
            <Text style={{ color: selected.includes(name) ? "white" : "#222" }}>
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          value={shelfInput}
          onChangeText={setShelfInput}
          placeholder="New shelf"
          style={input}
        />
        <Pressable onPress={addTypedShelf} style={button}>
          <Text style={buttonText}>Add</Text>
        </Pressable>
      </View>

      <Text>Choosing one status adds the book. It can only have one.</Text>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {statuses.map((status) => (
          <Pressable
            key={status}
            style={button}
            onPress={() =>
              addWithStatus(status).catch((e) =>
                Alert.alert("Could not add", String(e)),
              )
            }
          >
            <Text style={buttonText}>{status}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const button = {
  backgroundColor: "#222",
  paddingHorizontal: 14,
  paddingVertical: 10,
  borderRadius: 8,
};
const buttonText = { color: "white" };
const input = {
  flex: 1,
  borderWidth: 1,
  borderColor: "#ccc",
  borderRadius: 8,
  padding: 10,
};

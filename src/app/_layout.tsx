import { Ionicons } from "@expo/vector-icons";
import { Stack, usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const TABS = [
  { label: "Library", path: "/", icon: "library-outline" },
  { label: "Search", path: "/search", icon: "search-outline" },
  { label: "Stats", path: "/stats", icon: "stats-chart-outline" },
  { label: "Settings", path: "/settings", icon: "settings-outline" },
] as const;

function BottomBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [kbOpen, setKbOpen] = useState(false);

  useEffect(() => {
    const a = Keyboard.addListener("keyboardDidShow", () => setKbOpen(true));
    const b = Keyboard.addListener("keyboardDidHide", () => setKbOpen(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  if (kbOpen) return null; // don't float above the keyboard

  // Detail screens count as "Library" so a tab always looks active
  const activePath =
    TABS.find((t) => t.path !== "/" && pathname.startsWith(t.path))?.path ??
    "/";

  return (
    <View style={{ backgroundColor: "#000" }}>
      <View
        style={{
          flexDirection: "row",
          backgroundColor: "#fff",
          borderTopWidth: 1,
          borderTopColor: "#ddd",
        }}
      >
        {TABS.map((t) => {
          const active = t.path === activePath;
          const color = active ? "#222" : "#999";
          return (
            <Pressable
              key={t.path}
              onPress={() => router.navigate(t.path)}
              style={{ flex: 1, alignItems: "center", paddingVertical: 8 }}
            >
              <Ionicons name={t.icon} size={24} color={color} />
              <Text style={{ fontSize: 11, color }}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {/* black strip behind the system nav buttons */}
      <View style={{ height: insets.bottom, backgroundColor: "#000" }} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="import" options={{ title: "Import" }} />
          <Stack.Screen
            name="book/[id]"
            options={{
              title: "",
              headerStyle: { backgroundColor: "#F4F1EA" },
              headerTintColor: "#382110",
              headerShadowVisible: false,
            }}
          />
          <Stack.Screen name="shelf/[id]" options={{ title: "Shelf" }} />
          <Stack.Screen name="books/[type]" options={{ title: "Books" }} />
        </Stack>
      </View>
      <BottomBar />
    </View>
  );
}

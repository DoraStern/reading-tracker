import { useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { bookDetails, searchBooks } from "../../lib/biblioreads";
import { listBooks, updateDetails } from "../../lib/db";
import { importBackup } from "../../lib/import";
import {
  confirmDeleteLibrary,
  exportBackupFile,
  pickBackupFile,
} from "../../lib/importBackup";
import { COLORS } from "../../lib/theme";

export default function SettingsScreen() {
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState("");
  const [running, setRunning] = useState(false);
  const stop = useRef(false);

  async function updateAll(onlyMissing: boolean) {
    stop.current = false;
    setRunning(true);

    const books = (await listBooks()).filter(
      (b) => !onlyMissing || b.average_rating == null,
    );

    let ok = 0;
    let failed = 0;

    for (let i = 0; i < books.length; i++) {
      if (stop.current) break;

      setProgress(`Updating ${i + 1} of ${books.length}…`);

      try {
        const b = books[i];
        const url =
          b.goodreads_url ||
          (await searchBooks(b.isbn13 || b.title))[0]?.bookURL;

        if (!url) {
          failed++;
          continue;
        }

        await updateDetails(b.id, await bookDetails(url));
        ok++;
      } catch {
        failed++;
      }

      await new Promise((r) => setTimeout(r, 400));
    }

    setProgress(
      `Done: ${ok} updated, ${failed} failed${stop.current ? " (stopped)" : ""}`,
    );

    setRunning(false);
  }

  async function exportJson() {
    try {
      await exportBackupFile();
      setMessage("Backup exported successfully.");
    } catch (error) {
      Alert.alert("Export failed", String(error));
    }
  }

  function confirmUpdate() {
    Alert.alert(
      "Update book details",
      "Fetch ratings, series, authors and more from Goodreads.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Only missing", onPress: () => updateAll(true) },
        { text: "All books", onPress: () => updateAll(false) },
      ],
    );
  }

  async function importJson() {
    try {
      const text = await pickBackupFile();

      if (text === null) return;

      const result = await importBackup(text);

      setMessage(
        `Imported: ${result.imported}\n` +
          `Updated: ${result.updated}\n` +
          `Skipped: ${result.skipped}`,
      );
    } catch (error) {
      Alert.alert("Import failed", String(error));
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 70,
        paddingBottom: 40,
        gap: 20,
      }}
    >
      {/* HEADER */}
      <View style={{ gap: 5 }}>
        <Text
          style={{
            fontSize: 28,
            fontWeight: "700",
            color: COLORS.text,
          }}
        >
          Settings
        </Text>

        <Text
          style={{
            fontSize: 11,
            letterSpacing: 1.5,
            color: COLORS.muted,
          }}
        >
          MANAGE YOUR READING LIBRARY
        </Text>
      </View>

      {/* BACKUP SECTION */}
      <View style={section}>
        <View style={{ gap: 4 }}>
          <Text style={eyebrow}>YOUR DATA</Text>
          <Text style={sectionTitle}>Library backup</Text>
          <Text style={description}>
            Keep your reading library safe by importing or exporting a backup.
          </Text>
        </View>

        <SettingsButton
          title="Import JSON backup"
          subtitle="Restore books from a backup file"
          icon="↓"
          onPress={importJson}
        />

        <SettingsButton
          title="Export JSON backup"
          subtitle="Save a copy of your library"
          icon="↑"
          onPress={exportJson}
        />
      </View>

      {/* GOODREADS SECTION */}
      <View style={section}>
        <View style={{ gap: 4 }}>
          <Text style={eyebrow}>BOOK INFORMATION</Text>
          <Text style={sectionTitle}>Goodreads updates</Text>
          <Text style={description}>
            Fetch ratings, series, authors and other missing book details.
          </Text>
        </View>

        <SettingsButton
          title={running ? "Stop updating" : "Update book details"}
          subtitle={
            running
              ? "Stop the current update process"
              : "Refresh information for your books"
          }
          icon={running ? "×" : "↻"}
          onPress={running ? () => (stop.current = true) : confirmUpdate}
          active={running}
        />

        {progress !== "" && (
          <View style={statusBox}>
            <Text style={statusLabel}>UPDATE STATUS</Text>
            <Text style={statusText}>{progress}</Text>
          </View>
        )}
      </View>

      {/* FEEDBACK */}
      {message !== "" && (
        <View style={statusBox}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text style={statusLabel}>NOTIFICATION</Text>
            <Pressable onPress={() => setMessage("")}>
              <Text style={{ color: COLORS.muted, fontSize: 20 }}>×</Text>
            </Pressable>
          </View>
          <Text style={statusText}>{message}</Text>
        </View>
      )}

      {/* DANGER ZONE */}
      <View
        style={[
          section,
          {
            backgroundColor: "#FAF4F2",
            borderColor: "#EBDDDD",
          },
        ]}
      >
        <View style={{ gap: 4 }}>
          <Text style={sectionTitle}>Delete library</Text>

          <Text style={description}>
            Permanently remove your entire reading library and its data. This
            action cannot be undone.
          </Text>
        </View>

        <Pressable
          onPress={() =>
            confirmDeleteLibrary(() => setMessage("Library deleted."))
          }
          style={({ pressed }) => ({
            backgroundColor: COLORS.dangerLight,
            padding: 15,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: "#EBDDDD",
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text
              style={{
                color: COLORS.danger,
                fontWeight: "600",
                fontSize: 14,
              }}
            >
              Delete entire library
            </Text>

            <Text style={{ color: COLORS.danger, fontSize: 20 }}>›</Text>
          </View>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function SettingsButton({
  title,
  subtitle,
  icon,
  onPress,
  active = false,
}: {
  title: string;
  subtitle: string;
  icon: string;
  onPress: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 13,
        padding: 14,
        backgroundColor: pressed ? COLORS.lavender : COLORS.paper,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: COLORS.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 13,
          backgroundColor: active ? COLORS.plum : COLORS.lavender,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          style={{
            fontSize: 23,
            color: active ? COLORS.white : COLORS.plum,
          }}
        >
          {icon}
        </Text>
      </View>

      <View style={{ flex: 1, gap: 4 }}>
        <Text
          style={{
            fontSize: 14,
            fontWeight: "600",
            color: COLORS.text,
          }}
        >
          {title}
        </Text>

        <Text
          style={{
            fontSize: 11,
            color: COLORS.muted,
          }}
        >
          {subtitle}
        </Text>
      </View>

      <Text style={{ fontSize: 22, color: COLORS.lavenderDark }}>›</Text>
    </Pressable>
  );
}

const section = {
  backgroundColor: COLORS.white,
  borderRadius: 22,
  padding: 16,
  gap: 14,
  borderWidth: 1,
  borderColor: COLORS.border,
};

const eyebrow = {
  fontSize: 10,
  letterSpacing: 2,
  color: COLORS.lavenderDark,
  fontWeight: "700" as const,
};

const sectionTitle = {
  fontSize: 23,
  fontWeight: "500" as const,
  color: COLORS.text,
  letterSpacing: -0.5,
};

const description = {
  fontSize: 12,
  lineHeight: 19,
  color: COLORS.muted,
};

const statusBox = {
  backgroundColor: "#F2ECEF",
  padding: 14,
  borderRadius: 14,
  borderWidth: 1,
  borderColor: COLORS.border,
  gap: 7,
};

const statusLabel = {
  fontSize: 10,
  letterSpacing: 1.5,
  color: COLORS.lavenderDark,
  fontWeight: "700" as const,
};

const statusText = {
  fontSize: 13,
  lineHeight: 19,
  color: COLORS.text,
};

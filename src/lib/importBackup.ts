import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Alert, Platform } from "react-native";
import { deleteLibrary, exportLibrary } from "./db";

export async function pickBackupFile(): Promise<string | null> {
  try {
    if (Platform.OS === "android") {
      // Use Expo's native Android file picker
      const picked = await File.pickFileAsync();

      if (picked.canceled) return null;

      return await picked.result.text();
    }

    // iOS fallback
    const picked = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      type: ["application/json", "text/plain", "*/*"],
      multiple: false,
    });

    if (picked.canceled) return null;

    const file = new File(picked.assets[0].uri);

    return await file.text();
  } catch (error) {
    console.error("File reading error:", error);
    throw error;
  }
}

export async function exportBackupFile(): Promise<boolean> {
  const data = await exportLibrary();
  const json = JSON.stringify(data, null, 2);

  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `reading-library-${stamp}.json`);

  if (file.exists) file.delete();
  file.create();
  file.write(json);

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device");
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    dialogTitle: "Export reading library",
    UTI: "public.json", // iOS
  });

  return true;
}

export function confirmDeleteLibrary(onDeleted?: () => void) {
  Alert.alert(
    "Delete entire library?",
    "This permanently removes all books, shelves and reading dates from this device. Export a backup first if you want to keep them.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete everything",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteLibrary();
            onDeleted?.();
          } catch (e) {
            console.error("Delete failed:", e);
            Alert.alert("Error", "Could not delete the library.");
          }
        },
      },
    ],
  );
}

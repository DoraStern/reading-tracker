import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { Platform } from "react-native";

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

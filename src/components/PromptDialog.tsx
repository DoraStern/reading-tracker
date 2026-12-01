import { useEffect, useState } from "react";
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    Text,
    TextInput,
    View,
} from "react-native";
import { COLORS } from "../lib/theme";

type Props = {
  visible: boolean;
  title: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
};

export default function PromptDialog({
  visible,
  title,
  initialValue = "",
  placeholder,
  confirmLabel = "Save",
  onSubmit,
  onCancel,
}: Props) {
  const [value, setValue] = useState(initialValue);

  // Reset the field every time the dialog opens
  useEffect(() => {
    if (visible) setValue(initialValue);
  }, [visible, initialValue]);

  const canSave = value.trim().length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <Pressable
          onPress={onCancel}
          style={{
            flex: 1,
            backgroundColor: "rgba(81, 73, 81, 0.45)",
            justifyContent: "center",
            padding: 28,
            paddingBottom: 120, // sits a bit high so the keyboard doesn't cover it
          }}
        >
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: COLORS.background,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: COLORS.border,
              padding: 22,
              gap: 14,
              elevation: 8,
              shadowColor: "#000",
              shadowOpacity: 0.15,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 6 },
            }}
          >
            <Text
              style={{
                fontSize: 20,
                fontWeight: "600",
                color: COLORS.text,
                textAlign: "center",
                letterSpacing: -0.3,
              }}
            >
              {title}
            </Text>

            <TextInput
              value={value}
              onChangeText={setValue}
              placeholder={placeholder}
              placeholderTextColor={COLORS.muted}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={() => canSave && onSubmit(value.trim())}
              style={{
                borderWidth: 1,
                borderColor: COLORS.lavenderDark,
                backgroundColor: COLORS.white,
                color: COLORS.text,
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 12,
                fontSize: 16,
              }}
            />

            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable
                onPress={onCancel}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 13,
                  borderRadius: 24,
                  backgroundColor: pressed
                    ? COLORS.lavenderDark
                    : COLORS.lavender,
                  alignItems: "center",
                })}
              >
                <Text style={{ color: COLORS.plum, fontWeight: "600" }}>
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                disabled={!canSave}
                onPress={() => onSubmit(value.trim())}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: 13,
                  borderRadius: 24,
                  backgroundColor: COLORS.plum,
                  opacity: !canSave ? 0.4 : pressed ? 0.85 : 1,
                  alignItems: "center",
                })}
              >
                <Text style={{ color: COLORS.white, fontWeight: "600" }}>
                  {confirmLabel}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

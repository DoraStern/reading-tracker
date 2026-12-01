import { Modal, Pressable, Text, View } from "react-native";
import { COLORS } from "../lib/theme";

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  icon?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  icon,
  onConfirm,
  onCancel,
}: Props) {
  const accent = destructive ? COLORS.selected : COLORS.plum;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      {/* Backdrop: tap outside to cancel */}
      <Pressable
        onPress={onCancel}
        style={{
          flex: 1,
          backgroundColor: "rgba(81, 73, 81, 0.45)",
          justifyContent: "center",
          padding: 28,
        }}
      >
        {/* Card: swallow taps so they don't reach the backdrop */}
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: COLORS.background,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: COLORS.border,
            padding: 22,
            alignItems: "center",
            gap: 10,
            elevation: 8,
            shadowColor: "#000",
            shadowOpacity: 0.15,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
          }}
        >
          {icon ? (
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: destructive ? "#F8E6E6" : COLORS.lavender,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 4,
              }}
            >
              <Text style={{ fontSize: 22 }}>{icon}</Text>
            </View>
          ) : null}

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

          {message ? (
            <Text
              style={{
                fontSize: 14,
                lineHeight: 20,
                color: COLORS.muted,
                textAlign: "center",
              }}
            >
              {message}
            </Text>
          ) : null}

          <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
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
                {cancelLabel}
              </Text>
            </Pressable>

            <Pressable
              onPress={onConfirm}
              style={({ pressed }) => ({
                flex: 1,
                paddingVertical: 13,
                borderRadius: 24,
                backgroundColor: accent,
                opacity: pressed ? 0.85 : 1,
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
    </Modal>
  );
}

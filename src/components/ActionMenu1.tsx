import { Modal, Pressable, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS } from "../lib/theme";

export type MenuItem = {
  label: string;
  icon?: string;
  destructive?: boolean;
  onPress: () => void;
};

type Props = {
  visible: boolean;
  items: MenuItem[];
  onClose: () => void;
};

export default function ActionMenu({ visible, items, onClose }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={{ flex: 1 }} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={{
            position: "absolute",
            top: insets.top + 52,
            right: 12,
            minWidth: 200,
            backgroundColor: COLORS.background,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: COLORS.border,
            paddingVertical: 6,
            elevation: 8,
            shadowColor: "#000",
            shadowOpacity: 0.15,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
          }}
        >
          {items.map((item, i) => (
            <Pressable
              key={item.label}
              onPress={item.onPress}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 13,
                paddingHorizontal: 16,
                backgroundColor: pressed ? COLORS.lavender : "transparent",
                borderTopWidth: i > 0 ? 1 : 0,
                borderTopColor: COLORS.border,
              })}
            >
              {item.icon ? (
                <Text style={{ fontSize: 16 }}>{item.icon}</Text>
              ) : null}
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "500",
                  color: item.destructive ? COLORS.selected : COLORS.text,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

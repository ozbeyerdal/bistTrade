import { useState } from "react";
import {
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

type PasswordInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
  returnKeyType?: "next" | "done";
};

export default function PasswordInput({
  value,
  onChangeText,
  placeholder = "Şifre",
  onSubmitEditing,
  returnKeyType = "done",
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor="#888888"
        secureTextEntry={!visible}
        value={value}
        onChangeText={onChangeText}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
      />

      <Pressable
        style={styles.visibilityButton}
        onPress={() => setVisible(!visible)}
      >
        <Text style={styles.visibilityText}>
          {visible ? "Gizle" : "Göster"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 54,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#dedede",
    borderRadius: 12,
  },
  input: {
    flex: 1,
    height: "100%",
    paddingLeft: 16,
    paddingRight: 8,
    fontSize: 16,
    color: "#111111",
  },
  visibilityButton: {
    paddingHorizontal: 15,
    height: "100%",
    justifyContent: "center",
  },
  visibilityText: {
    color: "#315efb",
    fontSize: 13,
    fontWeight: "600",
  },
});
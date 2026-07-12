import { Link, router } from "expo-router";
import { useState } from "react";
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { loginUser } from "../../services/authService";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert(
        "Eksik Bilgi",
        "E-posta ve şifre alanlarını doldurun."
      );
      return;
    }

    try {
      setLoading(true);

      await loginUser(email, password);

      router.replace("/(app)");
    } catch {
      Alert.alert(
        "Giriş Başarısız",
        "E-posta veya şifre yanlış. Kayıtlı değilsen önce üye olmalısın."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.form}>
          <Text style={styles.applicationName}>bistTrade</Text>
          <Text style={styles.title}>Giriş Yap</Text>

          <TextInput
            style={styles.input}
            placeholder="E-posta"
            placeholderTextColor="#888888"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder="Şifre"
            placeholderTextColor="#888888"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <Pressable
            style={styles.rememberRow}
            onPress={() => setRememberMe(!rememberMe)}
          >
            <View
              style={[
                styles.checkbox,
                rememberMe && styles.checkboxSelected,
              ]}
            >
              {rememberMe && (
                <Text style={styles.checkmark}>✓</Text>
              )}
            </View>

            <Text style={styles.rememberText}>
              Beni Hatırla
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.mainButton,
              pressed && styles.pressed,
              loading && styles.disabled,
            ]}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.mainButtonText}>
              {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
            </Text>
          </Pressable>

          <Link
            href="/(auth)/forgot-password"
            style={styles.link}
          >
            Şifremi Unuttum
          </Link>

          <View style={styles.registerRow}>
            <Text style={styles.normalText}>
              Hesabın yok mu?{" "}
            </Text>

            <Link
              href="/(auth)/register"
              style={styles.registerLink}
            >
              Kayıt Ol
            </Link>
          </View>
        </View>

        <Text style={styles.producer}>
          Produced by Erdal Deniz Özbey
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f7f8fa",
  },
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  form: {
    width: "100%",
  },
  applicationName: {
    fontSize: 36,
    fontWeight: "800",
    color: "#111111",
    marginBottom: 10,
  },
  title: {
    fontSize: 23,
    fontWeight: "600",
    color: "#353535",
    marginBottom: 28,
  },
  input: {
    height: 54,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#dedede",
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: "#111111",
    marginBottom: 14,
  },
  rememberRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 18,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#777777",
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 9,
  },
  checkboxSelected: {
    backgroundColor: "#111111",
    borderColor: "#111111",
  },
  checkmark: {
    color: "#ffffff",
    fontWeight: "800",
  },
  rememberText: {
    fontSize: 15,
    color: "#444444",
  },
  mainButton: {
    height: 54,
    borderRadius: 12,
    backgroundColor: "#111111",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  mainButtonText: {
    color: "#ffffff",
    fontSize: 17,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
  link: {
    color: "#315efb",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
    paddingVertical: 8,
  },
  registerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 8,
  },
  normalText: {
    color: "#666666",
    fontSize: 15,
  },
  registerLink: {
    color: "#315efb",
    fontSize: 15,
    fontWeight: "700",
  },
  producer: {
    position: "absolute",
    right: 18,
    bottom: 12,
    color: "#888888",
    fontSize: 11,
  },
});
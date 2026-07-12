import { Link, router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import AuthShell from "../../components/AuthShell";
import PasswordInput from "../../components/PasswordInput";
import { loginUser } from "../../services/authService";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setErrorMessage("");

    if (!email.trim() || !password) {
      setErrorMessage(
        "E-posta ve şifre alanlarını doldurun."
      );
      return;
    }

    try {
      setLoading(true);

      const credential = await loginUser(
        email,
        password
      );

      if (!credential.user.emailVerified) {
        router.replace("/(auth)/verify-email");
        return;
      }

      router.replace("/(app)");
    } catch (error: any) {
      if (error?.code === "app/user-blocked") {
        setErrorMessage(
          "Hesabınız yönetici tarafından engellenmiştir."
        );
      } else if (
        error?.code === "auth/user-disabled"
      ) {
        setErrorMessage(
          "Bu kullanıcı hesabı devre dışı bırakılmıştır."
        );
      } else if (
        error?.code === "app/profile-not-found"
      ) {
        setErrorMessage(
          "Kullanıcı profili bulunamadı."
        );
      } else if (
        error?.code === "auth/too-many-requests"
      ) {
        setErrorMessage(
          "Çok fazla deneme yapıldı. Bir süre bekleyin."
        );
      } else {
        setErrorMessage(
          "E-posta veya şifre yanlış. Kayıtlı değilseniz önce üye olun."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Giriş Yap">
      <TextInput
        style={styles.input}
        placeholder="E-posta"
        placeholderTextColor="#888888"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
        value={email}
        onChangeText={setEmail}
      />

      <PasswordInput
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={handleLogin}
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
          {rememberMe ? (
            <Text style={styles.checkmark}>✓</Text>
          ) : null}
        </View>

        <Text style={styles.rememberText}>
          Beni Hatırla
        </Text>
      </Pressable>

      {errorMessage ? (
        <Text style={styles.errorText}>
          {errorMessage}
        </Text>
      ) : null}

      <Pressable
        style={({ pressed }) => [
          styles.mainButton,
          pressed && styles.pressed,
          loading && styles.disabled,
        ]}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.mainButtonText}>
            Giriş Yap
          </Text>
        )}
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

      <View style={styles.legalRow}>
        <Link
          href="/legal/privacy"
          style={styles.legalLink}
        >
          Gizlilik Politikası
        </Link>

        <Text style={styles.legalSeparator}>•</Text>

        <Link
          href="/legal/terms"
          style={styles.legalLink}
        >
          Kullanım Koşulları
        </Link>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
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
    marginBottom: 16,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: "#777777",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 9,
    backgroundColor: "#ffffff",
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
  errorText: {
    color: "#c62828",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  mainButton: {
    height: 54,
    borderRadius: 12,
    backgroundColor: "#111111",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 18,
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
    opacity: 0.55,
  },
  link: {
    color: "#315efb",
    textAlign: "center",
    fontSize: 15,
    fontWeight: "600",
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
  legalRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 28,
  },
  legalLink: {
    color: "#777777",
    fontSize: 12,
  },
  legalSeparator: {
    marginHorizontal: 8,
    color: "#999999",
  },
});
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
import { registerUser } from "../../services/authService";

export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] =
    useState("");
  const [acceptedTerms, setAcceptedTerms] =
    useState(false);
  const [errorMessage, setErrorMessage] =
    useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    setErrorMessage("");

    if (
      !email.trim() ||
      !password ||
      !passwordAgain
    ) {
      setErrorMessage(
        "Lütfen bütün alanları doldurun."
      );
      return;
    }

    if (
      !email.includes("@") ||
      !email.includes(".")
    ) {
      setErrorMessage(
        "Geçerli bir e-posta adresi girin."
      );
      return;
    }

    if (password.length < 6) {
      setErrorMessage(
        "Şifre en az 6 karakter olmalıdır."
      );
      return;
    }

    if (password !== passwordAgain) {
      setErrorMessage(
        "Girdiğiniz şifreler birbiriyle aynı değil."
      );
      return;
    }

    if (!acceptedTerms) {
      setErrorMessage(
        "Kullanım koşullarını ve gizlilik politikasını kabul etmelisiniz."
      );
      return;
    }

    try {
      setLoading(true);

      await registerUser(email, password);

      router.replace("/(auth)/verify-email");
    } catch (error: any) {
      if (
        error?.code ===
        "auth/email-already-in-use"
      ) {
        setErrorMessage(
          "Bu e-posta adresiyle daha önce hesap oluşturulmuş."
        );
      } else if (
        error?.code === "auth/invalid-email"
      ) {
        setErrorMessage(
          "Geçerli bir e-posta adresi girin."
        );
      } else if (
        error?.code === "auth/weak-password"
      ) {
        setErrorMessage(
          "Daha güçlü bir şifre belirleyin."
        );
      } else if (
        error?.code === "permission-denied"
      ) {
        setErrorMessage(
          "Veritabanı profil oluşturmaya izin vermedi."
        );
      } else {
        setErrorMessage(
          `Hesap oluşturulamadı: ${
            error?.code ?? "Bilinmeyen hata"
          }`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Kayıt Ol">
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
        placeholder="Şifre"
        returnKeyType="next"
      />

      <PasswordInput
        value={passwordAgain}
        onChangeText={setPasswordAgain}
        placeholder="Şifre Tekrar"
        onSubmitEditing={handleRegister}
      />

      <Pressable
        style={styles.termsRow}
        onPress={() =>
          setAcceptedTerms(!acceptedTerms)
        }
      >
        <View
          style={[
            styles.checkbox,
            acceptedTerms &&
              styles.checkboxSelected,
          ]}
        >
          {acceptedTerms ? (
            <Text style={styles.checkmark}>✓</Text>
          ) : null}
        </View>

        <Text style={styles.termsText}>
          Gizlilik politikasını ve kullanım
          koşullarını kabul ediyorum.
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
        onPress={handleRegister}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.mainButtonText}>
            Hesap Oluştur
          </Text>
        )}
      </Pressable>

      <Link
        href="/(auth)/login"
        style={styles.link}
      >
        Giriş ekranına dön
      </Link>

      <View style={styles.legalRow}>
        <Link
          href="/legal/privacy"
          style={styles.legalLink}
        >
          Gizlilik Politikası
        </Link>

        <Text style={styles.separator}>•</Text>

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
  termsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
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
  termsText: {
    flex: 1,
    color: "#555555",
    fontSize: 13,
    lineHeight: 19,
  },
  errorText: {
    color: "#c62828",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  mainButton: {
    height: 54,
    backgroundColor: "#111111",
    borderRadius: 12,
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
  legalRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 22,
  },
  legalLink: {
    color: "#777777",
    fontSize: 12,
  },
  separator: {
    color: "#999999",
    marginHorizontal: 8,
  },
});
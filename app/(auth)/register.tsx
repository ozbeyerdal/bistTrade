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

import { registerUser } from "../../services/authService";

export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!email.trim() || !password || !passwordAgain) {
      Alert.alert(
        "Eksik Bilgi",
        "Lütfen bütün alanları doldurun."
      );
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        "Şifre Çok Kısa",
        "Şifreniz en az 6 karakter olmalıdır."
      );
      return;
    }

    if (password !== passwordAgain) {
      Alert.alert(
        "Şifreler Uyuşmuyor",
        "Girdiğiniz şifreler aynı değil."
      );
      return;
    }

    try {
      setLoading(true);

      await registerUser(email, password);

      Alert.alert(
        "Kayıt Başarılı",
        "Hesabınız oluşturuldu.",
        [
          {
            text: "Devam Et",
            onPress: () => router.replace("/(app)"),
          },
        ]
      );
  } catch (error: any) {
  console.log(
    "Kayıt hatası:",
    error?.code,
    error?.message
  );

  if (error?.code === "auth/email-already-in-use") {
    Alert.alert(
      "Kullanıcı Zaten Kayıtlı",
      "Bu e-posta adresiyle daha önce hesap oluşturulmuş."
    );
  } else if (error?.code === "auth/invalid-email") {
    Alert.alert(
      "Geçersiz E-posta",
      "Geçerli bir e-posta adresi girin."
    );
  } else if (error?.code === "auth/weak-password") {
    Alert.alert(
      "Zayıf Şifre",
      "Daha güçlü bir şifre belirleyin."
    );
  } else if (error?.code === "permission-denied") {
    Alert.alert(
      "Veritabanı İzni Yok",
      "Firestore kuralları profil oluşturmaya izin vermiyor."
    );
  } else {
    Alert.alert(
      "Kayıt Başarısız",
      `Hata: ${error?.code ?? error?.message ?? "Bilinmeyen hata"}`
    );
  }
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
          <Text style={styles.title}>Kayıt Ol</Text>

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

          <TextInput
            style={styles.input}
            placeholder="Şifre Tekrar"
            placeholderTextColor="#888888"
            secureTextEntry
            value={passwordAgain}
            onChangeText={setPasswordAgain}
          />

          <Pressable
            style={({ pressed }) => [
              styles.mainButton,
              pressed && styles.pressed,
              loading && styles.disabled,
            ]}
            onPress={handleRegister}
            disabled={loading}
          >
            <Text style={styles.mainButtonText}>
              {loading
                ? "Hesap oluşturuluyor..."
                : "Hesap Oluştur"}
            </Text>
          </Pressable>

          <Link href="/(auth)/login" style={styles.link}>
            Giriş ekranına dön
          </Link>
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
  mainButton: {
    height: 54,
    borderRadius: 12,
    backgroundColor: "#111111",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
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
  producer: {
    position: "absolute",
    right: 18,
    bottom: 12,
    color: "#888888",
    fontSize: 11,
  },
});
import { Link } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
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

import { resetUserPassword } from "../../services/authService";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleResetPassword = async () => {
    if (!email.trim()) {
      Alert.alert(
        "Eksik Bilgi",
        "E-posta adresinizi girin."
      );
      return;
    }

    try {
      setLoading(true);

      await resetUserPassword(email);

      Alert.alert(
        "E-posta Gönderildi",
        "Şifre yenileme bağlantısı e-posta adresinize gönderildi."
      );
    } catch (error: any) {
      if (error?.code === "auth/invalid-email") {
        Alert.alert(
          "Geçersiz E-posta",
          "Geçerli bir e-posta adresi girin."
        );
      } else if (
        error?.code === "auth/too-many-requests"
      ) {
        Alert.alert(
          "Çok Fazla Deneme",
          "Bir süre bekleyip yeniden deneyin."
        );
      } else {
        Alert.alert(
          "İşlem Başarısız",
          "E-posta adresini kontrol edip yeniden deneyin."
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
          <Text style={styles.applicationName}>
            bistTrade
          </Text>

          <Text style={styles.title}>
            Şifremi Unuttum
          </Text>

          <Text style={styles.description}>
            Şifre yenileme bağlantısı için kayıtlı e-posta
            adresinizi girin.
          </Text>

          <TextInput
            style={styles.input}
            placeholder="E-posta"
            placeholderTextColor="#888888"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={handleResetPassword}
          />

          <Pressable
            style={({ pressed }) => [
              styles.mainButton,
              pressed && styles.pressed,
              loading && styles.disabled,
            ]}
            onPress={handleResetPassword}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.mainButtonText}>
                Bağlantı Gönder
              </Text>
            )}
          </Pressable>

          <Link
            href="/(auth)/login"
            style={styles.link}
          >
            Giriş ekranına dön
          </Link>
        </View>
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
    marginBottom: 18,
  },

  description: {
    fontSize: 15,
    lineHeight: 22,
    color: "#666666",
    marginBottom: 22,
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
});
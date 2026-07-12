import { router } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
} from "react-native";

import AuthShell from "../../components/AuthShell";
import { useAuth } from "../../contexts/AuthContext";
import {
    logoutUser,
    resendVerificationEmail,
} from "../../services/authService";

export default function VerifyEmailScreen() {
  const { user, refreshUser } = useAuth();

  const [loading, setLoading] = useState(false);
  const [resending, setResending] =
    useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] =
    useState("");

  const handleCheckVerification = async () => {
    setMessage("");
    setErrorMessage("");

    try {
      setLoading(true);

      const refreshedUser = await refreshUser();

      if (!refreshedUser) {
        router.replace("/(auth)/login");
        return;
      }

      if (!refreshedUser.emailVerified) {
        setErrorMessage(
          "E-posta henüz doğrulanmamış. Gelen kutunuzu ve spam klasörünü kontrol edin."
        );
        return;
      }

      router.replace("/(app)");
    } catch {
      setErrorMessage(
        "Doğrulama kontrol edilemedi. Tekrar deneyin."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setMessage("");
    setErrorMessage("");

    try {
      setResending(true);

      await resendVerificationEmail();

      setMessage(
        "Doğrulama e-postası yeniden gönderildi."
      );
    } catch (error: any) {
      if (
        error?.code === "auth/too-many-requests"
      ) {
        setErrorMessage(
          "Çok fazla gönderim yapıldı. Bir süre bekleyin."
        );
      } else {
        setErrorMessage(
          "Doğrulama e-postası gönderilemedi."
        );
      }
    } finally {
      setResending(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    router.replace("/(auth)/login");
  };

  return (
    <AuthShell
      title="E-postanı Doğrula"
      subtitle={`Doğrulama bağlantısını ${
        user?.email ?? "e-posta adresinize"
      } gönderdik. Bağlantıya dokunduktan sonra aşağıdaki butona basın.`}
    >
      {message ? (
        <Text style={styles.successText}>
          {message}
        </Text>
      ) : null}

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
        onPress={handleCheckVerification}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.mainButtonText}>
            Doğruladım, Kontrol Et
          </Text>
        )}
      </Pressable>

      <Pressable
        style={({ pressed }) => [
          styles.secondaryButton,
          pressed && styles.pressed,
          resending && styles.disabled,
        ]}
        onPress={handleResend}
        disabled={resending}
      >
        {resending ? (
          <ActivityIndicator />
        ) : (
          <Text style={styles.secondaryText}>
            E-postayı Tekrar Gönder
          </Text>
        )}
      </Pressable>

      <Pressable
        style={styles.logoutButton}
        onPress={handleLogout}
      >
        <Text style={styles.logoutText}>
          Farklı Hesapla Giriş Yap
        </Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  successText: {
    color: "#237a3b",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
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
    marginBottom: 14,
  },
  mainButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cccccc",
    backgroundColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  secondaryText: {
    color: "#111111",
    fontSize: 15,
    fontWeight: "600",
  },
  logoutButton: {
    paddingVertical: 12,
    alignItems: "center",
  },
  logoutText: {
    color: "#315efb",
    fontSize: 14,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
});
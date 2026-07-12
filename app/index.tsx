import { Redirect, router } from "expo-router";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../contexts/AuthContext";
import { logoutUser } from "../services/authService";

export default function HomeScreen() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!user.emailVerified) {
    return (
      <Redirect href="/(auth)/verify-email" />
    );
  }

  const handleLogout = async () => {
    try {
      await logoutUser();
      router.replace("/(auth)/login");
    } catch {
      Alert.alert(
        "Hata",
        "Çıkış işlemi gerçekleştirilemedi."
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.title}>bistTrade</Text>

        <Text style={styles.subtitle}>
          Ana uygulama ekranına hoş geldin.
        </Text>

        <Text style={styles.email}>
          {user.email}
        </Text>

        <Text style={styles.description}>
          BIST özelliklerini artık bu ekranın
          üzerine kuracağız.
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.pressed,
          ]}
          onPress={handleLogout}
        >
          <Text style={styles.logoutText}>
            Çıkış Yap
          </Text>
        </Pressable>
      </View>

      <Text style={styles.producer}>
        Produced by Erdal Deniz Özbey
      </Text>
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
    alignItems: "center",
    paddingHorizontal: 28,
  },
  title: {
    fontSize: 36,
    fontWeight: "800",
    color: "#111111",
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#333333",
    textAlign: "center",
    marginBottom: 10,
  },
  email: {
    color: "#315efb",
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 18,
  },
  description: {
    color: "#666666",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 24,
  },
  logoutButton: {
    width: "100%",
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#111111",
    justifyContent: "center",
    alignItems: "center",
  },
  logoutText: {
    color: "#111111",
    fontSize: 17,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.6,
  },
  producer: {
    position: "absolute",
    right: 18,
    bottom: 12,
    color: "#888888",
    fontSize: 11,
  },
});
import { router } from "expo-router";
import {
    Alert,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../../contexts/AuthContext";
import { logoutUser } from "../../services/authService";

export default function HomeScreen() {
  const { user } = useAuth();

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
          {user?.email}
        </Text>

        <Text style={styles.description}>
          Borsa uygulamasının asıl özelliklerini bu ekranın
          üzerine ekleyeceğiz.
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.pressed,
          ]}
          onPress={handleLogout}
        >
          <Text style={styles.logoutText}>Çıkış Yap</Text>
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
    fontSize: 15,
    color: "#315efb",
    fontWeight: "600",
    marginBottom: 18,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: "#666666",
    textAlign: "center",
    marginBottom: 24,
  },
  logoutButton: {
    width: "100%",
    height: 54,
    borderWidth: 1,
    borderColor: "#111111",
    borderRadius: 12,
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
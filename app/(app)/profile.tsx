import Ionicons from "@expo/vector-icons/Ionicons";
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

export default function ProfileScreen() {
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
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.content}>
        <Text style={styles.title}>
          Profil
        </Text>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Ionicons
              name="person"
              size={34}
              color="#ffffff"
            />
          </View>

          <Text style={styles.email}>
            {user?.email}
          </Text>

          <View style={styles.verifiedBadge}>
            <Ionicons
              name="checkmark-circle"
              size={16}
              color="#237a3b"
            />

            <Text style={styles.verifiedText}>
              Doğrulanmış hesap
            </Text>
          </View>
        </View>

        <Pressable style={styles.menuItem}>
          <Ionicons
            name="notifications-outline"
            size={22}
            color="#111111"
          />

          <Text style={styles.menuText}>
            Bildirim Ayarları
          </Text>

          <Ionicons
            name="chevron-forward"
            size={19}
            color="#888888"
          />
        </Pressable>

        <Pressable style={styles.menuItem}>
          <Ionicons
            name="document-text-outline"
            size={22}
            color="#111111"
          />

          <Text style={styles.menuText}>
            Kullanım Koşulları
          </Text>

          <Ionicons
            name="chevron-forward"
            size={19}
            color="#888888"
          />
        </Pressable>

        <Pressable style={styles.menuItem}>
          <Ionicons
            name="shield-checkmark-outline"
            size={22}
            color="#111111"
          />

          <Text style={styles.menuText}>
            Gizlilik Politikası
          </Text>

          <Ionicons
            name="chevron-forward"
            size={19}
            color="#888888"
          />
        </Pressable>

        <Pressable
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Ionicons
            name="log-out-outline"
            size={21}
            color="#c62828"
          />

          <Text style={styles.logoutText}>
            Çıkış Yap
          </Text>
        </Pressable>

        <Text style={styles.producer}>
          Produced by Erdal Deniz Özbey
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f5f6f8",
  },

  content: {
    flex: 1,
    paddingHorizontal: 18,
  },

  title: {
    color: "#111111",
    fontSize: 29,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 22,
  },

  profileCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e7e7e7",
    alignItems: "center",
    padding: 24,
    marginBottom: 22,
  },

  avatar: {
    width: 70,
    height: 70,
    borderRadius: 23,
    backgroundColor: "#111111",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },

  email: {
    color: "#111111",
    fontSize: 16,
    fontWeight: "700",
  },

  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },

  verifiedText: {
    color: "#237a3b",
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 5,
  },

  menuItem: {
    height: 58,
    backgroundColor: "#ffffff",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#e7e7e7",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 10,
  },

  menuText: {
    flex: 1,
    color: "#222222",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 12,
  },

  logoutButton: {
    height: 56,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#efcaca",
    backgroundColor: "#fffafa",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 13,
  },

  logoutText: {
    color: "#c62828",
    fontSize: 15,
    fontWeight: "700",
    marginLeft: 8,
  },

  producer: {
    color: "#999999",
    fontSize: 11,
    textAlign: "center",
    marginTop: "auto",
    marginBottom: 15,
  },
});
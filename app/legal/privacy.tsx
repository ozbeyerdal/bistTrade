import { router } from "expo-router";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PrivacyScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
      >
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ Geri</Text>
        </Pressable>

        <Text style={styles.title}>
          Gizlilik Politikası
        </Text>

        <Text style={styles.paragraph}>
          bistTrade; hesap oluşturma, giriş yapma ve
          uygulama özelliklerini sunma amacıyla
          e-posta adresi, kullanıcı kimliği, hesap
          durumu ve kayıt tarihi gibi bilgileri
          işler.
        </Text>

        <Text style={styles.paragraph}>
          Kullanıcı şifreleri bistTrade
          veritabanında açık biçimde saklanmaz.
          Kimlik doğrulama Firebase Authentication
          tarafından yönetilir.
        </Text>

        <Text style={styles.paragraph}>
          Bu metin geliştirme sürümü için temel bir
          taslaktır. Uygulama yayımlanmadan önce
          veri kaynakları, analiz araçları,
          bildirimler ve üçüncü taraf hizmetler
          eklenerek güncellenecektir.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f7f8fa",
  },
  container: {
    padding: 24,
  },
  back: {
    color: "#315efb",
    fontSize: 16,
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#111111",
    marginBottom: 20,
  },
  paragraph: {
    fontSize: 15,
    lineHeight: 24,
    color: "#555555",
    marginBottom: 16,
  },
});
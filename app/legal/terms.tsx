import { router } from "expo-router";
import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function TermsScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
      >
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ Geri</Text>
        </Pressable>

        <Text style={styles.title}>
          Kullanım Koşulları
        </Text>

        <Text style={styles.paragraph}>
          bistTrade içerisinde sunulan içerikler
          genel bilgilendirme amacı taşır ve
          yatırım danışmanlığı kapsamında değildir.
        </Text>

        <Text style={styles.paragraph}>
          Kullanıcı, hesap bilgilerinin güvenliğini
          korumaktan ve hesabı üzerinden yapılan
          işlemlerden sorumludur.
        </Text>

        <Text style={styles.paragraph}>
          Sistemi kötüye kullanan, güvenliği tehdit
          eden veya kullanım koşullarını ihlal eden
          hesaplar sınırlandırılabilir ya da
          engellenebilir.
        </Text>

        <Text style={styles.paragraph}>
          Bu metin geliştirme sürümü taslağıdır.
          Uygulama yayımlanmadan önce kapsamlı
          hukuki metinle değiştirilecektir.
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
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type RankedStock = {
  symbol: string;
  score: number;
  backtestScore: number;
  winRate: number;
  signalCount: number;
  risk: "Düşük" | "Orta" | "Yüksek";
};

const rankedStocks: RankedStock[] = [
  {
    symbol: "ASELS",
    score: 92,
    backtestScore: 81,
    winRate: 64,
    signalCount: 28,
    risk: "Orta",
  },
  {
    symbol: "THYAO",
    score: 87,
    backtestScore: 78,
    winRate: 61,
    signalCount: 31,
    risk: "Orta",
  },
  {
    symbol: "TUPRS",
    score: 84,
    backtestScore: 74,
    winRate: 58,
    signalCount: 24,
    risk: "Düşük",
  },
];

const indicators = [
  "RSI",
  "WaveTrend",
  "MACD",
  "SMA",
  "EMA",
  "Bollinger",
  "Stoch RSI",
  "SAR",
  "Ichimoku",
  "Supertrend",
  "MFI",
  "Fisher",
];

export default function ScannerScreen() {
  const handleStartScan = () => {
    router.push("../strategies");
  };

  const handleShowResults = () => {
    router.push("../result");
  };

  const handleStockPress = (symbol: string) => {
    console.log("Seçilen hisse:", symbol);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>bistTrade</Text>
            <Text style={styles.headerSubtitle}>
              Teknik analiz ve backtest merkezi
            </Text>
          </View>

          <Pressable style={styles.notificationButton}>
            <Ionicons
              name="notifications-outline"
              size={23}
              color="#111111"
            />

            <View style={styles.notificationDot} />
          </Pressable>
        </View>

        <View style={styles.marketCard}>
          <View style={styles.marketCardTop}>
            <View>
              <Text style={styles.marketLabel}>
                Tarama evreni
              </Text>

              <Text style={styles.marketTitle}>
                BIST 500
              </Text>
            </View>

            <View style={styles.activeBadge}>
              <View style={styles.activeDot} />
              <Text style={styles.activeText}>
                Hazır
              </Text>
            </View>
          </View>

          <View style={styles.marketStatistics}>
            <View style={styles.statisticItem}>
              <Text style={styles.statisticValue}>
                500
              </Text>
              <Text style={styles.statisticLabel}>
                Hisse
              </Text>
            </View>

            <View style={styles.statisticDivider} />

            <View style={styles.statisticItem}>
              <Text style={styles.statisticValue}>
                12
              </Text>
              <Text style={styles.statisticLabel}>
                İndikatör
              </Text>
            </View>

            <View style={styles.statisticDivider} />

            <View style={styles.statisticItem}>
              <Text style={styles.statisticValue}>
                1 Yıl
              </Text>
              <Text style={styles.statisticLabel}>
                Backtest
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.scanButton,
              pressed && styles.pressed,
            ]}
            onPress={handleStartScan}
          >
            <Ionicons
              name="analytics-outline"
              size={21}
              color="#ffffff"
            />

            <Text style={styles.scanButtonText}>
              Yeni Tarama Oluştur
            </Text>
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Desteklenen indikatörler
          </Text>

          <Text style={styles.sectionCount}>
            12 adet
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.indicatorList}
        >
          {indicators.map((indicator) => (
            <View
              key={indicator}
              style={styles.indicatorChip}
            >
              <Text style={styles.indicatorText}>
                {indicator}
              </Text>
            </View>
          ))}
        </ScrollView>

        <View style={styles.quickActions}>
          <Pressable
            style={({ pressed }) => [
              styles.actionCard,
              pressed && styles.pressed,
            ]}
            onPress={handleStartScan}
          >
            <View style={styles.actionIconContainer}>
              <Ionicons
                name="add"
                size={24}
                color="#111111"
              />
            </View>

            <Text style={styles.actionTitle}>
              Strateji Oluştur
            </Text>

            <Text style={styles.actionDescription}>
              İndikatörleri ve sinyal koşullarını seç.
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.actionCard,
              pressed && styles.pressed,
            ]}
            onPress={handleShowResults}
          >
            <View style={styles.actionIconContainer}>
              <Ionicons
                name="trophy-outline"
                size={23}
                color="#111111"
              />
            </View>

            <Text style={styles.actionTitle}>
              Sonuçları Gör
            </Text>

            <Text style={styles.actionDescription}>
              Teknik skor ve geçmiş başarıları incele.
            </Text>
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Güçlü sinyaller
            </Text>

            <Text style={styles.sectionSubtitle}>
              Genel skora göre sıralandı
            </Text>
          </View>

          <Pressable onPress={handleShowResults}>
            <Text style={styles.showAllText}>
              Tümünü Gör
            </Text>
          </Pressable>
        </View>

        <View style={styles.demoNotice}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color="#6a6a6a"
          />

          <Text style={styles.demoNoticeText}>
            Şimdilik örnek sonuçlar gösterilmektedir.
            Backend bağlandığında gerçek tarama sonuçları
            görüntülenecek.
          </Text>
        </View>

        {rankedStocks.map((stock, index) => (
          <Pressable
            key={stock.symbol}
            style={({ pressed }) => [
              styles.stockCard,
              pressed && styles.pressed,
            ]}
            onPress={() =>
              handleStockPress(stock.symbol)
            }
          >
            <View style={styles.stockCardHeader}>
              <View style={styles.stockIdentity}>
                <View style={styles.rankContainer}>
                  <Text style={styles.rankText}>
                    {index + 1}
                  </Text>
                </View>

                <View>
                  <Text style={styles.stockSymbol}>
                    {stock.symbol}
                  </Text>

                  <Text style={styles.stockSignal}>
                    Güncel alım koşullarıyla uyumlu
                  </Text>
                </View>
              </View>

              <View style={styles.scoreContainer}>
                <Text style={styles.scoreValue}>
                  {stock.score}
                </Text>

                <Text style={styles.scoreLabel}>
                  Genel Skor
                </Text>
              </View>
            </View>

            <View style={styles.stockMetrics}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>
                  Backtest
                </Text>

                <Text style={styles.metricValue}>
                  {stock.backtestScore}/100
                </Text>
              </View>

              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>
                  Başarı
                </Text>

                <Text style={styles.metricValue}>
                  %{stock.winRate}
                </Text>
              </View>

              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>
                  Sinyal
                </Text>

                <Text style={styles.metricValue}>
                  {stock.signalCount}
                </Text>
              </View>

              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>
                  Risk
                </Text>

                <Text style={styles.metricValue}>
                  {stock.risk}
                </Text>
              </View>
            </View>

            <View style={styles.stockCardFooter}>
              <Text style={styles.detailText}>
                Teknik detayı ve grafiği incele
              </Text>

              <Ionicons
                name="chevron-forward"
                size={18}
                color="#777777"
              />
            </View>
          </Pressable>
        ))}

        <Text style={styles.disclaimer}>
          Gösterilen analizler yatırım tavsiyesi değildir.
          Teknik göstergeler ve geçmiş testler gelecekteki
          performansı garanti etmez.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f5f6f8",
  },

  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 28,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 8,
    marginBottom: 22,
  },

  brand: {
    fontSize: 29,
    fontWeight: "800",
    color: "#111111",
  },

  headerSubtitle: {
    marginTop: 3,
    fontSize: 13,
    color: "#777777",
  },

  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e6e6e6",
  },

  notificationDot: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#d63031",
  },

  marketCard: {
    backgroundColor: "#111111",
    borderRadius: 22,
    padding: 20,
    marginBottom: 26,
  },

  marketCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  marketLabel: {
    color: "#aaaaaa",
    fontSize: 13,
    marginBottom: 4,
  },

  marketTitle: {
    color: "#ffffff",
    fontSize: 29,
    fontWeight: "800",
  },

  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#252525",
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },

  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#37c977",
    marginRight: 6,
  },

  activeText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "600",
  },

  marketStatistics: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 24,
    marginBottom: 22,
  },

  statisticItem: {
    flex: 1,
    alignItems: "center",
  },

  statisticValue: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "700",
  },

  statisticLabel: {
    color: "#999999",
    fontSize: 11,
    marginTop: 4,
  },

  statisticDivider: {
    width: 1,
    height: 34,
    backgroundColor: "#333333",
  },

  scanButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: "#315efb",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },

  scanButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 9,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 13,
  },

  sectionTitle: {
    color: "#111111",
    fontSize: 19,
    fontWeight: "700",
  },

  sectionSubtitle: {
    color: "#888888",
    fontSize: 12,
    marginTop: 3,
  },

  sectionCount: {
    color: "#777777",
    fontSize: 12,
  },

  indicatorList: {
    paddingBottom: 25,
  },

  indicatorChip: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e2e2",
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 9,
    marginRight: 9,
  },

  indicatorText: {
    color: "#333333",
    fontSize: 13,
    fontWeight: "600",
  },

  quickActions: {
    flexDirection: "row",
    marginBottom: 28,
  },

  actionCard: {
    flex: 1,
    minHeight: 155,
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e8e8e8",
    marginRight: 9,
  },

  actionIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#f0f1f4",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 17,
  },

  actionTitle: {
    color: "#111111",
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 7,
  },

  actionDescription: {
    color: "#777777",
    fontSize: 12,
    lineHeight: 18,
  },

  showAllText: {
    color: "#315efb",
    fontSize: 13,
    fontWeight: "600",
  },

  demoNotice: {
    flexDirection: "row",
    backgroundColor: "#eceef2",
    borderRadius: 13,
    padding: 12,
    marginBottom: 13,
  },

  demoNoticeText: {
    flex: 1,
    color: "#666666",
    fontSize: 11,
    lineHeight: 16,
    marginLeft: 8,
  },

  stockCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 17,
    borderWidth: 1,
    borderColor: "#e8e8e8",
    marginBottom: 13,
  },

  stockCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  stockIdentity: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },

  rankContainer: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: "#111111",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 11,
  },

  rankText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },

  stockSymbol: {
    color: "#111111",
    fontSize: 18,
    fontWeight: "800",
  },

  stockSignal: {
    color: "#777777",
    fontSize: 11,
    marginTop: 3,
  },

  scoreContainer: {
    alignItems: "flex-end",
  },

  scoreValue: {
    color: "#237a3b",
    fontSize: 24,
    fontWeight: "800",
  },

  scoreLabel: {
    color: "#888888",
    fontSize: 10,
  },

  stockMetrics: {
    flexDirection: "row",
    backgroundColor: "#f6f6f7",
    borderRadius: 13,
    paddingVertical: 12,
    marginTop: 16,
  },

  metricItem: {
    flex: 1,
    alignItems: "center",
  },

  metricLabel: {
    color: "#888888",
    fontSize: 10,
    marginBottom: 4,
  },

  metricValue: {
    color: "#222222",
    fontSize: 13,
    fontWeight: "700",
  },

  stockCardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 15,
  },

  detailText: {
    color: "#666666",
    fontSize: 12,
  },

  disclaimer: {
    color: "#999999",
    fontSize: 10,
    lineHeight: 15,
    textAlign: "center",
    marginTop: 13,
    marginHorizontal: 16,
  },

  pressed: {
    opacity: 0.7,
  },
});

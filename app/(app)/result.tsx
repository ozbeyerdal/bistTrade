import Ionicons from "@expo/vector-icons/Ionicons";
import {
  router,
  useLocalSearchParams,
} from "expo-router";
import {
  doc,
  getDoc,
} from "firebase/firestore";
import {
  useCallback,
  useEffect,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../../contexts/AuthContext";
import { db } from "../../firebaseConfig";
import {
  ScanResponse,
  ScanResult,
  scanStocks,
} from "../../services/scanService";
import {
  StrategyCondition,
  StrategyOperator,
} from "../../services/strategyService";

type StrategyDocumentData = {
  name?: unknown;
  conditions?: unknown;
};

type RiskStyle = {
  container: object;
  text: object;
};

const validOperators: StrategyOperator[] = [
  "<",
  "<=",
  ">",
  ">=",
  "==",
  "crossesAbove",
  "crossesBelow",
];

function getSingleParameter(
  parameter: string | string[] | undefined
): string {
  if (Array.isArray(parameter)) {
    return parameter[0] ?? "";
  }

  return parameter ?? "";
}

function isStrategyOperator(
  value: unknown
): value is StrategyOperator {
  return (
    typeof value === "string" &&
    validOperators.includes(
      value as StrategyOperator
    )
  );
}

function isIndicatorOperand(
  value: unknown
): boolean {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const operand = value as {
    indicator?: unknown;
    period?: unknown;
  };

  return (
    typeof operand.indicator === "string" &&
    operand.indicator.trim().length > 0 &&
    typeof operand.period === "number" &&
    Number.isFinite(operand.period) &&
    operand.period > 0
  );
}

function isValueOperand(
  value: unknown
): boolean {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const operand = value as {
    value?: unknown;
  };

  return (
    typeof operand.value === "number" &&
    Number.isFinite(operand.value)
  );
}

function isStrategyCondition(
  value: unknown
): value is StrategyCondition {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const condition = value as {
    id?: unknown;
    left?: unknown;
    operator?: unknown;
    right?: unknown;
  };

  return (
    typeof condition.id === "string" &&
    condition.id.trim().length > 0 &&
    isIndicatorOperand(condition.left) &&
    isStrategyOperator(condition.operator) &&
    (
      isIndicatorOperand(condition.right) ||
      isValueOperand(condition.right)
    )
  );
}

export default function ResultScreen() {
  const { user } = useAuth();

  const parameters = useLocalSearchParams<{
    strategyId?: string | string[];
    strategyName?: string | string[];
  }>();

  const strategyId = getSingleParameter(
    parameters.strategyId
  );

  const routeStrategyName = getSingleParameter(
    parameters.strategyName
  );

  const [
    scanResponse,
    setScanResponse,
  ] = useState<ScanResponse | null>(null);

  const [loading, setLoading] =
    useState<boolean>(true);

  const [refreshing, setRefreshing] =
    useState<boolean>(false);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState<string | null>(null);

  const loadScanResults = useCallback(
    async (
      showRefreshIndicator: boolean = false
    ): Promise<void> => {
      if (!user?.uid) {
        setScanResponse(null);
        setErrorMessage(
          "Kullanıcı oturumu bulunamadı."
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (!strategyId) {
        setScanResponse(null);
        setErrorMessage(
          "Tarama için strateji bilgisi bulunamadı."
        );
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        setErrorMessage(null);

        if (showRefreshIndicator) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        const strategyReference = doc(
          db,
          "users",
          user.uid,
          "strategies",
          strategyId
        );

        const strategySnapshot = await getDoc(
          strategyReference
        );

        if (!strategySnapshot.exists()) {
          throw new Error(
            "Seçilen strateji Firestore'da bulunamadı."
          );
        }

        const strategyData =
          strategySnapshot.data() as StrategyDocumentData;

        const strategyName =
          typeof strategyData.name === "string"
            ? strategyData.name
            : routeStrategyName ||
              "İsimsiz Strateji";

        const rawConditions = Array.isArray(
          strategyData.conditions
        )
          ? strategyData.conditions
          : [];

        const conditions: StrategyCondition[] =
          rawConditions.filter(
            isStrategyCondition
          );

        if (conditions.length === 0) {
          throw new Error(
            "Bu stratejide geçerli bir koşul bulunamadı."
          );
        }

        const response: ScanResponse =
          await scanStocks({
            userId: user.uid,
            strategyId,
            strategyName,
            conditions,
          });

        setScanResponse(response);
      } catch (error: unknown) {
        console.log(
          "Tarama işlemi hatası:",
          error
        );

        const message =
          error instanceof Error
            ? error.message
            : "Tarama işlemi tamamlanamadı.";

        setScanResponse(null);
        setErrorMessage(message);

        if (showRefreshIndicator) {
          Alert.alert(
            "Tarama Hatası",
            message
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      routeStrategyName,
      strategyId,
      user?.uid,
    ]
  );

  useEffect(() => {
    void loadScanResults();
  }, [loadScanResults]);

  const handleRefresh = (): void => {
    void loadScanResults(true);
  };

  const handleRetry = (): void => {
    void loadScanResults();
  };

  const handleNewScan = (): void => {
    router.replace("/strategies");
  };

  const handleStockPress = (
    result: ScanResult
  ): void => {
    Alert.alert(
      result.symbol,
      `${result.company}\n\nSkor: ${result.score}\nBaşarı oranı: %${result.winRate}\nBacktest skoru: ${result.backtestScore}\nSinyal sayısı: ${result.signalCount}\nRisk: ${result.risk}`
    );
  };

  const getRiskStyle = (
    risk: ScanResult["risk"]
  ): RiskStyle => {
    if (risk === "Düşük") {
      return {
        container: styles.lowRiskBadge,
        text: styles.lowRiskText,
      };
    }

    if (risk === "Yüksek") {
      return {
        container: styles.highRiskBadge,
        text: styles.highRiskText,
      };
    }

    return {
      container: styles.mediumRiskBadge,
      text: styles.mediumRiskText,
    };
  };

  if (loading) {
    return (
      <SafeAreaView
        style={styles.safeArea}
        edges={["top"]}
      >
        <View style={styles.centerContainer}>
          <View style={styles.loadingIcon}>
            <Ionicons
              name="scan-outline"
              size={34}
              color="#111111"
            />
          </View>

          <ActivityIndicator
            size="large"
            color="#111111"
          />

          <Text style={styles.loadingTitle}>
            Hisseler taranıyor
          </Text>

          <Text
            style={styles.loadingDescription}
          >
            Strateji Firestore&apos;dan
            alınıyor ve FastAPI sunucusuna
            gönderiliyor.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (
    errorMessage !== null ||
    scanResponse === null
  ) {
    return (
      <SafeAreaView
        style={styles.safeArea}
        edges={["top"]}
      >
        <View style={styles.centerContainer}>
          <View style={styles.errorIcon}>
            <Ionicons
              name="alert-circle-outline"
              size={37}
              color="#c0392b"
            />
          </View>

          <Text style={styles.errorTitle}>
            Tarama tamamlanamadı
          </Text>

          <Text
            style={styles.errorDescription}
          >
            {errorMessage ??
              "Bilinmeyen bir hata oluştu."}
          </Text>

          <Pressable
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
            onPress={handleRetry}
          >
            <Ionicons
              name="refresh"
              size={19}
              color="#ffffff"
            />

            <Text
              style={styles.retryButtonText}
            >
              Tekrar Dene
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
            onPress={handleNewScan}
          >
            <Text
              style={styles.backButtonText}
            >
              Stratejilere Dön
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              Tarama Sonuçları
            </Text>

            <Text style={styles.subtitle}>
              {scanResponse.strategyName}
            </Text>
          </View>

          <View style={styles.successIcon}>
            <Ionicons
              name="checkmark"
              size={23}
              color="#ffffff"
            />
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryIcon}>
              <Ionicons
                name="analytics-outline"
                size={25}
                color="#111111"
              />
            </View>

            <View style={styles.summaryIdentity}>
              <Text style={styles.summaryTitle}>
                Tarama tamamlandı
              </Text>

              <Text
                style={styles.summaryDescription}
              >
                Backend sonuçları başarıyla
                alındı.
              </Text>
            </View>
          </View>

          <View style={styles.summaryStats}>
            <View style={styles.summaryStat}>
              <Text
                style={styles.summaryStatValue}
              >
                {scanResponse.scannedStockCount}
              </Text>

              <Text
                style={styles.summaryStatLabel}
              >
                Taranan
              </Text>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryStat}>
              <Text
                style={styles.summaryStatValue}
              >
                {scanResponse.matchedStockCount}
              </Text>

              <Text
                style={styles.summaryStatLabel}
              >
                Eşleşen
              </Text>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryStat}>
              <Text
                style={styles.summaryStatValue}
              >
                {scanResponse.backtestPeriod}
              </Text>

              <Text
                style={styles.summaryStatLabel}
              >
                Backtest
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Sıralama
            </Text>

            <Text
              style={styles.sectionDescription}
            >
              En yüksek skorlu hisseler
            </Text>
          </View>

          <View style={styles.resultCount}>
            <Text
              style={styles.resultCountText}
            >
              {scanResponse.results.length}
            </Text>
          </View>
        </View>

        {scanResponse.results.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="search-outline"
                size={31}
                color="#111111"
              />
            </View>

            <Text style={styles.emptyTitle}>
              Eşleşen hisse bulunamadı
            </Text>

            <Text
              style={styles.emptyDescription}
            >
              Seçtiğin strateji koşullarını
              değiştirerek yeniden tarama
              yapabilirsin.
            </Text>
          </View>
        ) : (
          scanResponse.results.map(
            (
              result: ScanResult,
              index: number
            ) => {
              const riskStyle =
                getRiskStyle(result.risk);

              return (
                <Pressable
                  key={`${result.symbol}-${index}`}
                  style={({ pressed }) => [
                    styles.resultCard,
                    pressed && styles.pressed,
                  ]}
                  onPress={() =>
                    handleStockPress(result)
                  }
                >
                  <View
                    style={styles.resultHeader}
                  >
                    <View style={styles.rankBadge}>
                      <Text
                        style={styles.rankText}
                      >
                        {index + 1}
                      </Text>
                    </View>

                    <View
                      style={styles.stockIdentity}
                    >
                      <Text
                        style={styles.stockSymbol}
                      >
                        {result.symbol}
                      </Text>

                      <Text
                        style={styles.stockCompany}
                        numberOfLines={1}
                      >
                        {result.company}
                      </Text>
                    </View>

                    <View
                      style={styles.scoreContainer}
                    >
                      <Text
                        style={styles.scoreValue}
                      >
                        {result.score}
                      </Text>

                      <Text
                        style={styles.scoreLabel}
                      >
                        SKOR
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metricsRow}>
                    <View style={styles.metricItem}>
                      <Text
                        style={styles.metricValue}
                      >
                        %{result.winRate}
                      </Text>

                      <Text
                        style={styles.metricLabel}
                      >
                        Başarı
                      </Text>
                    </View>

                    <View style={styles.metricItem}>
                      <Text
                        style={styles.metricValue}
                      >
                        {result.backtestScore}
                      </Text>

                      <Text
                        style={styles.metricLabel}
                      >
                        Backtest
                      </Text>
                    </View>

                    <View style={styles.metricItem}>
                      <Text
                        style={styles.metricValue}
                      >
                        {result.signalCount}
                      </Text>

                      <Text
                        style={styles.metricLabel}
                      >
                        Sinyal
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.riskBadge,
                        riskStyle.container,
                      ]}
                    >
                      <Text
                        style={[
                          styles.riskText,
                          riskStyle.text,
                        ]}
                      >
                        {result.risk}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.matchesTitle}>
                    Eşleşen indikatörler
                  </Text>

                  <View
                    style={
                      styles.indicatorContainer
                    }
                  >
                    {result.matchedIndicators
                      .length === 0 ? (
                      <View
                        style={styles.noMatchBadge}
                      >
                        <Text
                          style={styles.noMatchText}
                        >
                          Eşleşme yok
                        </Text>
                      </View>
                    ) : (
                      result.matchedIndicators.map(
                        (
                          indicator: string,
                          indicatorIndex: number
                        ) => (
                          <View
                            key={`${result.symbol}-${indicator}-${indicatorIndex}`}
                            style={
                              styles.indicatorBadge
                            }
                          >
                            <Ionicons
                              name="checkmark-circle"
                              size={14}
                              color="#277a46"
                            />

                            <Text
                              style={
                                styles.indicatorText
                              }
                            >
                              {indicator}
                            </Text>
                          </View>
                        )
                      )
                    )}
                  </View>

                  <View style={styles.detailFooter}>
                    <Text
                      style={
                        styles.detailFooterText
                      }
                    >
                      Detayları görüntüle
                    </Text>

                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color="#777777"
                    />
                  </View>
                </Pressable>
              );
            }
          )
        )}

        <Pressable
          style={({ pressed }) => [
            styles.newScanButton,
            pressed && styles.pressed,
          ]}
          onPress={handleNewScan}
        >
          <Ionicons
            name="options-outline"
            size={19}
            color="#ffffff"
          />

          <Text
            style={styles.newScanButtonText}
          >
            Yeni Tarama Başlat
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f5f6f8",
  },

  content: {
    paddingHorizontal: 18,
    paddingBottom: 35,
  },

  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },

  loadingIcon: {
    width: 70,
    height: 70,
    borderRadius: 23,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
    borderWidth: 1,
    borderColor: "#e5e5e5",
  },

  loadingTitle: {
    color: "#111111",
    fontSize: 20,
    fontWeight: "800",
    marginTop: 17,
  },

  loadingDescription: {
    color: "#777777",
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },

  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: "#fff0f0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },

  errorTitle: {
    color: "#111111",
    fontSize: 20,
    fontWeight: "800",
  },

  errorDescription: {
    color: "#777777",
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 9,
  },

  retryButton: {
    height: 52,
    minWidth: 190,
    borderRadius: 14,
    backgroundColor: "#111111",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
    paddingHorizontal: 22,
  },

  retryButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 7,
  },

  backButton: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginTop: 5,
  },

  backButtonText: {
    color: "#555555",
    fontSize: 12,
    fontWeight: "700",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 19,
  },

  headerText: {
    flex: 1,
  },

  title: {
    color: "#111111",
    fontSize: 29,
    fontWeight: "800",
  },

  subtitle: {
    color: "#777777",
    fontSize: 13,
    marginTop: 5,
  },

  successIcon: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: "#277a46",
    alignItems: "center",
    justifyContent: "center",
  },

  summaryCard: {
    backgroundColor: "#ffffff",
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    padding: 16,
  },

  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  summaryIcon: {
    width: 47,
    height: 47,
    borderRadius: 15,
    backgroundColor: "#f0f1f4",
    alignItems: "center",
    justifyContent: "center",
  },

  summaryIdentity: {
    flex: 1,
    marginLeft: 12,
  },

  summaryTitle: {
    color: "#111111",
    fontSize: 16,
    fontWeight: "700",
  },

  summaryDescription: {
    color: "#777777",
    fontSize: 11,
    marginTop: 4,
  },

  summaryStats: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 18,
    backgroundColor: "#f6f6f7",
    borderRadius: 14,
    paddingVertical: 14,
  },

  summaryStat: {
    flex: 1,
    alignItems: "center",
  },

  summaryStatValue: {
    color: "#111111",
    fontSize: 14,
    fontWeight: "800",
  },

  summaryStatLabel: {
    color: "#888888",
    fontSize: 9,
    marginTop: 4,
  },

  summaryDivider: {
    width: 1,
    height: 30,
    backgroundColor: "#dedede",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 27,
    marginBottom: 13,
  },

  sectionTitle: {
    color: "#111111",
    fontSize: 19,
    fontWeight: "700",
  },

  sectionDescription: {
    color: "#888888",
    fontSize: 11,
    marginTop: 3,
  },

  resultCount: {
    minWidth: 33,
    height: 33,
    borderRadius: 11,
    backgroundColor: "#e7e8ec",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 9,
  },

  resultCountText: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "700",
  },

  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    alignItems: "center",
    padding: 25,
  },

  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: "#f0f1f4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  emptyTitle: {
    color: "#111111",
    fontSize: 17,
    fontWeight: "700",
  },

  emptyDescription: {
    color: "#777777",
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 8,
  },

  resultCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    padding: 15,
    marginBottom: 12,
  },

  resultHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  rankBadge: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },

  rankText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },

  stockIdentity: {
    flex: 1,
    marginLeft: 11,
  },

  stockSymbol: {
    color: "#111111",
    fontSize: 16,
    fontWeight: "800",
  },

  stockCompany: {
    color: "#888888",
    fontSize: 10,
    marginTop: 3,
    maxWidth: 190,
  },

  scoreContainer: {
    alignItems: "flex-end",
  },

  scoreValue: {
    color: "#111111",
    fontSize: 23,
    fontWeight: "900",
  },

  scoreLabel: {
    color: "#999999",
    fontSize: 8,
    fontWeight: "700",
    marginTop: 1,
  },

  metricsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    backgroundColor: "#f6f6f7",
    borderRadius: 13,
    paddingHorizontal: 8,
    paddingVertical: 11,
  },

  metricItem: {
    flex: 1,
    alignItems: "center",
  },

  metricValue: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "800",
  },

  metricLabel: {
    color: "#888888",
    fontSize: 8,
    marginTop: 3,
  },

  riskBadge: {
    minWidth: 54,
    height: 31,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 7,
  },

  riskText: {
    fontSize: 9,
    fontWeight: "700",
  },

  lowRiskBadge: {
    backgroundColor: "#e8f6ed",
  },

  lowRiskText: {
    color: "#277a46",
  },

  mediumRiskBadge: {
    backgroundColor: "#fff4dd",
  },

  mediumRiskText: {
    color: "#a96b00",
  },

  highRiskBadge: {
    backgroundColor: "#ffeaea",
  },

  highRiskText: {
    color: "#c0392b",
  },

  matchesTitle: {
    color: "#777777",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 15,
    marginBottom: 8,
  },

  indicatorContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
  },

  indicatorBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e8f6ed",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginRight: 6,
    marginBottom: 6,
  },

  indicatorText: {
    color: "#277a46",
    fontSize: 9,
    fontWeight: "700",
    marginLeft: 4,
  },

  noMatchBadge: {
    backgroundColor: "#eeeeef",
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  noMatchText: {
    color: "#777777",
    fontSize: 9,
    fontWeight: "600",
  },

  detailFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#eeeeee",
    marginTop: 10,
    paddingTop: 11,
  },

  detailFooterText: {
    color: "#777777",
    fontSize: 10,
    fontWeight: "600",
  },

  newScanButton: {
    height: 54,
    borderRadius: 15,
    backgroundColor: "#111111",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },

  newScanButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },

  pressed: {
    opacity: 0.7,
  },
});
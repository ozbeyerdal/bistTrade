import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../../contexts/AuthContext";
import {
  createStrategy,
  deleteStrategy,
  Strategy,
  StrategyCondition,
  StrategyOperator,
  subscribeToStrategies,
  updateStrategy,
} from "../../services/strategyService";

type IndicatorOption = {
  name: string;
  defaultPeriod: number;
  requiresPeriod: boolean;
};

type RightMode = "value" | "indicator";
type AnyOperand =
  | StrategyCondition["left"]
  | StrategyCondition["right"];

const INDICATORS: IndicatorOption[] = [
  { name: "Close", defaultPeriod: 1, requiresPeriod: false },
  { name: "RSI", defaultPeriod: 14, requiresPeriod: true },
  { name: "SMA", defaultPeriod: 20, requiresPeriod: true },
  { name: "EMA", defaultPeriod: 20, requiresPeriod: true },
  { name: "MACD", defaultPeriod: 12, requiresPeriod: false },
  { name: "MACD Signal", defaultPeriod: 9, requiresPeriod: false },
  { name: "MACD Histogram", defaultPeriod: 9, requiresPeriod: false },
  { name: "Bollinger Upper", defaultPeriod: 20, requiresPeriod: true },
  { name: "Bollinger Middle", defaultPeriod: 20, requiresPeriod: true },
  { name: "Bollinger Lower", defaultPeriod: 20, requiresPeriod: true },
];

const OPERATORS: Array<{
  value: StrategyOperator;
  label: string;
}> = [
  { value: "<", label: "Küçüktür" },
  { value: "<=", label: "Küçük veya eşittir" },
  { value: ">", label: "Büyüktür" },
  { value: ">=", label: "Büyük veya eşittir" },
  { value: "==", label: "Eşittir" },
  { value: "crossesAbove", label: "Yukarı keser" },
  { value: "crossesBelow", label: "Aşağı keser" },
];

function createConditionId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function getIndicatorOption(name: string): IndicatorOption {
  return INDICATORS.find((item) => item.name === name) ?? INDICATORS[0];
}

function getOperatorLabel(operator: StrategyOperator): string {
  return OPERATORS.find((item) => item.value === operator)?.label ?? operator;
}

function isIndicatorOperand(
  operand: AnyOperand
): operand is AnyOperand & { indicator: string; period: number } {
  return (
    typeof operand === "object" &&
    operand !== null &&
    "indicator" in operand &&
    typeof operand.indicator === "string" &&
    "period" in operand &&
    typeof operand.period === "number"
  );
}

function isValueOperand(
  operand: AnyOperand
): operand is AnyOperand & { value: number } {
  return (
    typeof operand === "object" &&
    operand !== null &&
    "value" in operand &&
    typeof operand.value === "number"
  );
}

function createIndicatorOperand(
  option: IndicatorOption,
  periodText: string
): StrategyCondition["left"] {
  return {
    type: "indicator",
    indicator: option.name,
    period: option.requiresPeriod
      ? Number(periodText)
      : option.defaultPeriod,
  } as StrategyCondition["left"];
}

function createValueOperand(value: number): StrategyCondition["right"] {
  return {
    type: "value",
    value,
  } as StrategyCondition["right"];
}

function getOperandLabel(operand: AnyOperand): string {
  if (isIndicatorOperand(operand)) {
    const option = getIndicatorOption(operand.indicator);
    return option.requiresPeriod
      ? `${operand.indicator} (${operand.period})`
      : operand.indicator;
  }

  if (isValueOperand(operand)) {
    return `${operand.value}`;
  }

  return "Bilinmeyen operand";
}

function getConditionLabel(condition: StrategyCondition): string {
  return `${getOperandLabel(condition.left)} ${getOperatorLabel(
    condition.operator
  )} ${getOperandLabel(condition.right)}`;
}

export default function StrategiesScreen() {
  const { user } = useAuth();

  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingStrategy, setEditingStrategy] = useState<Strategy | null>(null);
  const [strategyName, setStrategyName] = useState("");
  const [draftConditions, setDraftConditions] = useState<StrategyCondition[]>([]);

  const [leftIndicator, setLeftIndicator] = useState(
    getIndicatorOption("RSI")
  );
  const [leftPeriod, setLeftPeriod] = useState("14");
  const [operator, setOperator] = useState<StrategyOperator>("<");
  const [rightMode, setRightMode] = useState<RightMode>("value");
  const [rightValue, setRightValue] = useState("30");
  const [rightIndicator, setRightIndicator] = useState(
    getIndicatorOption("EMA")
  );
  const [rightPeriod, setRightPeriod] = useState("20");

  useEffect(() => {
    if (!user?.uid) {
      setStrategies([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    return subscribeToStrategies(
      user.uid,
      (items) => {
        setStrategies(items);
        setLoading(false);
      },
      (error) => {
        console.log("Stratejiler yüklenemedi:", error);
        setLoading(false);
        Alert.alert("Yükleme Hatası", "Stratejiler yüklenemedi.");
      }
    );
  }, [user?.uid]);

  const preview = useMemo(() => {
    const left = leftIndicator.requiresPeriod
      ? `${leftIndicator.name} (${leftPeriod})`
      : leftIndicator.name;

    const right =
      rightMode === "value"
        ? rightValue || "0"
        : rightIndicator.requiresPeriod
          ? `${rightIndicator.name} (${rightPeriod})`
          : rightIndicator.name;

    return `${left} ${getOperatorLabel(operator)} ${right}`;
  }, [
    leftIndicator,
    leftPeriod,
    operator,
    rightMode,
    rightValue,
    rightIndicator,
    rightPeriod,
  ]);

  const resetBuilder = () => {
    const defaultLeft = getIndicatorOption("RSI");
    const defaultRight = getIndicatorOption("EMA");

    setLeftIndicator(defaultLeft);
    setLeftPeriod(defaultLeft.defaultPeriod.toString());
    setOperator("<");
    setRightMode("value");
    setRightValue("30");
    setRightIndicator(defaultRight);
    setRightPeriod(defaultRight.defaultPeriod.toString());
  };

  const resetForm = () => {
    setEditingStrategy(null);
    setStrategyName("");
    setDraftConditions([]);
    resetBuilder();
  };

  const openCreateModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (strategy: Strategy) => {
    setEditingStrategy(strategy);
    setStrategyName(strategy.name);
    setDraftConditions(
      strategy.conditions.map((condition) => ({
        ...condition,
        left: { ...condition.left },
        right: { ...condition.right },
      }))
    );

    const first = strategy.conditions[0];

    if (first) {
      if (isIndicatorOperand(first.left)) {
        const option = getIndicatorOption(first.left.indicator);
        setLeftIndicator(option);
        setLeftPeriod(first.left.period.toString());
      }

      setOperator(first.operator);

      if (isIndicatorOperand(first.right)) {
        const option = getIndicatorOption(first.right.indicator);
        setRightMode("indicator");
        setRightIndicator(option);
        setRightPeriod(first.right.period.toString());
      } else if (isValueOperand(first.right)) {
        setRightMode("value");
        setRightValue(first.right.value.toString());
      }
    } else {
      resetBuilder();
    }

    setModalVisible(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalVisible(false);
    resetForm();
  };

  const selectLeftIndicator = (item: IndicatorOption) => {
    setLeftIndicator(item);
    setLeftPeriod(item.defaultPeriod.toString());
  };

  const selectRightIndicator = (item: IndicatorOption) => {
    setRightIndicator(item);
    setRightPeriod(item.defaultPeriod.toString());
  };

  const validatePeriod = (
    item: IndicatorOption,
    periodText: string,
    label: string
  ): boolean => {
    if (!item.requiresPeriod) return true;

    const value = Number(periodText);

    if (!Number.isInteger(value) || value <= 0) {
      Alert.alert(
        "Geçersiz Periyot",
        `${label} sıfırdan büyük bir tam sayı olmalıdır.`
      );
      return false;
    }

    return true;
  };

  const addCondition = () => {
    if (!validatePeriod(leftIndicator, leftPeriod, "Sol operand periyodu")) {
      return;
    }

    if (
      rightMode === "indicator" &&
      !validatePeriod(
        rightIndicator,
        rightPeriod,
        "Sağ operand periyodu"
      )
    ) {
      return;
    }

    const left = createIndicatorOperand(leftIndicator, leftPeriod);
    let right: StrategyCondition["right"];

    if (rightMode === "value") {
      const parsedValue = Number(rightValue);

      if (!Number.isFinite(parsedValue)) {
        Alert.alert("Geçersiz Değer", "Geçerli bir sayısal değer yaz.");
        return;
      }

      right = createValueOperand(parsedValue);
    } else {
      right = createIndicatorOperand(
        rightIndicator,
        rightPeriod
      ) as StrategyCondition["right"];
    }

    const condition: StrategyCondition = {
      id: createConditionId(),
      left,
      operator,
      right,
    };

    setDraftConditions((current) => [...current, condition]);
  };

  const moveCondition = (index: number, direction: -1 | 1) => {
    setDraftConditions((current) => {
      const target = index + direction;

      if (target < 0 || target >= current.length) {
        return current;
      }

      const updated = [...current];
      [updated[index], updated[target]] = [updated[target], updated[index]];
      return updated;
    });
  };

  const saveStrategy = async () => {
    if (!user?.uid) {
      Alert.alert("Oturum Hatası", "Yeniden giriş yapmalısın.");
      return;
    }

    const name = strategyName.trim();

    if (!name) {
      Alert.alert("Strateji Adı", "Strateji adını yaz.");
      return;
    }

    if (draftConditions.length === 0) {
      Alert.alert("Koşul Eksik", "En az bir koşul eklemelisin.");
      return;
    }

    try {
      setSaving(true);

      if (editingStrategy) {
        await updateStrategy(user.uid, editingStrategy.id, {
          name,
          conditions: draftConditions,
        });
        Alert.alert("Başarılı", "Strateji güncellendi.");
      } else {
        await createStrategy(user.uid, {
          name,
          conditions: draftConditions,
        });
        Alert.alert("Başarılı", "Strateji kaydedildi.");
      }

      setModalVisible(false);
      resetForm();
    } catch (error) {
      console.log("Strateji kayıt hatası:", error);
      Alert.alert(
        "Kayıt Hatası",
        error instanceof Error ? error.message : "Strateji kaydedilemedi."
      );
    } finally {
      setSaving(false);
    }
  };

  const removeStrategy = (strategy: Strategy) => {
    Alert.alert(
      "Stratejiyi Sil",
      `"${strategy.name}" silinsin mi?`,
      [
        { text: "Vazgeç", style: "cancel" },
        {
          text: "Sil",
          style: "destructive",
          onPress: async () => {
            if (!user?.uid) return;

            try {
              await deleteStrategy(user.uid, strategy.id);
            } catch (error) {
              console.log("Silme hatası:", error);
              Alert.alert("Silme Hatası", "Strateji silinemedi.");
            }
          },
        },
      ]
    );
  };

  const startScan = (strategy: Strategy) => {
    router.push({
      pathname: "/result",
      params: {
        strategyId: strategy.id,
        strategyName: strategy.name,
      },
    });
  };

  const renderIndicatorChips = (
    selected: IndicatorOption,
    onSelect: (item: IndicatorOption) => void
  ) => (
    <View style={styles.wrap}>
      {INDICATORS.map((item) => {
        const active = item.name === selected.name;

        return (
          <Pressable
            key={item.name}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onSelect(item)}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {item.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Stratejiler</Text>
        <Text style={styles.subtitle}>
          İndikatörleri sabit değerlerle veya başka indikatörlerle karşılaştır.
        </Text>

        <Pressable style={styles.createButton} onPress={openCreateModal}>
          <Ionicons name="add-circle-outline" size={22} color="#ffffff" />
          <Text style={styles.createButtonText}>Yeni Strateji Oluştur</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>Stratejilerim</Text>

        {loading ? (
          <View style={styles.centerCard}>
            <ActivityIndicator size="large" color="#111111" />
            <Text style={styles.muted}>Stratejiler yükleniyor...</Text>
          </View>
        ) : strategies.length === 0 ? (
          <View style={styles.centerCard}>
            <Ionicons name="options-outline" size={34} color="#111111" />
            <Text style={styles.emptyTitle}>Henüz stratejin yok</Text>
          </View>
        ) : (
          strategies.map((strategy) => (
            <View key={strategy.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>{strategy.name}</Text>
                  <Text style={styles.muted}>
                    {strategy.conditions.length} koşul
                  </Text>
                </View>

                <Pressable
                  style={styles.iconButton}
                  onPress={() => openEditModal(strategy)}
                >
                  <Ionicons name="create-outline" size={19} color="#315efb" />
                </Pressable>

                <Pressable
                  style={styles.iconButton}
                  onPress={() => removeStrategy(strategy)}
                >
                  <Ionicons name="trash-outline" size={19} color="#c0392b" />
                </Pressable>
              </View>

              {strategy.conditions.map((condition, index) => (
                <View key={condition.id} style={styles.condition}>
                  <Text style={styles.conditionNumber}>{index + 1}</Text>
                  <Text style={styles.conditionText}>
                    {getConditionLabel(condition)}
                  </Text>
                </View>
              ))}

              <Pressable
                style={styles.scanButton}
                onPress={() => startScan(strategy)}
              >
                <Ionicons name="scan-outline" size={18} color="#ffffff" />
                <Text style={styles.scanButtonText}>Bu Stratejiyle Tara</Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeModal}
      >
        <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View style={styles.modalHeader}>
              <Pressable style={styles.closeButton} onPress={closeModal}>
                <Ionicons name="close" size={24} color="#111111" />
              </Pressable>
              <Text style={styles.modalTitle}>
                {editingStrategy ? "Stratejiyi Düzenle" : "Yeni Strateji"}
              </Text>
              <View style={styles.closeButton} />
            </View>

            <ScrollView
              contentContainerStyle={styles.modalContent}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.label}>Strateji adı</Text>
              <TextInput
                style={styles.input}
                value={strategyName}
                onChangeText={setStrategyName}
                placeholder="Örn. MACD ve Bollinger"
                placeholderTextColor="#999999"
              />

              <Text style={styles.builderTitle}>Sol operand</Text>
              {renderIndicatorChips(leftIndicator, selectLeftIndicator)}

              {leftIndicator.requiresPeriod && (
                <>
                  <Text style={styles.label}>Sol periyot</Text>
                  <TextInput
                    style={styles.input}
                    value={leftPeriod}
                    onChangeText={setLeftPeriod}
                    keyboardType="numeric"
                  />
                </>
              )}

              <Text style={styles.builderTitle}>Operatör</Text>
              <View style={styles.wrap}>
                {OPERATORS.map((item) => {
                  const active = item.value === operator;

                  return (
                    <Pressable
                      key={item.value}
                      style={[styles.chip, active && styles.operatorActive]}
                      onPress={() => setOperator(item.value)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.operatorTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.builderTitle}>Sağ operand</Text>
              <View style={styles.modeRow}>
                <Pressable
                  style={[
                    styles.modeButton,
                    rightMode === "value" && styles.modeButtonActive,
                  ]}
                  onPress={() => setRightMode("value")}
                >
                  <Text
                    style={[
                      styles.modeText,
                      rightMode === "value" && styles.modeTextActive,
                    ]}
                  >
                    Sabit değer
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.modeButton,
                    rightMode === "indicator" && styles.modeButtonActive,
                  ]}
                  onPress={() => setRightMode("indicator")}
                >
                  <Text
                    style={[
                      styles.modeText,
                      rightMode === "indicator" && styles.modeTextActive,
                    ]}
                  >
                    İndikatör
                  </Text>
                </Pressable>
              </View>

              {rightMode === "value" ? (
                <>
                  <Text style={styles.label}>Sayısal değer</Text>
                  <TextInput
                    style={styles.input}
                    value={rightValue}
                    onChangeText={setRightValue}
                    keyboardType="numbers-and-punctuation"
                  />
                </>
              ) : (
                <>
                  {renderIndicatorChips(
                    rightIndicator,
                    selectRightIndicator
                  )}

                  {rightIndicator.requiresPeriod && (
                    <>
                      <Text style={styles.label}>Sağ periyot</Text>
                      <TextInput
                        style={styles.input}
                        value={rightPeriod}
                        onChangeText={setRightPeriod}
                        keyboardType="numeric"
                      />
                    </>
                  )}
                </>
              )}

              <View style={styles.preview}>
                <Text style={styles.previewLabel}>Koşul önizlemesi</Text>
                <Text style={styles.previewText}>{preview}</Text>
              </View>

              <Pressable style={styles.secondaryButton} onPress={addCondition}>
                <Ionicons name="add-circle-outline" size={19} color="#111111" />
                <Text style={styles.secondaryButtonText}>Koşulu Ekle</Text>
              </Pressable>

              <Text style={styles.builderTitle}>
                Strateji koşulları ({draftConditions.length})
              </Text>

              {draftConditions.length === 0 ? (
                <View style={styles.centerCard}>
                  <Text style={styles.muted}>Henüz koşul eklenmedi.</Text>
                </View>
              ) : (
                draftConditions.map((condition, index) => (
                  <View key={condition.id} style={styles.draftCondition}>
                    <Text style={styles.conditionNumber}>{index + 1}</Text>

                    <Text style={[styles.conditionText, styles.flex]}>
                      {getConditionLabel(condition)}
                    </Text>

                    <Pressable
                      disabled={index === 0}
                      style={styles.smallButton}
                      onPress={() => moveCondition(index, -1)}
                    >
                      <Ionicons
                        name="chevron-up"
                        size={17}
                        color={index === 0 ? "#bbbbbb" : "#555555"}
                      />
                    </Pressable>

                    <Pressable
                      disabled={index === draftConditions.length - 1}
                      style={styles.smallButton}
                      onPress={() => moveCondition(index, 1)}
                    >
                      <Ionicons
                        name="chevron-down"
                        size={17}
                        color={
                          index === draftConditions.length - 1
                            ? "#bbbbbb"
                            : "#555555"
                        }
                      />
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        setDraftConditions((current) =>
                          current.filter((item) => item.id !== condition.id)
                        )
                      }
                    >
                      <Ionicons name="close-circle" size={22} color="#c0392b" />
                    </Pressable>
                  </View>
                ))
              )}

              <Pressable
                style={[styles.saveButton, saving && styles.disabled]}
                onPress={saveStrategy}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons name="save-outline" size={19} color="#ffffff" />
                    <Text style={styles.saveButtonText}>
                      {editingStrategy
                        ? "Değişiklikleri Kaydet"
                        : "Stratejiyi Kaydet"}
                    </Text>
                  </>
                )}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f5f6f8" },
  flex: { flex: 1 },
  content: { padding: 18, paddingBottom: 30 },
  title: { fontSize: 29, fontWeight: "800", color: "#111111" },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: "#777777",
    marginTop: 7,
    marginBottom: 20,
  },
  createButton: {
    height: 58,
    borderRadius: 16,
    backgroundColor: "#111111",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  createButtonText: {
    color: "#ffffff",
    fontWeight: "700",
    marginLeft: 8,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#111111",
    marginTop: 26,
    marginBottom: 12,
  },
  centerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e5e5e5",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 10,
    color: "#111111",
  },
  muted: { fontSize: 11, color: "#888888", marginTop: 5 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    padding: 15,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#111111" },
  iconButton: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: "#f0f1f4",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 7,
  },
  condition: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f6f6f7",
    padding: 10,
    borderRadius: 12,
    marginBottom: 7,
  },
  conditionNumber: {
    minWidth: 28,
    height: 28,
    lineHeight: 28,
    textAlign: "center",
    borderRadius: 9,
    overflow: "hidden",
    backgroundColor: "#111111",
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
    marginRight: 9,
  },
  conditionText: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "600",
  },
  scanButton: {
    height: 47,
    borderRadius: 13,
    backgroundColor: "#111111",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  scanButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 7,
  },
  modalHeader: {
    height: 62,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e8e8e8",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#f0f1f4",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { fontSize: 17, fontWeight: "700", color: "#111111" },
  modalContent: { padding: 18, paddingBottom: 35 },
  label: {
    color: "#555555",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 8,
  },
  input: {
    height: 51,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dddddd",
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    color: "#111111",
    marginBottom: 14,
  },
  builderTitle: {
    color: "#111111",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 22,
    marginBottom: 12,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", marginBottom: 8 },
  chip: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#dedede",
    backgroundColor: "#ffffff",
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginRight: 7,
    marginBottom: 7,
  },
  chipActive: { backgroundColor: "#111111", borderColor: "#111111" },
  chipText: { color: "#555555", fontSize: 11, fontWeight: "600" },
  chipTextActive: { color: "#ffffff" },
  operatorActive: { backgroundColor: "#eaf0ff", borderColor: "#315efb" },
  operatorTextActive: { color: "#315efb" },
  modeRow: { flexDirection: "row", marginBottom: 16 },
  modeButton: {
    flex: 1,
    height: 45,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#dedede",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  modeButtonActive: { backgroundColor: "#111111", borderColor: "#111111" },
  modeText: { color: "#666666", fontSize: 11, fontWeight: "700" },
  modeTextActive: { color: "#ffffff" },
  preview: {
    backgroundColor: "#eaf0ff",
    borderRadius: 14,
    padding: 14,
    marginTop: 10,
  },
  previewLabel: { color: "#6476aa", fontSize: 10, marginBottom: 5 },
  previewText: { color: "#244db9", fontSize: 13, fontWeight: "700" },
  secondaryButton: {
    height: 49,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#cccccc",
    backgroundColor: "#ffffff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  secondaryButtonText: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 7,
  },
  draftCondition: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    padding: 10,
    marginBottom: 8,
  },
  smallButton: {
    width: 29,
    height: 29,
    borderRadius: 9,
    backgroundColor: "#f0f1f4",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
  },
  saveButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: "#111111",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
  },
  saveButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },
  disabled: { opacity: 0.55 },
});
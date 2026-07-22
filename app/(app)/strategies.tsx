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
  defaultTarget: number;
};

const indicators: IndicatorOption[] = [
  {
    name: "RSI",
    defaultPeriod: 14,
    defaultTarget: 30,
  },
  {
    name: "WaveTrend",
    defaultPeriod: 10,
    defaultTarget: 0,
  },
  {
    name: "MACD",
    defaultPeriod: 12,
    defaultTarget: 0,
  },
  {
    name: "SMA",
    defaultPeriod: 50,
    defaultTarget: 0,
  },
  {
    name: "EMA",
    defaultPeriod: 50,
    defaultTarget: 0,
  },
  {
    name: "Bollinger",
    defaultPeriod: 20,
    defaultTarget: 0,
  },
  {
    name: "Stochastic RSI",
    defaultPeriod: 14,
    defaultTarget: 20,
  },
  {
    name: "Parabolic SAR",
    defaultPeriod: 14,
    defaultTarget: 0,
  },
  {
    name: "Ichimoku",
    defaultPeriod: 26,
    defaultTarget: 0,
  },
  {
    name: "SuperTrend",
    defaultPeriod: 10,
    defaultTarget: 0,
  },
  {
    name: "MFI",
    defaultPeriod: 14,
    defaultTarget: 20,
  },
  {
    name: "Fisher",
    defaultPeriod: 10,
    defaultTarget: 0,
  },
];

const operators: {
  value: StrategyOperator;
  label: string;
}[] = [
  {
    value: "<",
    label: "Küçüktür",
  },
  {
    value: "<=",
    label: "Küçük veya eşittir",
  },
  {
    value: ">",
    label: "Büyüktür",
  },
  {
    value: ">=",
    label: "Büyük veya eşittir",
  },
  {
    value: "==",
    label: "Eşittir",
  },
  {
    value: "crossesAbove",
    label: "Yukarı keser",
  },
  {
    value: "crossesBelow",
    label: "Aşağı keser",
  },
];

function createConditionId(): string {
  return `${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 9)}`;
}

function getOperatorLabel(
  operator: StrategyOperator
): string {
  return (
    operators.find(
      (item) => item.value === operator
    )?.label ?? operator
  );
}

function getIndicatorOption(
  indicatorName: string
): IndicatorOption {
  return (
    indicators.find(
      (indicator) =>
        indicator.name === indicatorName
    ) ?? indicators[0]
  );
}

export default function StrategiesScreen() {
  const { user } = useAuth();

  const [strategies, setStrategies] = useState<
    Strategy[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalVisible, setModalVisible] =
    useState(false);

  const [
    editingStrategy,
    setEditingStrategy,
  ] = useState<Strategy | null>(null);

  const [strategyName, setStrategyName] =
    useState("");

  const [
    selectedIndicator,
    setSelectedIndicator,
  ] = useState<IndicatorOption>(indicators[0]);

  const [
    selectedOperator,
    setSelectedOperator,
  ] = useState<StrategyOperator>("<");

  const [period, setPeriod] = useState(
    indicators[0].defaultPeriod.toString()
  );

  const [targetValue, setTargetValue] =
    useState(
      indicators[0].defaultTarget.toString()
    );

  const [
    draftConditions,
    setDraftConditions,
  ] = useState<StrategyCondition[]>([]);

  useEffect(() => {
    if (!user?.uid) {
      setStrategies([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const unsubscribe = subscribeToStrategies(
      user.uid,
      (loadedStrategies) => {
        setStrategies(loadedStrategies);
        setLoading(false);
      },
      (error) => {
        console.log(
          "Stratejiler yüklenemedi:",
          error
        );

        setLoading(false);

        Alert.alert(
          "Yükleme Hatası",
          "Stratejiler yüklenirken bir hata oluştu."
        );
      }
    );

    return unsubscribe;
  }, [user?.uid]);

  const selectedOperatorLabel = useMemo(() => {
    return getOperatorLabel(selectedOperator);
  }, [selectedOperator]);

  const resetConditionBuilder = () => {
    const firstIndicator = indicators[0];

    setSelectedIndicator(firstIndicator);
    setSelectedOperator("<");
    setPeriod(
      firstIndicator.defaultPeriod.toString()
    );
    setTargetValue(
      firstIndicator.defaultTarget.toString()
    );
  };

  const resetForm = () => {
    setEditingStrategy(null);
    setStrategyName("");
    setDraftConditions([]);
    resetConditionBuilder();
  };

  const openCreateModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (
    strategy: Strategy
  ) => {
    setEditingStrategy(strategy);
    setStrategyName(strategy.name);

    setDraftConditions(
      strategy.conditions.map((condition) => ({
        ...condition,
      }))
    );

    const firstCondition =
      strategy.conditions[0];

    if (firstCondition) {
      setSelectedIndicator(
        getIndicatorOption(
          firstCondition.indicator
        )
      );

      setSelectedOperator(
        firstCondition.operator
      );

      setPeriod(
        firstCondition.period.toString()
      );

      setTargetValue(
        firstCondition.targetValue.toString()
      );
    } else {
      resetConditionBuilder();
    }

    setModalVisible(true);
  };

  const closeModal = () => {
    if (saving) {
      return;
    }

    setModalVisible(false);
    resetForm();
  };

  const handleIndicatorSelect = (
    indicator: IndicatorOption
  ) => {
    setSelectedIndicator(indicator);

    setPeriod(
      indicator.defaultPeriod.toString()
    );

    setTargetValue(
      indicator.defaultTarget.toString()
    );
  };

  const addCondition = () => {
    const parsedPeriod = Number(period);
    const parsedTargetValue =
      Number(targetValue);

    if (
      !Number.isFinite(parsedPeriod) ||
      parsedPeriod <= 0
    ) {
      Alert.alert(
        "Geçersiz Periyot",
        "Periyot sıfırdan büyük bir sayı olmalıdır."
      );

      return;
    }

    if (
      !Number.isFinite(parsedTargetValue)
    ) {
      Alert.alert(
        "Geçersiz Değer",
        "Hedef değer geçerli bir sayı olmalıdır."
      );

      return;
    }

    const newCondition: StrategyCondition = {
      id: createConditionId(),
      indicator: selectedIndicator.name,
      period: parsedPeriod,
      operator: selectedOperator,
      targetValue: parsedTargetValue,
    };

    setDraftConditions(
      (currentConditions) => [
        ...currentConditions,
        newCondition,
      ]
    );
  };

  const removeCondition = (
    conditionId: string
  ) => {
    setDraftConditions(
      (currentConditions) =>
        currentConditions.filter(
          (condition) =>
            condition.id !== conditionId
        )
    );
  };

  const moveConditionUp = (
    conditionIndex: number
  ) => {
    if (conditionIndex <= 0) {
      return;
    }

    setDraftConditions(
      (currentConditions) => {
        const updatedConditions = [
          ...currentConditions,
        ];

        const previousCondition =
          updatedConditions[
            conditionIndex - 1
          ];

        updatedConditions[
          conditionIndex - 1
        ] =
          updatedConditions[
            conditionIndex
          ];

        updatedConditions[
          conditionIndex
        ] = previousCondition;

        return updatedConditions;
      }
    );
  };

  const moveConditionDown = (
    conditionIndex: number
  ) => {
    setDraftConditions(
      (currentConditions) => {
        if (
          conditionIndex >=
          currentConditions.length - 1
        ) {
          return currentConditions;
        }

        const updatedConditions = [
          ...currentConditions,
        ];

        const nextCondition =
          updatedConditions[
            conditionIndex + 1
          ];

        updatedConditions[
          conditionIndex + 1
        ] =
          updatedConditions[
            conditionIndex
          ];

        updatedConditions[
          conditionIndex
        ] = nextCondition;

        return updatedConditions;
      }
    );
  };

  const handleSaveStrategy = async () => {
    if (!user?.uid) {
      Alert.alert(
        "Oturum Hatası",
        "Strateji kaydetmek için yeniden giriş yapmalısın."
      );

      return;
    }

    const trimmedName =
      strategyName.trim();

    if (!trimmedName) {
      Alert.alert(
        "Strateji Adı",
        "Lütfen stratejin için bir ad yaz."
      );

      return;
    }

    if (draftConditions.length === 0) {
      Alert.alert(
        "Koşul Eksik",
        "Stratejiyi kaydetmeden önce en az bir koşul eklemelisin."
      );

      return;
    }

    try {
      setSaving(true);

      if (editingStrategy) {
        await updateStrategy(
          user.uid,
          editingStrategy.id,
          {
            name: trimmedName,
            conditions: draftConditions,
          }
        );

        Alert.alert(
          "Strateji Güncellendi",
          "Stratejide yaptığın değişiklikler kaydedildi."
        );
      } else {
        await createStrategy(user.uid, {
          name: trimmedName,
          conditions: draftConditions,
        });

        Alert.alert(
          "Strateji Kaydedildi",
          "Stratejin Firestore'a başarıyla kaydedildi."
        );
      }

      setModalVisible(false);
      resetForm();
    } catch (error) {
      console.log(
        "Strateji kaydetme hatası:",
        error
      );

      const message =
        error instanceof Error
          ? error.message
          : editingStrategy
            ? "Strateji güncellenemedi."
            : "Strateji kaydedilemedi.";

      Alert.alert(
        editingStrategy
          ? "Güncelleme Hatası"
          : "Kayıt Hatası",
        message
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteStrategy = (
    strategy: Strategy
  ) => {
    Alert.alert(
      "Stratejiyi Sil",
      `"${strategy.name}" isimli stratejiyi silmek istediğine emin misin?`,
      [
        {
          text: "Vazgeç",
          style: "cancel",
        },
        {
          text: "Sil",
          style: "destructive",
          onPress: () =>
            handleDeleteStrategy(
              strategy.id
            ),
        },
      ]
    );
  };

  const handleDeleteStrategy = async (
    strategyId: string
  ) => {
    if (!user?.uid) {
      return;
    }

    try {
      await deleteStrategy(
        user.uid,
        strategyId
      );
    } catch (error) {
      console.log(
        "Strateji silme hatası:",
        error
      );

      Alert.alert(
        "Silme Hatası",
        "Strateji silinemedi. Lütfen tekrar dene."
      );
    }
  };

  const handleStartScan = (
    strategy: Strategy
  ) => {
    router.push({
      pathname: "/result",
      params: {
        strategyId: strategy.id,
        strategyName: strategy.name,
      },
    });
  };

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={
          styles.content
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>
          Stratejiler
        </Text>

        <Text style={styles.subtitle}>
          İndikatör koşullarını birleştir,
          kendi tarama stratejini oluştur,
          düzenle ve Firestore&apos;a
          kaydet.
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.createButton,
            pressed && styles.pressed,
          ]}
          onPress={openCreateModal}
        >
          <View
            style={
              styles.createButtonIcon
            }
          >
            <Ionicons
              name="add"
              size={21}
              color="#ffffff"
            />
          </View>

          <View
            style={
              styles.createButtonContent
            }
          >
            <Text
              style={
                styles.createButtonTitle
              }
            >
              Yeni Strateji Oluştur
            </Text>

            <Text
              style={
                styles.createButtonDescription
              }
            >
              Teknik indikatör koşullarını
              belirle
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={21}
            color="#ffffff"
          />
        </Pressable>

        <View
          style={styles.sectionHeader}
        >
          <View>
            <Text
              style={styles.sectionTitle}
            >
              Stratejilerim
            </Text>

            <Text
              style={
                styles.sectionDescription
              }
            >
              Kaydedilen stratejilerini
              düzenleyebilir veya silebilirsin
            </Text>
          </View>

          {!loading && (
            <View
              style={styles.countBadge}
            >
              <Text
                style={
                  styles.countBadgeText
                }
              >
                {strategies.length}
              </Text>
            </View>
          )}
        </View>

        {loading ? (
          <View
            style={styles.loadingCard}
          >
            <ActivityIndicator
              size="large"
              color="#111111"
            />

            <Text
              style={styles.loadingText}
            >
              Stratejiler yükleniyor...
            </Text>
          </View>
        ) : strategies.length === 0 ? (
          <View style={styles.emptyCard}>
            <View
              style={styles.emptyIcon}
            >
              <Ionicons
                name="options-outline"
                size={31}
                color="#111111"
              />
            </View>

            <Text
              style={styles.emptyTitle}
            >
              Henüz stratejin yok
            </Text>

            <Text
              style={
                styles.emptyDescription
              }
            >
              İlk stratejini oluşturarak
              teknik koşullarını
              Firestore&apos;a
              kaydedebilirsin.
            </Text>
          </View>
        ) : (
          strategies.map((strategy) => (
            <View
              key={strategy.id}
              style={styles.strategyCard}
            >
              <View
                style={
                  styles.strategyHeader
                }
              >
                <View
                  style={
                    styles.strategyIcon
                  }
                >
                  <Ionicons
                    name="analytics-outline"
                    size={22}
                    color="#111111"
                  />
                </View>

                <View
                  style={
                    styles.strategyIdentity
                  }
                >
                  <Text
                    style={
                      styles.strategyName
                    }
                    numberOfLines={1}
                  >
                    {strategy.name}
                  </Text>

                  <Text
                    style={
                      styles.strategyConditionCount
                    }
                  >
                    {
                      strategy.conditions
                        .length
                    }{" "}
                    koşul
                  </Text>
                </View>

                <View
                  style={
                    styles.cardActions
                  }
                >
                  <Pressable
                    style={({
                      pressed,
                    }) => [
                      styles.editButton,
                      pressed &&
                        styles.pressed,
                    ]}
                    onPress={() =>
                      openEditModal(
                        strategy
                      )
                    }
                  >
                    <Ionicons
                      name="create-outline"
                      size={19}
                      color="#315efb"
                    />
                  </Pressable>

                  <Pressable
                    style={({
                      pressed,
                    }) => [
                      styles.deleteButton,
                      pressed &&
                        styles.pressed,
                    ]}
                    onPress={() =>
                      confirmDeleteStrategy(
                        strategy
                      )
                    }
                  >
                    <Ionicons
                      name="trash-outline"
                      size={19}
                      color="#c0392b"
                    />
                  </Pressable>
                </View>
              </View>

              <View
                style={
                  styles.conditionList
                }
              >
                {strategy.conditions.map(
                  (
                    condition,
                    index
                  ) => (
                    <View
                      key={condition.id}
                      style={
                        styles.savedCondition
                      }
                    >
                      <View
                        style={
                          styles.savedConditionNumber
                        }
                      >
                        <Text
                          style={
                            styles.savedConditionNumberText
                          }
                        >
                          {index + 1}
                        </Text>
                      </View>

                      <View
                        style={
                          styles.savedConditionContent
                        }
                      >
                        <Text
                          style={
                            styles.savedConditionTitle
                          }
                        >
                          {
                            condition.indicator
                          }{" "}
                          (
                          {
                            condition.period
                          }
                          )
                        </Text>

                        <Text
                          style={
                            styles.savedConditionDescription
                          }
                        >
                          {getOperatorLabel(
                            condition.operator
                          )}{" "}
                          {
                            condition.targetValue
                          }
                        </Text>
                      </View>
                    </View>
                  )
                )}
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.scanButton,
                  pressed &&
                    styles.pressed,
                ]}
                onPress={() =>
                  handleStartScan(strategy)
                }
              >
                <Ionicons
                  name="scan-outline"
                  size={18}
                  color="#ffffff"
                />

                <Text
                  style={
                    styles.scanButtonText
                  }
                >
                  Bu Stratejiyle Tara
                </Text>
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
        <SafeAreaView
          style={
            styles.modalSafeArea
          }
          edges={["top", "bottom"]}
        >
          <KeyboardAvoidingView
            style={
              styles.modalKeyboardView
            }
            behavior={
              Platform.OS === "ios"
                ? "padding"
                : undefined
            }
          >
            <View
              style={styles.modalHeader}
            >
              <Pressable
                style={
                  styles.modalCloseButton
                }
                onPress={closeModal}
                disabled={saving}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color="#111111"
                />
              </Pressable>

              <Text
                style={styles.modalTitle}
              >
                {editingStrategy
                  ? "Stratejiyi Düzenle"
                  : "Yeni Strateji"}
              </Text>

              <View
                style={
                  styles.modalHeaderSpace
                }
              />
            </View>

            <ScrollView
              contentContainerStyle={
                styles.modalContent
              }
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={
                false
              }
            >
              {editingStrategy && (
                <View
                  style={
                    styles.editInfoCard
                  }
                >
                  <Ionicons
                    name="create-outline"
                    size={19}
                    color="#315efb"
                  />

                  <Text
                    style={
                      styles.editInfoText
                    }
                  >
                    Strateji üzerinde
                    yaptığın değişiklikler
                    Firestore&apos;da
                    güncellenecek.
                  </Text>
                </View>
              )}

              <Text
                style={styles.inputLabel}
              >
                Strateji adı
              </Text>

              <TextInput
                style={styles.textInput}
                value={strategyName}
                onChangeText={
                  setStrategyName
                }
                placeholder="Örn. RSI ve EMA Stratejim"
                placeholderTextColor="#999999"
                maxLength={60}
              />

              <Text
                style={styles.builderTitle}
              >
                Yeni koşul ekle
              </Text>

              <Text
                style={styles.inputLabel}
              >
                İndikatör
              </Text>

              <View
                style={
                  styles.chipContainer
                }
              >
                {indicators.map(
                  (indicator) => {
                    const selected =
                      selectedIndicator.name ===
                      indicator.name;

                    return (
                      <Pressable
                        key={
                          indicator.name
                        }
                        style={[
                          styles.chip,
                          selected &&
                            styles.selectedChip,
                        ]}
                        onPress={() =>
                          handleIndicatorSelect(
                            indicator
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected &&
                              styles.selectedChipText,
                          ]}
                        >
                          {
                            indicator.name
                          }
                        </Text>
                      </Pressable>
                    );
                  }
                )}
              </View>

              <View
                style={styles.inputRow}
              >
                <View
                  style={
                    styles.inputColumn
                  }
                >
                  <Text
                    style={
                      styles.inputLabel
                    }
                  >
                    Periyot
                  </Text>

                  <TextInput
                    style={
                      styles.textInput
                    }
                    value={period}
                    onChangeText={
                      setPeriod
                    }
                    keyboardType="numeric"
                    placeholder="14"
                    placeholderTextColor="#999999"
                  />
                </View>

                <View
                  style={
                    styles.inputColumn
                  }
                >
                  <Text
                    style={
                      styles.inputLabel
                    }
                  >
                    Hedef değer
                  </Text>

                  <TextInput
                    style={
                      styles.textInput
                    }
                    value={targetValue}
                    onChangeText={
                      setTargetValue
                    }
                    keyboardType="numbers-and-punctuation"
                    placeholder="30"
                    placeholderTextColor="#999999"
                  />
                </View>
              </View>

              <Text
                style={styles.inputLabel}
              >
                Koşul
              </Text>

              <View
                style={
                  styles.operatorContainer
                }
              >
                {operators.map(
                  (operator) => {
                    const selected =
                      selectedOperator ===
                      operator.value;

                    return (
                      <Pressable
                        key={
                          operator.value
                        }
                        style={[
                          styles.operatorButton,
                          selected &&
                            styles.selectedOperatorButton,
                        ]}
                        onPress={() =>
                          setSelectedOperator(
                            operator.value
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.operatorButtonText,
                            selected &&
                              styles.selectedOperatorButtonText,
                          ]}
                        >
                          {
                            operator.label
                          }
                        </Text>
                      </Pressable>
                    );
                  }
                )}
              </View>

              <View
                style={
                  styles.conditionPreview
                }
              >
                <Text
                  style={
                    styles.previewLabel
                  }
                >
                  Koşul önizlemesi
                </Text>

                <Text
                  style={
                    styles.previewValue
                  }
                >
                  {
                    selectedIndicator.name
                  }{" "}
                  ({period})
                  {"  "}
                  {
                    selectedOperatorLabel
                  }
                  {"  "}
                  {targetValue}
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.addConditionButton,
                  pressed &&
                    styles.pressed,
                ]}
                onPress={addCondition}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={19}
                  color="#111111"
                />

                <Text
                  style={
                    styles.addConditionButtonText
                  }
                >
                  Koşulu Stratejiye Ekle
                </Text>
              </Pressable>

              <View
                style={styles.draftHeader}
              >
                <Text
                  style={
                    styles.builderTitle
                  }
                >
                  Strateji koşulları
                </Text>

                <Text
                  style={
                    styles.draftCount
                  }
                >
                  {
                    draftConditions.length
                  }
                </Text>
              </View>

              {draftConditions.length ===
              0 ? (
                <View
                  style={
                    styles.noConditionCard
                  }
                >
                  <Text
                    style={
                      styles.noConditionCardText
                    }
                  >
                    Henüz koşul
                    eklenmedi.
                  </Text>
                </View>
              ) : (
                draftConditions.map(
                  (
                    condition,
                    index
                  ) => (
                    <View
                      key={condition.id}
                      style={
                        styles.draftCondition
                      }
                    >
                      <View
                        style={
                          styles.draftConditionIndex
                        }
                      >
                        <Text
                          style={
                            styles.draftConditionIndexText
                          }
                        >
                          {index + 1}
                        </Text>
                      </View>

                      <View
                        style={
                          styles.draftConditionContent
                        }
                      >
                        <Text
                          style={
                            styles.draftConditionTitle
                          }
                        >
                          {
                            condition.indicator
                          }{" "}
                          (
                          {
                            condition.period
                          }
                          )
                        </Text>

                        <Text
                          style={
                            styles.draftConditionDescription
                          }
                        >
                          {getOperatorLabel(
                            condition.operator
                          )}{" "}
                          {
                            condition.targetValue
                          }
                        </Text>
                      </View>

                      <View
                        style={
                          styles.conditionActions
                        }
                      >
                        <Pressable
                          style={[
                            styles.orderButton,
                            index === 0 &&
                              styles.disabledOrderButton,
                          ]}
                          disabled={
                            index === 0
                          }
                          onPress={() =>
                            moveConditionUp(
                              index
                            )
                          }
                        >
                          <Ionicons
                            name="chevron-up"
                            size={17}
                            color={
                              index === 0
                                ? "#bbbbbb"
                                : "#555555"
                            }
                          />
                        </Pressable>

                        <Pressable
                          style={[
                            styles.orderButton,
                            index ===
                              draftConditions.length -
                                1 &&
                              styles.disabledOrderButton,
                          ]}
                          disabled={
                            index ===
                            draftConditions.length -
                              1
                          }
                          onPress={() =>
                            moveConditionDown(
                              index
                            )
                          }
                        >
                          <Ionicons
                            name="chevron-down"
                            size={17}
                            color={
                              index ===
                              draftConditions.length -
                                1
                                ? "#bbbbbb"
                                : "#555555"
                            }
                          />
                        </Pressable>

                        <Pressable
                          style={
                            styles.removeConditionButton
                          }
                          onPress={() =>
                            removeCondition(
                              condition.id
                            )
                          }
                        >
                          <Ionicons
                            name="close-circle"
                            size={22}
                            color="#c0392b"
                          />
                        </Pressable>
                      </View>
                    </View>
                  )
                )
              )}

              <Pressable
                style={({ pressed }) => [
                  styles.saveButton,
                  saving &&
                    styles.disabledButton,
                  pressed &&
                    !saving &&
                    styles.pressed,
                ]}
                onPress={
                  handleSaveStrategy
                }
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator
                    size="small"
                    color="#ffffff"
                  />
                ) : (
                  <>
                    <Ionicons
                      name={
                        editingStrategy
                          ? "save-outline"
                          : "cloud-upload-outline"
                      }
                      size={19}
                      color="#ffffff"
                    />

                    <Text
                      style={
                        styles.saveButtonText
                      }
                    >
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
  safeArea: {
    flex: 1,
    backgroundColor: "#f5f6f8",
  },

  content: {
    paddingHorizontal: 18,
    paddingBottom: 30,
  },

  title: {
    color: "#111111",
    fontSize: 29,
    fontWeight: "800",
    marginTop: 8,
  },

  subtitle: {
    color: "#777777",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 7,
    marginBottom: 22,
  },

  createButton: {
    minHeight: 88,
    borderRadius: 19,
    backgroundColor: "#111111",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 15,
  },

  createButtonIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#2c2c2c",
    alignItems: "center",
    justifyContent: "center",
  },

  createButtonContent: {
    flex: 1,
    marginHorizontal: 13,
  },

  createButtonTitle: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },

  createButtonDescription: {
    color: "#a8a8a8",
    fontSize: 11,
    marginTop: 4,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 28,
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
    maxWidth: 270,
  },

  countBadge: {
    minWidth: 31,
    height: 31,
    borderRadius: 11,
    backgroundColor: "#e8e9ed",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },

  countBadgeText: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "700",
  },

  loadingCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e6e6e6",
    alignItems: "center",
    paddingVertical: 38,
  },

  loadingText: {
    color: "#777777",
    fontSize: 12,
    marginTop: 13,
  },

  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e6e6e6",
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

  strategyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e6e6e6",
    padding: 16,
    marginBottom: 13,
  },

  strategyHeader: {
    flexDirection: "row",
    alignItems: "center",
  },

  strategyIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#f0f1f4",
    alignItems: "center",
    justifyContent: "center",
  },

  strategyIdentity: {
    flex: 1,
    marginLeft: 12,
  },

  strategyName: {
    color: "#111111",
    fontSize: 16,
    fontWeight: "700",
  },

  strategyConditionCount: {
    color: "#888888",
    fontSize: 11,
    marginTop: 4,
  },

  cardActions: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
  },

  editButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: "#edf1ff",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 7,
  },

  deleteButton: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: "#fff0f0",
    alignItems: "center",
    justifyContent: "center",
  },

  conditionList: {
    marginTop: 15,
  },

  savedCondition: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f6f6f7",
    borderRadius: 13,
    padding: 10,
    marginBottom: 7,
  },

  savedConditionNumber: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },

  savedConditionNumberText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },

  savedConditionContent: {
    flex: 1,
    marginLeft: 10,
  },

  savedConditionTitle: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "700",
  },

  savedConditionDescription: {
    color: "#777777",
    fontSize: 10,
    marginTop: 3,
  },

  scanButton: {
    height: 48,
    borderRadius: 13,
    backgroundColor: "#111111",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 9,
  },

  scanButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 7,
  },

  modalSafeArea: {
    flex: 1,
    backgroundColor: "#f5f6f8",
  },

  modalKeyboardView: {
    flex: 1,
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

  modalCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#f0f1f4",
    alignItems: "center",
    justifyContent: "center",
  },

  modalTitle: {
    color: "#111111",
    fontSize: 17,
    fontWeight: "700",
  },

  modalHeaderSpace: {
    width: 40,
  },

  modalContent: {
    padding: 18,
    paddingBottom: 35,
  },

  editInfoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#eaf0ff",
    borderRadius: 14,
    padding: 13,
    marginBottom: 18,
  },

  editInfoText: {
    flex: 1,
    color: "#4c5f91",
    fontSize: 11,
    lineHeight: 17,
    marginLeft: 8,
  },

  inputLabel: {
    color: "#555555",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 8,
  },

  textInput: {
    height: 51,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dddddd",
    backgroundColor: "#ffffff",
    color: "#111111",
    fontSize: 14,
    paddingHorizontal: 14,
  },

  builderTitle: {
    color: "#111111",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 25,
    marginBottom: 13,
  },

  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 15,
  },

  chip: {
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#dedede",
    backgroundColor: "#ffffff",
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginRight: 7,
    marginBottom: 7,
  },

  selectedChip: {
    borderColor: "#111111",
    backgroundColor: "#111111",
  },

  chipText: {
    color: "#555555",
    fontSize: 11,
    fontWeight: "600",
  },

  selectedChipText: {
    color: "#ffffff",
  },

  inputRow: {
    flexDirection: "row",
    gap: 10,
  },

  inputColumn: {
    flex: 1,
  },

  operatorContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 13,
  },

  operatorButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#dedede",
    backgroundColor: "#ffffff",
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginRight: 7,
    marginBottom: 7,
  },

  selectedOperatorButton: {
    borderColor: "#315efb",
    backgroundColor: "#eaf0ff",
  },

  operatorButtonText: {
    color: "#666666",
    fontSize: 10,
    fontWeight: "600",
  },

  selectedOperatorButtonText: {
    color: "#315efb",
  },

  conditionPreview: {
    backgroundColor: "#eaf0ff",
    borderRadius: 14,
    padding: 14,
  },

  previewLabel: {
    color: "#6476aa",
    fontSize: 10,
    marginBottom: 5,
  },

  previewValue: {
    color: "#244db9",
    fontSize: 13,
    fontWeight: "700",
  },

  addConditionButton: {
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

  addConditionButtonText: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 7,
  },

  draftHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  draftCount: {
    color: "#777777",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 25,
    marginBottom: 13,
  },

  noConditionCard: {
    backgroundColor: "#eceef2",
    borderRadius: 14,
    alignItems: "center",
    padding: 18,
  },

  noConditionCardText: {
    color: "#777777",
    fontSize: 12,
  },

  draftCondition: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    padding: 11,
    marginBottom: 8,
  },

  draftConditionIndex: {
    width: 31,
    height: 31,
    borderRadius: 10,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },

  draftConditionIndexText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },

  draftConditionContent: {
    flex: 1,
    marginLeft: 10,
  },

  draftConditionTitle: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "700",
  },

  draftConditionDescription: {
    color: "#777777",
    fontSize: 10,
    marginTop: 3,
  },

  conditionActions: {
    flexDirection: "row",
    alignItems: "center",
  },

  orderButton: {
    width: 29,
    height: 29,
    borderRadius: 9,
    backgroundColor: "#f0f1f4",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
  },

  disabledOrderButton: {
    opacity: 0.45,
  },

  removeConditionButton: {
    padding: 4,
    marginLeft: 2,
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

  disabledButton: {
    opacity: 0.55,
  },

  pressed: {
    opacity: 0.7,
  },
});
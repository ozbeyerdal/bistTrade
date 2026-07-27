import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from "firebase/firestore";

import { db } from "../firebaseConfig";

export type StrategyOperator =
  | "<"
  | "<="
  | ">"
  | ">="
  | "=="
  | "crossesAbove"
  | "crossesBelow";

export type IndicatorOperand = {
  type: "indicator";
  indicator: string;
  period: number;
};

export type ValueOperand = {
  type: "value";
  value: number;
};

export type StrategyOperand =
  | IndicatorOperand
  | ValueOperand;

export type StrategyCondition = {
  id: string;
  left: IndicatorOperand;
  operator: StrategyOperator;
  right: StrategyOperand;
};

export type Strategy = {
  id: string;
  name: string;
  conditions: StrategyCondition[];
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

export type CreateStrategyInput = {
  name: string;
  conditions: StrategyCondition[];
};

export type UpdateStrategyInput = {
  name?: string;
  conditions?: StrategyCondition[];
  isActive?: boolean;
};

type LegacyStrategyCondition = {
  id?: unknown;
  indicator?: unknown;
  period?: unknown;
  operator?: unknown;
  targetValue?: unknown;
  comparisonType?: unknown;
  rightIndicator?: unknown;
  rightPeriod?: unknown;
};

function getStrategiesCollection(userId: string) {
  return collection(
    db,
    "users",
    userId,
    "strategies"
  );
}

export function isStrategyOperator(
  value: unknown
): value is StrategyOperator {
  return (
    value === "<" ||
    value === "<=" ||
    value === ">" ||
    value === ">=" ||
    value === "==" ||
    value === "crossesAbove" ||
    value === "crossesBelow"
  );
}

export function isIndicatorOperand(
  value: unknown
): value is IndicatorOperand {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const operand = value as {
    type?: unknown;
    indicator?: unknown;
    period?: unknown;
  };

  return (
    operand.type === "indicator" &&
    typeof operand.indicator === "string" &&
    operand.indicator.trim().length > 0 &&
    typeof operand.period === "number" &&
    Number.isFinite(operand.period) &&
    operand.period > 0
  );
}

export function isValueOperand(
  value: unknown
): value is ValueOperand {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const operand = value as {
    type?: unknown;
    value?: unknown;
  };

  return (
    operand.type === "value" &&
    typeof operand.value === "number" &&
    Number.isFinite(operand.value)
  );
}

export function isStrategyOperand(
  value: unknown
): value is StrategyOperand {
  return (
    isIndicatorOperand(value) ||
    isValueOperand(value)
  );
}

export function isStrategyCondition(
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
    isStrategyOperand(condition.right)
  );
}

function createConditionId(): string {
  return `condition-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 9)}`;
}

function convertLegacyCondition(
  value: unknown
): StrategyCondition | null {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return null;
  }

  const legacy =
    value as LegacyStrategyCondition;

  if (
    typeof legacy.indicator !== "string" ||
    legacy.indicator.trim().length === 0 ||
    typeof legacy.period !== "number" ||
    !Number.isFinite(legacy.period) ||
    legacy.period <= 0 ||
    !isStrategyOperator(legacy.operator)
  ) {
    return null;
  }

  const id =
    typeof legacy.id === "string" &&
    legacy.id.trim().length > 0
      ? legacy.id
      : createConditionId();

  const left: IndicatorOperand = {
    type: "indicator",
    indicator: legacy.indicator.trim(),
    period: legacy.period,
  };

  const rightIndicator =
    typeof legacy.rightIndicator === "string"
      ? legacy.rightIndicator.trim()
      : "";

  const rightPeriod =
    typeof legacy.rightPeriod === "number" &&
    Number.isFinite(legacy.rightPeriod)
      ? legacy.rightPeriod
      : null;

  const usesIndicatorComparison =
    legacy.comparisonType === "indicator" &&
    rightIndicator.length > 0 &&
    rightPeriod !== null &&
    rightPeriod > 0;

  if (usesIndicatorComparison) {
    return {
      id,
      left,
      operator: legacy.operator,
      right: {
        type: "indicator",
        indicator: rightIndicator,
        period: rightPeriod,
      },
    };
  }

  if (
    typeof legacy.targetValue !== "number" ||
    !Number.isFinite(legacy.targetValue)
  ) {
    return null;
  }

  return {
    id,
    left,
    operator: legacy.operator,
    right: {
      type: "value",
      value: legacy.targetValue,
    },
  };
}

export function normalizeStrategyCondition(
  value: unknown
): StrategyCondition | null {
  if (isStrategyCondition(value)) {
    const normalizedRight: StrategyOperand =
      value.right.type === "indicator"
        ? {
            type: "indicator",
            indicator:
              value.right.indicator.trim(),
            period: value.right.period,
          }
        : {
            type: "value",
            value: value.right.value,
          };

    return {
      id: value.id,
      left: {
        type: "indicator",
        indicator:
          value.left.indicator.trim(),
        period: value.left.period,
      },
      operator: value.operator,
      right: normalizedRight,
    };
  }

  return convertLegacyCondition(value);
}

export function normalizeStrategyConditions(
  value: unknown
): StrategyCondition[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((condition) =>
      normalizeStrategyCondition(condition)
    )
    .filter(
      (
        condition
      ): condition is StrategyCondition =>
        condition !== null
    );
}

function validateCondition(
  condition: StrategyCondition
): void {
  if (!isStrategyCondition(condition)) {
    throw new Error(
      "Geçersiz strateji koşulu bulundu."
    );
  }

  if (
    condition.left.indicator.trim()
      .length === 0
  ) {
    throw new Error(
      "Sol indikatör boş bırakılamaz."
    );
  }

  if (
    !Number.isFinite(
      condition.left.period
    ) ||
    condition.left.period <= 0
  ) {
    throw new Error(
      "Sol indikatör periyodu sıfırdan büyük olmalıdır."
    );
  }

  if (
    condition.right.type ===
    "indicator"
  ) {
    if (
      condition.right.indicator.trim()
        .length === 0
    ) {
      throw new Error(
        "Sağ indikatör boş bırakılamaz."
      );
    }

    if (
      !Number.isFinite(
        condition.right.period
      ) ||
      condition.right.period <= 0
    ) {
      throw new Error(
        "Sağ indikatör periyodu sıfırdan büyük olmalıdır."
      );
    }
  }

  if (
    condition.right.type === "value" &&
    !Number.isFinite(
      condition.right.value
    )
  ) {
    throw new Error(
      "Karşılaştırma değeri geçersiz."
    );
  }
}

function prepareConditionsForFirestore(
  conditions: StrategyCondition[]
): StrategyCondition[] {
  return conditions.map(
    (condition) => {
      validateCondition(condition);

      const right: StrategyOperand =
        condition.right.type ===
        "indicator"
          ? {
              type: "indicator",
              indicator:
                condition.right.indicator.trim(),
              period:
                condition.right.period,
            }
          : {
              type: "value",
              value:
                condition.right.value,
            };

      return {
        id: condition.id,
        left: {
          type: "indicator",
          indicator:
            condition.left.indicator.trim(),
          period:
            condition.left.period,
        },
        operator:
          condition.operator,
        right,
      };
    }
  );
}

export async function createStrategy(
  userId: string,
  input: CreateStrategyInput
): Promise<string> {
  if (!userId) {
    throw new Error(
      "Kullanıcı kimliği bulunamadı."
    );
  }

  const trimmedName =
    input.name.trim();

  if (!trimmedName) {
    throw new Error(
      "Strateji adı boş bırakılamaz."
    );
  }

  if (
    input.conditions.length === 0
  ) {
    throw new Error(
      "Stratejiye en az bir koşul eklemelisin."
    );
  }

  const preparedConditions =
    prepareConditionsForFirestore(
      input.conditions
    );

  const strategyReference =
    await addDoc(
      getStrategiesCollection(
        userId
      ),
      {
        schemaVersion: 2,
        name: trimmedName,
        conditions:
          preparedConditions,
        isActive: true,
        createdAt:
          serverTimestamp(),
        updatedAt:
          serverTimestamp(),
      }
    );

  return strategyReference.id;
}

export function subscribeToStrategies(
  userId: string,
  onData: (
    strategies: Strategy[]
  ) => void,
  onError: (error: Error) => void
): () => void {
  if (!userId) {
    onData([]);
    return () => {};
  }

  const strategiesQuery = query(
    getStrategiesCollection(
      userId
    ),
    orderBy(
      "createdAt",
      "desc"
    )
  );

  return onSnapshot(
    strategiesQuery,
    (snapshot) => {
      const strategies =
        snapshot.docs.map(
          (
            strategyDocument
          ): Strategy => {
            const data =
              strategyDocument.data();

            return {
              id:
                strategyDocument.id,
              name:
                typeof data.name ===
                "string"
                  ? data.name
                  : "İsimsiz Strateji",
              conditions:
                normalizeStrategyConditions(
                  data.conditions
                ),
              isActive:
                typeof data.isActive ===
                "boolean"
                  ? data.isActive
                  : true,
              createdAt:
                data.createdAt instanceof
                Timestamp
                  ? data.createdAt
                  : null,
              updatedAt:
                data.updatedAt instanceof
                Timestamp
                  ? data.updatedAt
                  : null,
            };
          }
        );

      onData(strategies);
    },
    (error) => {
      onError(error);
    }
  );
}

export async function updateStrategy(
  userId: string,
  strategyId: string,
  input: UpdateStrategyInput
): Promise<void> {
  if (!userId || !strategyId) {
    throw new Error(
      "Strateji bilgisi eksik."
    );
  }

  const strategyReference = doc(
    db,
    "users",
    userId,
    "strategies",
    strategyId
  );

  const updateData: Record<
    string,
    unknown
  > = {
    updatedAt:
      serverTimestamp(),
  };

  if (
    input.name !== undefined
  ) {
    const trimmedName =
      input.name.trim();

    if (!trimmedName) {
      throw new Error(
        "Strateji adı boş bırakılamaz."
      );
    }

    updateData.name =
      trimmedName;
  }

  if (
    input.conditions !== undefined
  ) {
    if (
      input.conditions.length === 0
    ) {
      throw new Error(
        "Stratejiye en az bir koşul eklemelisin."
      );
    }

    updateData.conditions =
      prepareConditionsForFirestore(
        input.conditions
      );

    updateData.schemaVersion = 2;
  }

  if (
    input.isActive !== undefined
  ) {
    updateData.isActive =
      input.isActive;
  }

  await updateDoc(
    strategyReference,
    updateData
  );
}

export async function deleteStrategy(
  userId: string,
  strategyId: string
): Promise<void> {
  if (!userId || !strategyId) {
    throw new Error(
      "Strateji bilgisi eksik."
    );
  }

  const strategyReference = doc(
    db,
    "users",
    userId,
    "strategies",
    strategyId
  );

  await deleteDoc(
    strategyReference
  );
}
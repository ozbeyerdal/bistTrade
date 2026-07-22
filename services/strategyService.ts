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

export type StrategyCondition = {
  id: string;
  indicator: string;
  period: number;
  operator: StrategyOperator;
  targetValue: number;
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

function getStrategiesCollection(userId: string) {
  return collection(
    db,
    "users",
    userId,
    "strategies"
  );
}

export async function createStrategy(
  userId: string,
  input: CreateStrategyInput
): Promise<string> {
  if (!userId) {
    throw new Error("Kullanıcı kimliği bulunamadı.");
  }

  const trimmedName = input.name.trim();

  if (!trimmedName) {
    throw new Error("Strateji adı boş bırakılamaz.");
  }

  if (input.conditions.length === 0) {
    throw new Error(
      "Stratejiye en az bir koşul eklemelisin."
    );
  }

  const strategyReference = await addDoc(
    getStrategiesCollection(userId),
    {
      name: trimmedName,
      conditions: input.conditions,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }
  );

  return strategyReference.id;
}

export function subscribeToStrategies(
  userId: string,
  onData: (strategies: Strategy[]) => void,
  onError: (error: Error) => void
): () => void {
  if (!userId) {
    onData([]);
    return () => {};
  }

  const strategiesQuery = query(
    getStrategiesCollection(userId),
    orderBy("createdAt", "desc")
  );

  const unsubscribe = onSnapshot(
    strategiesQuery,
    (snapshot) => {
      const strategies: Strategy[] =
        snapshot.docs.map((strategyDocument) => {
          const data = strategyDocument.data();

          return {
            id: strategyDocument.id,
            name:
              typeof data.name === "string"
                ? data.name
                : "İsimsiz Strateji",
            conditions: Array.isArray(data.conditions)
              ? data.conditions
              : [],
            isActive:
              typeof data.isActive === "boolean"
                ? data.isActive
                : true,
            createdAt:
              data.createdAt instanceof Timestamp
                ? data.createdAt
                : null,
            updatedAt:
              data.updatedAt instanceof Timestamp
                ? data.updatedAt
                : null,
          };
        });

      onData(strategies);
    },
    (error) => {
      onError(error);
    }
  );

  return unsubscribe;
}

export async function updateStrategy(
  userId: string,
  strategyId: string,
  input: UpdateStrategyInput
): Promise<void> {
  if (!userId || !strategyId) {
    throw new Error("Strateji bilgisi eksik.");
  }

  const strategyReference = doc(
    db,
    "users",
    userId,
    "strategies",
    strategyId
  );

  await updateDoc(strategyReference, {
    ...input,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteStrategy(
  userId: string,
  strategyId: string
): Promise<void> {
  if (!userId || !strategyId) {
    throw new Error("Strateji bilgisi eksik.");
  }

  const strategyReference = doc(
    db,
    "users",
    userId,
    "strategies",
    strategyId
  );

  await deleteDoc(strategyReference);
}
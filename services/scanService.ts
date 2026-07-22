import {
  StrategyCondition,
} from "./strategyService";

export type ScanRisk =
  | "Düşük"
  | "Orta"
  | "Yüksek";

export type IndicatorMatch = {
  indicator: string;
  matched: boolean;
  currentValue: number;
  targetValue: number;
  description: string;
};

export type ScanResult = {
  symbol: string;
  company: string;
  score: number;
  backtestScore: number;
  winRate: number;
  signalCount: number;
  risk: ScanRisk;
  matchedIndicators: string[];
  indicatorMatches: IndicatorMatch[];
};

export type ScanRequest = {
  userId: string;
  strategyId: string;
  strategyName: string;
  conditions: StrategyCondition[];
};

export type ScanResponse = {
  strategyId: string;
  strategyName: string;
  scannedStockCount: number;
  matchedStockCount: number;
  backtestPeriod: string;
  results: ScanResult[];
};

const API_URL =
  process.env.EXPO_PUBLIC_API_URL;

function getErrorMessage(
  data: unknown
): string | null {
  if (
    typeof data === "object" &&
    data !== null &&
    "detail" in data
  ) {
    const detail = (
      data as {
        detail?: unknown;
      }
    ).detail;

    if (typeof detail === "string") {
      return detail;
    }
  }

  return null;
}

export async function scanStocks(
  request: ScanRequest
): Promise<ScanResponse> {
  if (!API_URL) {
    throw new Error(
      "Backend adresi bulunamadı. .env dosyasındaki EXPO_PUBLIC_API_URL değerini kontrol et."
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `${API_URL}/scan`,
      {
        method: "POST",
        headers: {
          "Content-Type":
            "application/json",
        },
        body: JSON.stringify(request),
      }
    );
  } catch {
    throw new Error(
      "Backend sunucusuna ulaşılamadı. FastAPI'nin açık olduğunu, telefon ve bilgisayarın aynı Wi-Fi ağına bağlı olduğunu kontrol et."
    );
  }

  let responseData: unknown;

  try {
    responseData = await response.json();
  } catch {
    throw new Error(
      "Backend geçerli bir JSON cevabı döndürmedi."
    );
  }

  if (!response.ok) {
    throw new Error(
      getErrorMessage(responseData) ??
        `Tarama isteği başarısız oldu. HTTP ${response.status}`
    );
  }

  return responseData as ScanResponse;
}
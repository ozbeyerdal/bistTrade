from datetime import (
    date,
    datetime,
    timezone,
)
from pathlib import Path
from typing import Any

import gzip
import json
import time

import pandas as pd
import yfinance as yf

from indicators.indicators import (
    IndicatorError,
    add_indicators,
    get_latest_indicators,
    round_optional,
)


# ==========================================================
# Hatalar
# ==========================================================

class MarketDataError(Exception):
    """
    Piyasa verisi indirilemediğinde veya
    işlenemediğinde oluşan hata.
    """


# ==========================================================
# Önbellek Ayarları
# ==========================================================

BASE_DIRECTORY = Path(
    __file__
).resolve().parent

CACHE_DIRECTORY = (
    BASE_DIRECTORY
    / "cache"
    / "market_data"
)

# Önbellekteki veri 6 saat boyunca güncel kabul edilir.
CACHE_DURATION_SECONDS = 6 * 60 * 60


# ==========================================================
# Sembol İşlemleri
# ==========================================================

def normalize_bist_symbol(
    symbol: str,
) -> str:
    """
    ASELS veya ASELS.IS biçimindeki sembolü
    Yahoo Finance biçimine dönüştürür.

    Örnek:
    ASELS -> ASELS.IS
    ASELS.IS -> ASELS.IS
    """

    cleaned_symbol = (
        symbol
        .strip()
        .upper()
    )

    if not cleaned_symbol:
        raise MarketDataError(
            "Hisse sembolü boş bırakılamaz."
        )

    if cleaned_symbol.endswith(".IS"):
        return cleaned_symbol

    return f"{cleaned_symbol}.IS"


def normalize_local_symbol(
    symbol: str,
) -> str:
    """
    Yahoo Finance sembolünü uygulamada kullanılan
    yerel biçime dönüştürür.

    Örnek:
    ASELS.IS -> ASELS
    """

    cleaned_symbol = (
        symbol
        .strip()
        .upper()
    )

    if cleaned_symbol.endswith(".IS"):
        return cleaned_symbol[:-3]

    return cleaned_symbol


# ==========================================================
# Önbellek Yardımcıları
# ==========================================================

def ensure_cache_directory() -> None:
    """
    Önbellek klasörü yoksa otomatik oluşturur.
    """

    CACHE_DIRECTORY.mkdir(
        parents=True,
        exist_ok=True,
    )


def create_cache_path(
    symbol: str,
    period: str,
    interval: str,
) -> Path:
    """
    Hisse sembolü, periyot ve interval bilgisine
    göre önbellek dosyasının yolunu oluşturur.

    Örnek:
    ASELS_5y_1d.json.gz
    """

    local_symbol = normalize_local_symbol(
        symbol
    )

    safe_period = (
        period
        .replace("/", "_")
        .replace("\\", "_")
    )

    safe_interval = (
        interval
        .replace("/", "_")
        .replace("\\", "_")
    )

    filename = (
        f"{local_symbol}_"
        f"{safe_period}_"
        f"{safe_interval}.json.gz"
    )

    return (
        CACHE_DIRECTORY
        / filename
    )


def get_cache_age_seconds(
    cache_path: Path,
) -> float | None:
    """
    Önbellek dosyasının yaşını saniye olarak döndürür.
    """

    if not cache_path.exists():
        return None

    try:
        modified_time = (
            cache_path
            .stat()
            .st_mtime
        )

    except OSError:
        return None

    return max(
        0.0,
        time.time() - modified_time,
    )


def is_cache_valid(
    cache_path: Path,
) -> bool:
    """
    Önbellek dosyasının var ve güncel olup
    olmadığını kontrol eder.
    """

    cache_age = get_cache_age_seconds(
        cache_path
    )

    if cache_age is None:
        return False

    return (
        cache_age
        <= CACHE_DURATION_SECONDS
    )


def read_cache_file(
    cache_path: Path,
    require_fresh: bool = True,
) -> dict[str, Any] | None:
    """
    Sıkıştırılmış JSON önbellek dosyasını okur.

    require_fresh=True olduğunda yalnızca süresi
    dolmamış veriler döndürülür.

    require_fresh=False olduğunda eski önbellek de
    okunabilir. Bu özellik Yahoo Finance bağlantısı
    başarısız olduğunda yedek olarak kullanılır.
    """

    if not cache_path.exists():
        return None

    if (
        require_fresh
        and not is_cache_valid(cache_path)
    ):
        return None

    try:
        with gzip.open(
            cache_path,
            mode="rt",
            encoding="utf-8",
        ) as file:
            cached_data = json.load(file)

    except (
        OSError,
        EOFError,
        json.JSONDecodeError,
    ):
        return None

    if not isinstance(
        cached_data,
        dict,
    ):
        return None

    if not isinstance(
        cached_data.get("candles"),
        list,
    ):
        return None

    return cached_data


def read_market_data_cache(
    cache_path: Path,
) -> dict[str, Any] | None:
    """
    Yalnızca güncel önbellek verisini okur.
    """

    cached_data = read_cache_file(
        cache_path=cache_path,
        require_fresh=True,
    )

    if cached_data is None:
        return None

    result = dict(cached_data)

    result["fromCache"] = True
    result["staleCache"] = False

    cache_age = get_cache_age_seconds(
        cache_path
    )

    result["cacheAgeSeconds"] = (
        round(cache_age, 2)
        if cache_age is not None
        else None
    )

    return result


def read_stale_market_data_cache(
    cache_path: Path,
) -> dict[str, Any] | None:
    """
    Yahoo Finance bağlantısı başarısız olduğunda
    kullanılmak üzere süresi geçmiş önbelleği okur.
    """

    cached_data = read_cache_file(
        cache_path=cache_path,
        require_fresh=False,
    )

    if cached_data is None:
        return None

    result = dict(cached_data)

    result["fromCache"] = True
    result["staleCache"] = True

    cache_age = get_cache_age_seconds(
        cache_path
    )

    result["cacheAgeSeconds"] = (
        round(cache_age, 2)
        if cache_age is not None
        else None
    )

    return result


def write_market_data_cache(
    cache_path: Path,
    data: dict[str, Any],
) -> None:
    """
    Piyasa verisini sıkıştırılmış JSON dosyasına
    güvenli ve atomik biçimde kaydeder.

    Önce geçici dosya oluşturulur. Yazma başarılı
    olursa gerçek önbellek dosyasının yerine geçirilir.
    """

    ensure_cache_directory()

    temporary_path = Path(
        f"{cache_path}.tmp"
    )

    cache_data = dict(data)

    cache_data["fromCache"] = False
    cache_data["staleCache"] = False
    cache_data["cacheAgeSeconds"] = 0

    try:
        with gzip.open(
            temporary_path,
            mode="wt",
            encoding="utf-8",
        ) as file:
            json.dump(
                cache_data,
                file,
                ensure_ascii=False,
                separators=(",", ":"),
                allow_nan=False,
            )

        temporary_path.replace(
            cache_path
        )

    except (
        OSError,
        TypeError,
        ValueError,
    ) as error:
        print(
            "[UYARI] Önbellek yazılamadı: "
            f"{type(error).__name__}: "
            f"{error}"
        )

        try:
            if temporary_path.exists():
                temporary_path.unlink()

        except OSError:
            pass


def clear_market_data_cache() -> int:
    """
    Tüm piyasa verisi önbellek dosyalarını siler.

    Silinen dosya sayısını döndürür.
    """

    ensure_cache_directory()

    deleted_file_count = 0

    for cache_file in CACHE_DIRECTORY.glob(
        "*.json.gz"
    ):
        try:
            cache_file.unlink()
            deleted_file_count += 1

        except OSError as error:
            print(
                "[UYARI] Önbellek dosyası silinemedi: "
                f"{cache_file.name} "
                f"| {error}"
            )

    for temporary_file in CACHE_DIRECTORY.glob(
        "*.tmp"
    ):
        try:
            temporary_file.unlink()

        except OSError:
            pass

    return deleted_file_count


def delete_stock_cache(
    symbol: str,
) -> int:
    """
    Belirtilen hisseye ait tüm önbellek
    dosyalarını siler.

    Silinen dosya sayısını döndürür.
    """

    ensure_cache_directory()

    local_symbol = normalize_local_symbol(
        symbol
    )

    deleted_file_count = 0

    for cache_file in CACHE_DIRECTORY.glob(
        f"{local_symbol}_*.json.gz"
    ):
        try:
            cache_file.unlink()
            deleted_file_count += 1

        except OSError:
            continue

    return deleted_file_count


# ==========================================================
# Sayı ve Tarih İşlemleri
# ==========================================================

def clean_number(
    value: Any,
) -> float | None:
    """
    Pandas veya NumPy sayısal değerlerini
    JSON uyumlu float değerine dönüştürür.
    """

    if value is None:
        return None

    try:
        numeric_value = float(value)

    except (
        TypeError,
        ValueError,
    ):
        return None

    if not pd.notna(
        numeric_value
    ):
        return None

    if numeric_value == float("inf"):
        return None

    if numeric_value == float("-inf"):
        return None

    return round(
        numeric_value,
        4,
    )


def format_date(
    value: Any,
) -> str:
    """
    Tarihi YYYY-MM-DD biçimine dönüştürür.
    """

    if isinstance(
        value,
        (
            pd.Timestamp,
            datetime,
            date,
        ),
    ):
        return value.strftime(
            "%Y-%m-%d"
        )

    return str(value)


# ==========================================================
# DataFrame İşlemleri
# ==========================================================

def prepare_yfinance_columns(
    data: pd.DataFrame,
) -> pd.DataFrame:
    """
    yfinance tarafından döndürülen MultiIndex
    sütun yapısını normal sütunlara dönüştürür.
    """

    result = data.copy()

    if isinstance(
        result.columns,
        pd.MultiIndex,
    ):
        result.columns = (
            result.columns
            .get_level_values(0)
        )

    duplicated_columns = (
        result.columns.duplicated()
    )

    if duplicated_columns.any():
        result = result.loc[
            :,
            ~duplicated_columns,
        ]

    return result


def validate_market_data(
    data: pd.DataFrame,
    yahoo_symbol: str,
) -> pd.DataFrame:
    """
    Fiyat verisindeki zorunlu sütunları,
    kullanılabilir mumları ve kapanış fiyatlarını
    kontrol eder.
    """

    required_columns = {
        "Open",
        "High",
        "Low",
        "Close",
        "Volume",
    }

    available_columns = set(
        data.columns
    )

    missing_columns = (
        required_columns
        .difference(
            available_columns
        )
    )

    if missing_columns:
        missing_text = ", ".join(
            sorted(missing_columns)
        )

        raise MarketDataError(
            f"{yahoo_symbol} için eksik piyasa "
            f"verisi sütunları: {missing_text}"
        )

    cleaned_data = data.copy()

    numeric_columns = [
        "Open",
        "High",
        "Low",
        "Close",
        "Volume",
    ]

    if "Adj Close" in cleaned_data.columns:
        numeric_columns.append(
            "Adj Close"
        )

    for column in numeric_columns:
        cleaned_data[column] = pd.to_numeric(
            cleaned_data[column],
            errors="coerce",
        )

    cleaned_data = (
        cleaned_data
        .replace(
            [
                float("inf"),
                float("-inf"),
            ],
            pd.NA,
        )
        .dropna(
            subset=[
                "Open",
                "High",
                "Low",
                "Close",
            ]
        )
        .sort_index()
        .copy()
    )

    cleaned_data = cleaned_data[
        cleaned_data["Close"] > 0
    ]

    if cleaned_data.empty:
        raise MarketDataError(
            f"{yahoo_symbol} için kullanılabilir "
            "mum verisi bulunamadı."
        )

    return cleaned_data


# ==========================================================
# Mum Oluşturma
# ==========================================================

def create_candles(
    data: pd.DataFrame,
) -> list[dict[str, Any]]:
    """
    DataFrame satırlarını API'de kullanılacak
    mum nesnelerine dönüştürür.
    """

    candles: list[dict[str, Any]] = []

    for index, row in data.iterrows():
        open_price = clean_number(
            row.get("Open")
        )

        high_price = clean_number(
            row.get("High")
        )

        low_price = clean_number(
            row.get("Low")
        )

        close_price = clean_number(
            row.get("Close")
        )

        if (
            open_price is None
            or high_price is None
            or low_price is None
            or close_price is None
        ):
            continue

        volume = 0

        volume_value = clean_number(
            row.get("Volume")
        )

        if volume_value is not None:
            volume = max(
                0,
                int(volume_value),
            )

        adjusted_close = close_price

        if "Adj Close" in data.columns:
            possible_adjusted_close = clean_number(
                row.get("Adj Close")
            )

            if possible_adjusted_close is not None:
                adjusted_close = (
                    possible_adjusted_close
                )

        candle = {
            "date": format_date(index),
            "open": open_price,
            "high": high_price,
            "low": low_price,
            "close": close_price,
            "adjClose": adjusted_close,
            "volume": volume,
            "indicators": {
                "rsi14": round_optional(
                    row.get("RSI_14")
                ),
                "sma20": round_optional(
                    row.get("SMA_20")
                ),
                "sma50": round_optional(
                    row.get("SMA_50")
                ),
                "ema12": round_optional(
                    row.get("EMA_12")
                ),
                "ema26": round_optional(
                    row.get("EMA_26")
                ),
                "macd": round_optional(
                    row.get("MACD")
                ),
                "macdSignal": round_optional(
                    row.get("MACD_SIGNAL")
                ),
                "macdHistogram": round_optional(
                    row.get("MACD_HISTOGRAM")
                ),
                "bollingerUpper20": round_optional(
                    row.get(
                        "BOLLINGER_UPPER_20"
                    )
                ),
                "bollingerMiddle20": round_optional(
                    row.get(
                        "BOLLINGER_MIDDLE_20"
                    )
                ),
                "bollingerLower20": round_optional(
                    row.get(
                        "BOLLINGER_LOWER_20"
                    )
                ),
            },
        }

        candles.append(
            candle
        )

    return candles


# ==========================================================
# Yahoo Finance İndirme
# ==========================================================

def download_yfinance_data(
    yahoo_symbol: str,
    period: str,
    interval: str,
) -> pd.DataFrame:
    """
    Yahoo Finance üzerinden fiyat verisini indirir.
    """

    try:
        data = yf.download(
            tickers=yahoo_symbol,
            period=period,
            interval=interval,
            auto_adjust=False,
            progress=False,
            threads=False,
        )

    except Exception as error:
        raise MarketDataError(
            f"{yahoo_symbol} verisi indirilirken "
            f"bağlantı hatası oluştu: "
            f"{type(error).__name__}: {error}"
        ) from error

    if not isinstance(
        data,
        pd.DataFrame,
    ):
        raise MarketDataError(
            f"{yahoo_symbol} için geçersiz veri "
            "türü döndürüldü."
        )

    if data.empty:
        raise MarketDataError(
            f"{yahoo_symbol} için fiyat "
            "verisi bulunamadı."
        )

    return data


# ==========================================================
# Ana Piyasa Verisi Fonksiyonu
# ==========================================================

def download_stock_history(
    symbol: str,
    period: str = "1y",
    interval: str = "1d",
    use_cache: bool = True,
    allow_stale_cache: bool = True,
) -> dict[str, Any]:
    """
    Belirtilen BIST hissesi için OHLCV verisini
    indirir ve teknik indikatörleri hesaplar.

    use_cache=True:
        Geçerli önbellek varsa Yahoo Finance'e
        yeniden istek gönderilmez.

    allow_stale_cache=True:
        Yahoo Finance isteği başarısız olursa
        süresi geçmiş önbellek kullanılabilir.
    """

    yahoo_symbol = normalize_bist_symbol(
        symbol
    )

    normalized_symbol = normalize_local_symbol(
        symbol
    )

    cache_path = create_cache_path(
        symbol=normalized_symbol,
        period=period,
        interval=interval,
    )

    if use_cache:
        cached_result = read_market_data_cache(
            cache_path
        )

        if cached_result is not None:
            return cached_result

    try:
        raw_data = download_yfinance_data(
            yahoo_symbol=yahoo_symbol,
            period=period,
            interval=interval,
        )

    except MarketDataError as download_error:
        if (
            use_cache
            and allow_stale_cache
        ):
            stale_result = (
                read_stale_market_data_cache(
                    cache_path
                )
            )

            if stale_result is not None:
                print(
                    f"[UYARI] {normalized_symbol} "
                    "için Yahoo Finance bağlantısı "
                    "başarısız oldu. Eski önbellek "
                    "kullanılıyor."
                )

                return stale_result

        raise download_error

    try:
        prepared_data = (
            prepare_yfinance_columns(
                raw_data
            )
        )

        validated_data = (
            validate_market_data(
                data=prepared_data,
                yahoo_symbol=yahoo_symbol,
            )
        )

        indicator_data = add_indicators(
            validated_data
        )

        latest_indicators = (
            get_latest_indicators(
                indicator_data
            )
        )

    except IndicatorError as error:
        raise MarketDataError(
            f"{yahoo_symbol} teknik "
            f"indikatörleri hesaplanamadı: "
            f"{error}"
        ) from error

    except MarketDataError:
        raise

    except Exception as error:
        raise MarketDataError(
            f"{yahoo_symbol} piyasa verisi "
            f"işlenirken hata oluştu: "
            f"{type(error).__name__}: {error}"
        ) from error

    candles = create_candles(
        indicator_data
    )

    if not candles:
        raise MarketDataError(
            f"{yahoo_symbol} için mum verisi "
            "oluşturulamadı."
        )

    first_candle = candles[0]
    latest_candle = candles[-1]

    first_close = first_candle.get(
        "close"
    )

    latest_close = latest_candle.get(
        "close"
    )

    price_change: float | None = None
    price_change_percent: float | None = None

    if (
        isinstance(first_close, (int, float))
        and isinstance(latest_close, (int, float))
    ):
        price_change = round(
            float(latest_close)
            - float(first_close),
            4,
        )

        if first_close != 0:
            price_change_percent = round(
                (
                    (
                        float(latest_close)
                        - float(first_close)
                    )
                    / float(first_close)
                )
                * 100,
                4,
            )

    response_data: dict[str, Any] = {
        "symbol": normalized_symbol,
        "yahooSymbol": yahoo_symbol,
        "period": period,
        "interval": interval,
        "candleCount": len(candles),
        "firstDate": first_candle["date"],
        "lastDate": latest_candle["date"],
        "firstClose": first_close,
        "latestClose": latest_close,
        "priceChange": price_change,
        "priceChangePercent": (
            price_change_percent
        ),
        "latestIndicators": (
            latest_indicators
        ),
        "latestCandle": latest_candle,
        "candles": candles,
        "fromCache": False,
        "staleCache": False,
        "cacheAgeSeconds": 0,
        "cachedAt": datetime.now(
            timezone.utc
        ).isoformat(),
    }

    if use_cache:
        write_market_data_cache(
            cache_path=cache_path,
            data=response_data,
        )

    return response_data
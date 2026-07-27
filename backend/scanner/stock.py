import csv
from pathlib import Path
from typing import TypedDict


class StockDefinition(TypedDict):
    symbol: str
    company: str


BASE_DIRECTORY = Path(__file__).resolve().parent.parent

BIST_500_FILE = (
    BASE_DIRECTORY
    / "data"
    / "bist500.csv"
)


class StockUniverseError(Exception):
    """
    Hisse evreni yüklenemediğinde oluşan hata.
    """


def normalize_symbol(
    symbol: str,
) -> str:
    """
    Hisse sembolünü uygulamada kullanılacak
    standart biçime dönüştürür.
    """

    normalized = (
        symbol
        .strip()
        .upper()
        .replace(".IS", "")
    )

    if not normalized:
        raise StockUniverseError(
            "Boş hisse sembolü bulundu."
        )

    return normalized


def load_bist_500_stocks() -> list[StockDefinition]:
    """
    data/bist500.csv dosyasındaki hisseleri yükler.

    Beklenen CSV sütunları:

    symbol,company
    ASELS,Aselsan Elektronik
    """

    if not BIST_500_FILE.exists():
        raise StockUniverseError(
            "BIST 500 dosyası bulunamadı: "
            f"{BIST_500_FILE}"
        )

    stocks: list[StockDefinition] = []
    seen_symbols: set[str] = set()

    try:
        with BIST_500_FILE.open(
            mode="r",
            encoding="utf-8-sig",
            newline="",
        ) as file:
            reader = csv.DictReader(file)

            if reader.fieldnames is None:
                raise StockUniverseError(
                    "BIST 500 CSV dosyası boş."
                )

            required_columns = {
                "symbol",
                "company",
            }

            available_columns = {
                column.strip()
                for column in reader.fieldnames
                if column
            }

            missing_columns = (
                required_columns
                - available_columns
            )

            if missing_columns:
                missing_text = ", ".join(
                    sorted(missing_columns)
                )

                raise StockUniverseError(
                    "BIST 500 CSV dosyasında "
                    f"eksik sütunlar var: {missing_text}"
                )

            for row_number, row in enumerate(
                reader,
                start=2,
            ):
                raw_symbol = row.get(
                    "symbol",
                    "",
                )

                raw_company = row.get(
                    "company",
                    "",
                )

                try:
                    symbol = normalize_symbol(
                        raw_symbol
                    )
                except StockUniverseError as error:
                    print(
                        f"[UYARI] CSV satır "
                        f"{row_number} atlandı: "
                        f"{error}"
                    )
                    continue

                company = (
                    raw_company.strip()
                    or symbol
                )

                if symbol in seen_symbols:
                    print(
                        f"[UYARI] Tekrarlanan sembol "
                        f"atlandı: {symbol}"
                    )
                    continue

                seen_symbols.add(symbol)

                stocks.append(
                    {
                        "symbol": symbol,
                        "company": company,
                    }
                )

    except UnicodeDecodeError as error:
        raise StockUniverseError(
            "BIST 500 CSV dosyası UTF-8 "
            "olarak okunamadı."
        ) from error

    except OSError as error:
        raise StockUniverseError(
            "BIST 500 CSV dosyası okunamadı."
        ) from error

    if not stocks:
        raise StockUniverseError(
            "BIST 500 CSV dosyasında "
            "geçerli hisse bulunamadı."
        )

    return stocks


def get_bist_500_stocks() -> list[StockDefinition]:
    """
    Yüklenen BIST hisselerinin bağımsız
    bir kopyasını döndürür.
    """

    stocks = load_bist_500_stocks()

    return [
        {
            "symbol": stock["symbol"],
            "company": stock["company"],
        }
        for stock in stocks
    ]
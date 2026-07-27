import csv
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

import borsapy as bp

BASE_DIRECTORY = Path(__file__).resolve().parent

DATA_DIRECTORY = (
    BASE_DIRECTORY
    / "data"
)

OUTPUT_FILE = (
    DATA_DIRECTORY
    / "bist500.csv"
)

BACKUP_DIRECTORY = (
    DATA_DIRECTORY
    / "backups"
)

INDEX_SYMBOL = "XU500"


class Bist500UpdateError(Exception):
    """
    BIST 500 listesi oluşturulamadığında
    meydana gelen hata.
    """


def normalize_symbol(
    value: Any,
) -> str:
    """
    Hisse sembolünü uygulamada kullanılacak
    standart biçime dönüştürür.

    Örnek:
    ASELS.IS -> ASELS
    bist:asels -> ASELS
    """

    if not isinstance(value, str):
        return ""

    symbol = (
        value
        .strip()
        .upper()
    )

    if symbol.startswith("BIST:"):
        symbol = symbol[5:]

    if symbol.endswith(".IS"):
        symbol = symbol[:-3]

    return symbol.strip()


def normalize_company_name(
    value: Any,
    fallback_symbol: str,
) -> str:
    """
    Şirket adını temizler. Şirket adı bulunamazsa
    sembolü şirket adı olarak kullanır.
    """

    if not isinstance(value, str):
        return fallback_symbol

    company = " ".join(
        value
        .strip()
        .split()
    )

    return company or fallback_symbol


def get_component_symbol(
    component: dict[str, Any],
) -> str:
    """
    borsapy bileşen nesnesindeki olası sembol
    alanlarından hisse kodunu bulur.
    """

    possible_fields = [
        "symbol",
        "ticker",
        "code",
        "stock",
    ]

    for field in possible_fields:
        symbol = normalize_symbol(
            component.get(field)
        )

        if symbol:
            return symbol

    return ""


def get_component_company(
    component: dict[str, Any],
    symbol: str,
) -> str:
    """
    borsapy bileşen nesnesindeki olası şirket adı
    alanlarından şirket adını bulur.
    """

    possible_fields = [
        "name",
        "company",
        "description",
        "companyName",
        "shortName",
    ]

    for field in possible_fields:
        value = component.get(field)

        if (
            isinstance(value, str)
            and value.strip()
        ):
            return normalize_company_name(
                value=value,
                fallback_symbol=symbol,
            )

    return symbol


def fetch_bist500_components() -> list[dict[str, str]]:
    """
    Güncel XU500 bileşenlerini borsapy üzerinden
    indirir ve uygulamanın CSV biçimine dönüştürür.
    """

    print(
        f"{INDEX_SYMBOL} endeks bileşenleri "
        "indiriliyor..."
    )

    try:
        index = bp.Index(
            INDEX_SYMBOL
        )

        raw_components = (
            index.components
        )

    except Exception as error:
        raise Bist500UpdateError(
            "BIST 500 bileşenleri alınamadı. "
            "İnternet bağlantısını ve borsapy "
            "kurulumunu kontrol et."
        ) from error

    if not isinstance(
        raw_components,
        list,
    ):
        raise Bist500UpdateError(
            "BIST 500 bileşenleri beklenen "
            "liste biçiminde dönmedi."
        )

    if not raw_components:
        raise Bist500UpdateError(
            "BIST 500 bileşen listesi boş döndü."
        )

    stocks: list[dict[str, str]] = []
    seen_symbols: set[str] = set()

    for component in raw_components:
        if not isinstance(
            component,
            dict,
        ):
            continue

        symbol = get_component_symbol(
            component
        )

        if not symbol:
            continue

        if symbol in seen_symbols:
            continue

        company = get_component_company(
            component=component,
            symbol=symbol,
        )

        seen_symbols.add(symbol)

        stocks.append(
            {
                "symbol": symbol,
                "company": company,
            }
        )

    stocks.sort(
        key=lambda stock: stock["symbol"]
    )

    if not stocks:
        raise Bist500UpdateError(
            "BIST 500 bileşenlerinden geçerli "
            "hisse sembolü oluşturulamadı."
        )

    return stocks


def validate_stocks(
    stocks: list[dict[str, str]],
) -> None:
    """
    Oluşturulan listenin temel kontrollerini yapar.
    """

    if len(stocks) < 450:
        raise Bist500UpdateError(
            f"Yalnızca {len(stocks)} hisse bulundu. "
            "Bu sayı BIST 500 için beklenenden düşük. "
            "Mevcut CSV dosyası değiştirilmedi."
        )

    if len(stocks) > 550:
        raise Bist500UpdateError(
            f"{len(stocks)} hisse bulundu. "
            "Bu sayı beklenenden yüksek. "
            "Mevcut CSV dosyası değiştirilmedi."
        )

    symbols = [
        stock["symbol"]
        for stock in stocks
    ]

    if len(symbols) != len(set(symbols)):
        raise Bist500UpdateError(
            "Hisse listesinde tekrarlanan "
            "semboller bulundu."
        )

    invalid_stocks = [
        stock
        for stock in stocks
        if (
            not stock["symbol"]
            or not stock["company"]
        )
    ]

    if invalid_stocks:
        raise Bist500UpdateError(
            "Hisse listesinde sembolü veya şirket "
            "adı eksik kayıtlar bulundu."
        )


def create_backup() -> Path | None:
    """
    Var olan bist500.csv dosyasını tarih ve saat
    bilgisiyle yedekler.
    """

    if not OUTPUT_FILE.exists():
        return None

    BACKUP_DIRECTORY.mkdir(
        parents=True,
        exist_ok=True,
    )

    timestamp = datetime.now().strftime(
        "%Y%m%d_%H%M%S"
    )

    backup_file = (
        BACKUP_DIRECTORY
        / f"bist500_{timestamp}.csv"
    )

    try:
        backup_file.write_bytes(
            OUTPUT_FILE.read_bytes()
        )

    except OSError as error:
        raise Bist500UpdateError(
            "Mevcut BIST 500 dosyasının "
            "yedeği oluşturulamadı."
        ) from error

    return backup_file


def write_csv(
    stocks: list[dict[str, str]],
) -> None:
    """
    Hisse listesini geçici dosyaya yazıp
    güvenli biçimde bist500.csv olarak kaydeder.
    """

    DATA_DIRECTORY.mkdir(
        parents=True,
        exist_ok=True,
    )

    temporary_file = (
        DATA_DIRECTORY
        / "bist500.tmp.csv"
    )

    try:
        with temporary_file.open(
            mode="w",
            encoding="utf-8-sig",
            newline="",
        ) as file:
            writer = csv.DictWriter(
                file,
                fieldnames=[
                    "symbol",
                    "company",
                ],
            )

            writer.writeheader()
            writer.writerows(stocks)

        temporary_file.replace(
            OUTPUT_FILE
        )

    except OSError as error:
        try:
            if temporary_file.exists():
                temporary_file.unlink()
        except OSError:
            pass

        raise Bist500UpdateError(
            "BIST 500 CSV dosyası yazılamadı."
        ) from error


def print_preview(
    stocks: list[dict[str, str]],
) -> None:
    """
    Oluşturulan listenin ilk ve son kayıtlarını
    terminalde gösterir.
    """

    preview_count = min(
        5,
        len(stocks),
    )

    print("")
    print("İlk hisseler:")

    for stock in stocks[:preview_count]:
        print(
            f"  {stock['symbol']}: "
            f"{stock['company']}"
        )

    print("")
    print("Son hisseler:")

    for stock in stocks[-preview_count:]:
        print(
            f"  {stock['symbol']}: "
            f"{stock['company']}"
        )


def main() -> int:
    """
    Güncel BIST 500 listesini indirir,
    kontrol eder ve CSV dosyasını oluşturur.
    """

    print("=" * 65)
    print("BIST 500 CSV Güncelleme Aracı")
    print("=" * 65)

    try:
        stocks = fetch_bist500_components()

        print(
            f"İndirilen geçerli hisse sayısı: "
            f"{len(stocks)}"
        )

        validate_stocks(
            stocks
        )

        backup_file = create_backup()

        write_csv(
            stocks
        )

        print_preview(
            stocks
        )

        print("")
        print("=" * 65)
        print("BIST 500 dosyası başarıyla oluşturuldu.")
        print(f"Dosya: {OUTPUT_FILE}")
        print(f"Hisse sayısı: {len(stocks)}")

        if backup_file is not None:
            print(
                f"Önceki dosya yedeklendi: "
                f"{backup_file}"
            )

        print("=" * 65)

        return 0

    except Bist500UpdateError as error:
        print("")
        print("=" * 65)
        print("BIST 500 güncelleme hatası:")
        print(str(error))
        print("=" * 65)

        return 1

    except Exception as error:
        print("")
        print("=" * 65)
        print(
            "Beklenmeyen hata: "
            f"{type(error).__name__}: {error}"
        )
        print("=" * 65)

        return 1


if __name__ == "__main__":
    sys.exit(
        main()
    )
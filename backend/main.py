from typing import Any

from fastapi import (
    FastAPI,
    HTTPException,
)
from fastapi.concurrency import (
    run_in_threadpool,
)
from fastapi.middleware.cors import (
    CORSMiddleware,
)

from market_data import (
    MarketDataError,
    clear_market_data_cache,
    download_stock_history,
)
from models import (
    ScanRequest,
    ScanResponse,
)
from scanner.scanner import (
    run_real_scan,
)
from scanner.stock import (
    StockUniverseError,
    get_bist_500_stocks,
)


app = FastAPI(
    title="bistTrade API",
    description=(
        "BIST hisseleri için teknik analiz, "
        "strateji tarama ve backtest servisi."
    ),
    version="1.4.0",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root() -> dict[str, str]:
    return {
        "message": (
            "bistTrade backend çalışıyor."
        )
    }


@app.get("/health")
async def health_check() -> dict[str, Any]:
    try:
        stock_count = len(
            get_bist_500_stocks()
        )

        stock_universe_status = "ok"

    except StockUniverseError as error:
        stock_count = 0
        stock_universe_status = str(error)

    return {
        "status": "ok",
        "service": "bistTrade API",
        "version": "1.4.0",
        "stockCount": stock_count,
        "stockUniverseStatus": (
            stock_universe_status
        ),
    }


@app.get("/stocks")
async def get_stocks() -> dict[str, Any]:
    try:
        stocks = get_bist_500_stocks()

        return {
            "count": len(stocks),
            "stocks": stocks,
        }

    except StockUniverseError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        ) from error


@app.delete("/cache/market-data")
async def delete_market_data_cache() -> dict[str, Any]:
    deleted_count = await run_in_threadpool(
        clear_market_data_cache
    )

    return {
        "message": (
            "Piyasa verisi önbelleği temizlendi."
        ),
        "deletedFileCount": deleted_count,
    }


@app.get("/market-data/{symbol}")
async def get_market_data(
    symbol: str,
    period: str = "1y",
    interval: str = "1d",
    refresh: bool = False,
) -> dict[str, Any]:
    allowed_periods = {
        "1mo",
        "3mo",
        "6mo",
        "1y",
        "2y",
        "5y",
    }

    allowed_intervals = {
        "1d",
        "1wk",
        "1mo",
    }

    if period not in allowed_periods:
        raise HTTPException(
            status_code=400,
            detail="Geçersiz periyot.",
        )

    if interval not in allowed_intervals:
        raise HTTPException(
            status_code=400,
            detail="Geçersiz zaman aralığı.",
        )

    try:
        return await run_in_threadpool(
            download_stock_history,
            symbol,
            period,
            interval,
            not refresh,
        )

    except MarketDataError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error


@app.post(
    "/scan",
    response_model=ScanResponse,
)
async def scan_stocks(
    request: ScanRequest,
) -> ScanResponse:
    try:
        return await run_in_threadpool(
            run_real_scan,
            request,
        )

    except StockUniverseError as error:
        raise HTTPException(
            status_code=500,
            detail=str(error),
        ) from error

    except Exception as error:
        print(
            "Tarama hatası:",
            type(error).__name__,
            error,
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Tarama işlemi sırasında "
                "beklenmeyen bir hata oluştu."
            ),
        ) from error
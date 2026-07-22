from typing import Any

from fastapi import (
    FastAPI,
    HTTPException,
)
from fastapi.middleware.cors import (
    CORSMiddleware,
)

from market_data import (
    MarketDataError,
    download_stock_history,
)
from models import (
    ScanRequest,
    ScanResponse,
)
from scanner.scanner import run_real_scan


app = FastAPI(
    title="bistTrade API",
    description=(
        "BIST hisseleri için teknik analiz, "
        "strateji tarama ve backtest servisi."
    ),
    version="1.2.0",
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
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "bistTrade API",
        "version": "1.2.0",
    }


@app.get("/market-data/{symbol}")
async def get_market_data(
    symbol: str,
    period: str = "1y",
    interval: str = "1d",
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
            detail=(
                "Geçersiz periyot. "
                "Kullanılabilir değerler: "
                "1mo, 3mo, 6mo, 1y, 2y, 5y"
            ),
        )

    if interval not in allowed_intervals:
        raise HTTPException(
            status_code=400,
            detail=(
                "Geçersiz zaman aralığı. "
                "Kullanılabilir değerler: "
                "1d, 1wk, 1mo"
            ),
        )

    try:
        return download_stock_history(
            symbol=symbol,
            period=period,
            interval=interval,
        )

    except MarketDataError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error),
        ) from error

    except Exception as error:
        print(
            "Piyasa verisi hatası:",
            error,
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Piyasa verisi alınırken "
                "beklenmeyen bir hata oluştu."
            ),
        ) from error


@app.post(
    "/scan",
    response_model=ScanResponse,
)
async def scan_stocks(
    request: ScanRequest,
) -> ScanResponse:
    if not request.conditions:
        raise HTTPException(
            status_code=400,
            detail=(
                "Tarama için en az bir "
                "strateji koşulu gereklidir."
            ),
        )

    try:
        return run_real_scan(request)

    except Exception as error:
        print(
            "Tarama hatası:",
            error,
        )

        raise HTTPException(
            status_code=500,
            detail=(
                "Tarama işlemi sırasında "
                "beklenmeyen bir hata oluştu."
            ),
        ) from error
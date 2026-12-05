# bistTrade

A mobile app for technical analysis of Borsa Istanbul (BIST) stocks. Users build their own trading strategies from technical indicators, scan the BIST 500 for stocks that match, and see how each strategy would have performed in the past.

## Features

- **User accounts:** registration, login, email verification and password reset with Firebase Authentication; user data stored in Firestore
- **Strategy builder:** define rule-based strategies by combining indicators and comparison operators
- **Technical indicators:** SMA, EMA, RSI, MACD and Bollinger Bands
- **Strategy scanner:** scans BIST 500 stocks in parallel and lists the ones that match the strategy
- **Backtesting:** tests each signal on historical prices and reports price change and success rate

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Mobile app | React Native (Expo), TypeScript, Expo Router |
| Authentication and database | Firebase Authentication, Firestore |
| Backend API | Python, FastAPI, Uvicorn, Pydantic |
| Market data and analysis | yfinance, pandas |

## Architecture

```
React Native app  ──REST──>  FastAPI backend  ──>  yfinance (market data)
       │                          │
   Firebase Auth             pandas: indicators, rule engine,
   + Firestore               scanner, backtest engine
```

## Project Structure

```
├── app/            Screens (Expo Router): auth flow, strategies, scan results, profile
├── components/     Reusable UI components
├── contexts/       Authentication context
├── services/       API and Firebase service layer
└── backend/
    ├── main.py         FastAPI endpoints (/stocks, /market-data/{symbol}, /scan)
    ├── market_data.py  Downloads and caches price history with yfinance
    ├── indicators/     SMA, EMA, RSI, MACD, Bollinger Bands
    ├── rules/          Rule evaluation and comparison operators
    ├── scanner/        Parallel BIST 500 scanner and scoring
    └── backtest/       Historical signal testing
```

## How to Run

**Backend**

```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

The API documentation opens at `http://localhost:8000/docs`.

**Mobile app**

```bash
npm install
npx expo start
```

Open the app with Expo Go, or in an Android or iOS emulator.

## Author

**Erdal Deniz Özbey**: [GitHub](https://github.com/ozbeyerdal) · [LinkedIn](https://www.linkedin.com/in/erdal-deniz-%C3%B6zbey-2ba19a286/)

# CupOfData

CupOfData currently consists of two components:

- Ant Design frontend interface (React + Vite)
- Node.js scraper for fetching the latest posts from the PTT `drink` board

## Installation

```bash
npm install
```

## Start the Frontend

```bash
npm run dev
```

## Start the Scraper API (Live Data)

```bash
npm run api
```

API Endpoints:

- `GET /api/ptt/latest?board=drink&pages=2&limit=30`: Fetch the latest posts (sorted from newest to oldest by default).
- `POST /api/ai/recommend`: Get AI-powered drink recommendations based on natural language queries (only drink-related questions are supported).

## Start Both Frontend and Backend

```bash
npm run dev:full
```

## Build the Frontend

```bash
npm run build
```

## Run Existing Node.js Scripts

```bash
npm run start
npm run ptt:latest
```

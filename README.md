# CupOfData

CupOfData 目前提供兩個部分：

- Ant Design 前端介面（React + Vite）
- Node.js 抓取 PTT drink 看板最新文章腳本

## 安裝

```bash
npm install
```

## 啟動前端介面

```bash
npm run dev
```

## 啟動爬蟲 API（提供真實資料）

```bash
npm run api
```

API 端點：

- `GET /api/ptt/latest?board=drink&pages=2&limit=30`：取得最新文章（預設最新到最舊）
- `POST /api/ai/recommend`：自然語言飲料推薦（只接受飲料相關問題）

## 同時啟動前後端

```bash
npm run dev:full
```

## 建置前端

```bash
npm run build
```

## 執行既有 Node 腳本

```bash
npm run start
npm run ptt:latest
```
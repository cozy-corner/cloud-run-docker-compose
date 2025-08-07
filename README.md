# Cloud Run Docker Compose Demo

`gcloud run compose up`を使ってDocker ComposeからCloud Runに直接デプロイするデモです。

## 構成

3つのコンテナからなるマルチコンテナアプリ：

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend API   │    │   Redis Cache   │
│   (web)         │◄──►│   (api)         │◄──►│   (redis)       │
│                 │    │                 │    │                 │
│ TypeScript      │    │ TypeScript      │    │ redis:7-alpine  │
│ Express         │    │ Express         │    │                 │
│ Port: 8080      │    │ Port: 3000      │    │ Port: 6379      │
│ (Dockerfile)    │    │ (api/Dockerfile)│    │ (Docker Hub)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

- **Frontend (web)**: TypeScript/Express - ユーザーインターフェース
- **API (api)**: TypeScript/Express - ビジネスロジックとRedis連携
- **Redis (redis)**: キャッシュ・訪問カウンター

## ローカル実行

```bash
# 起動
docker compose up --build

# 停止
docker compose down
```

http://localhost:8080 でアクセス

## Cloud Runデプロイ

### 前提条件

- gcloud v532.0以上

```bash
# alphaコマンドをインストール
gcloud components install alpha

gcloud auth login
gcloud config set project YOUR_PROJECT_ID
```

### デプロイ・削除

```bash
# デプロイ
gcloud alpha run compose up --region=asia-northeast1

# 認証付きアクセス（プロキシ）
gcloud run services proxy [servicename] --region=asia-northeast1 --port=8081

# 削除
gcloud run services delete [servicename]
```

## ファイル構成

```
├── compose.yaml          # 3サービス定義
├── Dockerfile            # Frontend用
├── package.json          # Frontend依存関係
├── tsconfig.json         # TypeScript設定
├── src/
│   └── index.ts          # Frontend
├── api/
│   ├── Dockerfile        # API用
│   ├── package.json      # API依存関係
│   ├── tsconfig.json     # TypeScript設定
│   └── src/
│       └── index.ts      # API
└── README.md
```

## 参考

- [Cloud Run + Docker Compose Blog](https://cloud.google.com/blog/products/serverless/cloud-run-and-docker-collaboration)

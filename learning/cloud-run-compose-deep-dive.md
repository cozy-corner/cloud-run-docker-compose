# Cloud Run Compose Deep Dive - 学習記録

## 概要
`gcloud alpha run compose up`コマンドの内部動作と、Docker ComposeからCloud Runへのデプロイメントにおける詳細な挙動を調査した記録。

## 主要な学習ポイント

### 1. Container Name vs Service Name の違い

#### 問題の発見
- `container_name`を設定すると、Cloud Runのコンテナ名として使用される
- `depends_on`はサービス名を参照する
- Cloud Runの`container-dependencies`はコンテナ名を期待する
- この不一致により「Dependent container 'xxx' does not exist」エラーが発生

#### 解決策
- `container_name`を削除し、サービス名をそのままコンテナ名として使用
- サービス名とコンテナ名を統一することで依存関係が正しく解決される

### 2. CPU/メモリ設定の制約

#### Docker Composeでの指定方法
```yaml
services:
  web:
    cpus: 0.5  # CPU数を指定
    # メモリは直接指定できない（自動割当）
```

#### ドキュメント記載の自動割当ルール
- ≤2 CPU: 1Gi メモリ
- ≤4 CPU: 2Gi メモリ
- >4 CPU: 4Gi メモリ

#### 実際の動作での問題
- 0.08 CPU（最小値）を指定しても1Giメモリが割り当てられる
- Cloud Runの制約：0.08 CPUには128Mi〜512Miのメモリが必要
- **実験結果**: 0.5 CPU以上でないと正常にデプロイできなかった
- **注**: 0.08〜0.25 CPUでのメモリ割当ルールはドキュメントに記載なし

### 3. 内部処理の解明

#### デバッグログから判明した処理フロー
```bash
gcloud alpha run compose up --verbosity=debug
```

1. **`run-compose`ツールの実行**
   ```bash
   /path/to/run-compose up compose.yaml --repo [ARTIFACT_REGISTRY_URL]
   ```

2. **YAMLの生成と変換**
   - compose.yamlをKnative Service YAML形式に変換
   - `out/cloud-run-docker-compose-service.yaml`に出力

3. **Cloud Runサービスのデプロイ**
   ```bash
   gcloud run services replace [生成されたYAML内容]
   ```

#### Cloud Buildログから確認できたビルド処理
```
ビルドID: ee6ea170-f0e9-4fff-a6b9-9e71ef4ec3e3
```

1. **ソースコードのアップロード**
   - GCSバケットにソースをアップロード
   - `gs://[PROJECT]_cloudbuild/source/...`

2. **Dockerイメージのビルド**
   - `gcr.io/cloud-builders/docker`を使用
   - マルチステージビルドが正しく実行される

3. **Artifact Registryへのプッシュ**
   - `asia-northeast1-docker.pkg.dev/[PROJECT]/cloud-run-source-deploy/[IMAGE_NAME]`

**注**: 内部で`gcloud builds submit`相当の処理が実行されていることは確認できたが、正確なコマンドは不明

### 4. サポートされるcompose.yaml設定

#### 完全サポート
- `build` - ビルドコンテキスト指定
- `image` - 事前ビルドイメージ使用
- `ports` - ポートマッピング（ingressコンテナ決定に使用）
- `expose` - 内部通信用ポート公開
- `depends_on` - 起動順序定義
- `environment` - 環境変数
- `cpus`/`cpu_count` - CPU割当

#### 部分サポート
- `volumes` - bind/volume/tmpfsマウント（ドキュメント記載。Cloud Storageバケット作成の可能性は推測）

#### Cloud Run専用拡張
- `x-google-cloudrun-ingress-container` - ingressコンテナの明示指定

#### サポートされない/無視される
- `restart` - Cloud Runが自動管理
- `networks` - Cloud Runが自動提供
- メモリの直接指定 - CPUから自動割当のみ

### 5. Ingress Container選択ロジック

優先順位：
1. `x-google-cloudrun-ingress-container: true`を持つサービス
2. ポート8080を公開しているサービス
3. 任意のポートを公開しているサービス
4. 最初に定義されたサービス（デフォルトで8080を割当）

### 6. 最適な設定例

```yaml
services:
  web:
    build: .
    cpus: 0.5  # 最小実用値（0.08-0.25は動作しない）
    x-google-cloudrun-ingress-container: true
    ports:
      - "8080:8080"
    environment:
      - API_URL=http://api:3000
    depends_on:
      - api
      - redis

  api:
    build: ./api
    cpus: 0.5
    expose:
      - "3000"
    environment:
      - REDIS_URL=redis://redis:6379
    depends_on:
      - redis

  redis:
    image: redis:7-alpine
    cpus: 0.5
    expose:
      - "6379"
```

## 重要な制限事項

### Private Preview段階の制約
1. 完全なDocker Compose互換性はない
2. メモリの直接指定ができない
3. 低CPU値（<0.5）でのメモリ自動割当が正しく機能しない（実験で確認）
4. `run-compose`ツールの内部処理はブラックボックス（ソースコード非公開）

### コスト最適化
- 学習用途では0.5 CPUが実用的な最小値（実験で確認）
- Cloud Runは使用時のみ課金のため、低トラフィックならコスト影響は小さい（推測）

## トラブルシューティング

### よくあるエラーと対処法

#### 1. "Dependent container 'xxx' does not exist"
- **原因**: container_nameとサービス名の不一致
- **対処**: container_nameを削除するか、サービス名と一致させる

#### 2. "Invalid value specified for container memory"
- **原因**: CPU値に対して不適切なメモリが割り当てられている
- **対処**: CPUを0.5以上に設定

#### 3. "container has no ports defined"
- **原因**: depends_onで参照されるサービスにportsまたはexposeがない
- **対処**: 該当サービスにexposeを追加

## デバッグ方法

```bash
# 詳細ログ付きデプロイ
gcloud alpha run compose up --region=asia-northeast1 --verbosity=debug

# Cloud Buildログ確認
gcloud builds list --limit=5
gcloud builds log [BUILD_ID]

# 生成されたYAML確認
cat out/cloud-run-docker-compose-service.yaml

# Cloud Runサービス状態確認
gcloud run services describe cloud-run-docker-compose --region=asia-northeast1
```

## 今後の改善点への期待（推測）

1. 低CPU値でのメモリ自動割当の修正
2. メモリの直接指定サポート
3. より多くのDocker Compose機能のサポート
4. エラーメッセージの改善

## まとめ

Cloud Run Compose（`gcloud alpha run compose up`）は、Docker ComposeからCloud Runへの移行を簡素化する便利なツールだが、Private Preview段階のため制限事項が多い。特にリソース設定においては、ドキュメントと実際の動作に差異があることに注意が必要。

学習・開発用途では有用だが、本番環境では従来のCI/CDパイプラインと併用することを推奨。
# Docker Compose から Cloud Run へのデプロイ学習記録

## 実際に試して判明した技術的な制限事項

### 使用できない環境変数
- `PORT` - Cloud Runが自動設定するため手動設定不可

### ファイル形式の制約
- `version: '3.8'` - 非推奨警告が出る（削除推奨）

### volumesの問題
- `volumes`があるとCloud Storage バケット作成を試行
- 訪問カウンター程度ならvolumesは不要

### depends_onの要件
- `depends_on`で参照されるサービスには`ports`または`expose`が必須
- さもないと「container has no ports defined」エラー

### Bool値の誤解釈
- `--appendonly yes` の `yes`がbool値として解釈されてエラー
- 不要な設定は削除するのが安全

## トラブルシューティング

### APIの有効化
- 初回実行時にCloud Resource Manager APIの有効化が必要

### デプロイの反映
- コードの変更がすぐに反映されない場合がある
- 必要に応じて`gcloud run services delete`してから再デプロイ

## 開発時の注意点

### ローカル互換性の重要性
- Docker Composeの価値はローカル開発環境
- Cloud Run専用設定はローカル動作を破綻させる
- 両方で動作する設定を心がける

### ベストプラクティス
1. **最低限の設定から始める**
   - 必要な項目のみ設定
   - 動作確認してから機能追加

2. **ローカル動作を優先**
   - Docker Composeの価値を損なわない

3. **段階的なデバッグ**
   - エラーメッセージを正確に読む
   - 推測で設定変更しない

## 現状の評価

`gcloud alpha run compose up`はPrivate Preview段階のため：

- **利点**: Docker ComposeからCloud Runへの直接デプロイ
- **制限**: 完全な互換性はなく、一部機能に制約
- **実用性**: 開発・プロトタイピングには非常に有用
- **本番運用**: 従来のCI/CDパイプラインも併用検討
# セットアップ手順

## Google Maps Geocoding API の設定

このアプリケーションは、正確な住所の緯度経度を取得するために Google Maps Geocoding API を使用します。

### 1. Google Cloud Console でAPIキーを取得

1. [Google Cloud Console](https://console.cloud.google.com/) にアクセス
2. 新しいプロジェクトを作成（または既存のプロジェクトを選択）
3. 「APIとサービス」→「ライブラリ」から「Geocoding API」を検索して有効化
4. 「APIとサービス」→「認証情報」から「認証情報を作成」→「APIキー」を選択
5. 作成されたAPIキーをコピー

### 2. APIキーを制限（セキュリティ対策）

1. 作成したAPIキーをクリック
2. 「アプリケーションの制限」→「HTTPリファラー」を選択
3. 許可するURLを追加（例：`http://localhost:*`、本番環境のURL）
4. 「APIの制限」→「キーを制限」を選択
5. 「Geocoding API」のみにチェック
6. 保存

### 3. 環境変数ファイルを作成

プロジェクトのルートディレクトリに `.env.local` ファイルを作成：

```bash
VITE_GOOGLE_MAPS_API_KEY=あなたのAPIキーをここに貼り付け
```

### 4. アプリケーションを起動

```bash
npm install
npm run dev
```

## 料金について

- **無料枠**: 月額$300分のクレジット（約40,000リクエスト）
- **超過時**: $5/1,000リクエスト
- **一般的な使用**: 月数百～数千リクエスト程度なら無料枠内

## フォールバック機能

APIキーが設定されていない場合、自動的に無料のOpenStreetMap Nominatim APIにフォールバックします（精度は低下）。

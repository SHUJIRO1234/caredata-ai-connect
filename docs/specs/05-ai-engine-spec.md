# AIエンジン仕様書

**バージョン**: 2.0
**最終更新日**: 2026-02-07
**ステータス**: 改訂版ドラフト

---

## 1. 概要

本仕様書は、CareData-AI Connectで使用するAIエンジン（Google Gemini API）の技術仕様、モデル選定方針、利用制約、および各機能での適用方法を定義する。

### 1.1 モデル選定方針

**Gemini 2.5 Flashを主力AIエンジンとして採用する。** 選定理由は以下のとおり：

- 入力$0.30/1Mトークン・出力$2.50/1Mトークンという業界最低水準のコスト
- 1Mトークンのコンテキストウィンドウ（大量の介護記録を一括処理可能）
- 日本語手書きOCRでほぼ100%の精度
- Live APIによるリアルタイム音声処理
- バッチ処理50%割引、コンテキストキャッシュ最大75%コスト削減

### 1.2 モデルラインナップ

| モデル | 用途 | 入力コスト(/1Mトークン) | 出力コスト(/1Mトークン) | コンテキスト |
|--------|------|----------------------|----------------------|------------|
| **Gemini 2.5 Flash** | 主力（記録要約、CSV生成等） | $0.30 | $2.50 | 1M |
| Gemini 2.5 Flash-Lite | 軽量タスク（分類、簡易応答） | $0.10 | $0.40 | 1M |
| Gemini 2.5 Pro | 高精度タスク（ケアプラン作成支援、OCR） | $1.25 | $10.00 | 1M |

### 1.3 競合比較

| モデル | 入力(/1Mトークン) | 出力(/1Mトークン) | 対Flash比 |
|--------|------------------|------------------|----------|
| **Gemini 2.5 Flash** | **$0.30** | **$2.50** | 1x |
| OpenAI GPT-4o | $5.00 | $15-20.00 | ~17x |
| Claude 3.5 Sonnet | $3.00 | $15.00 | ~10x |

---

## 2. 利用制約

### 2.1 医療・臨床分野の利用制限

**Gemini APIの利用規約により以下が明確に禁止されている：**

- 臨床実践での使用
- 医療アドバイスの直接提供
- 医療機器規制当局の承認を必要とする方法での使用

**CareData-AI Connectでの対応方針：**

- AIの出力は常に「参考情報」「下書き」として位置づける
- 最終判断は必ず介護職員が行う設計とする
- UI上に「AIの提案は参考情報です。必ず内容を確認してください」と明示する
- AI出力に基づく介護行為の判断責任は利用者（介護事業所）に帰属する旨を利用規約に明記

### 2.2 データ取り扱い

| 利用枠 | データの扱い | 介護データでの利用可否 |
|--------|------------|------------------|
| 無料枠 | Googleが製品改善に利用 | **不可**（個人情報・機密情報の送信禁止） |
| **有料枠** | **製品改善に使用されない** | **可**（必須） |

**介護データを扱う場合は必ず有料枠を使用する。**

### 2.3 データレジデンシー

- **Vertex AI経由**で東京リージョンエンドポイント（`asia-northeast1`）を使用
- HIPAA等のコンプライアンスが必要な場合はBAAの締結が可能（Vertex AI経由）
- データは日本国内で処理・保存される

---

## 3. 機能別AI適用仕様

### 3.1 音声記録→テキスト変換→AI要約

**使用モデル**: Gemini 2.5 Flash（Live API）

```
介護職員の音声入力
        │
        ▼
  Live API（WebSocket）
  ・入力: 16kHz PCM
  ・出力: 24kHz
  ・レイテンシ: p50 約320ms
  ・日本語含む24言語対応
  ・音声アクティビティ検出（VAD）
        │
        ▼
  テキスト変換結果
        │
        ▼
  Gemini 2.5 Flash（テキスト処理）
  ・SOAP/F-SOAIPテンプレートへの構造化
  ・不要な口語表現の除去
  ・専門用語の正規化
        │
        ▼
  構造化された介護記録（下書き）
        │
        ▼
  介護職員による確認・修正・承認
```

**Live API設定**:

```typescript
const liveApiConfig = {
  model: 'gemini-2.5-flash',
  connectionType: 'websocket',
  audio: {
    inputSampleRate: 16000,  // 16kHz PCM
    outputSampleRate: 24000, // 24kHz
    encoding: 'LINEAR16',
  },
  vad: {
    enabled: true,           // 音声アクティビティ検出
  },
  language: 'ja',            // 日本語
};
```

**音声入力テンプレート（SOAP形式）**:

```typescript
const soapPrompt = `
以下の音声記録をSOAP形式の介護記録に変換してください。

S（主観的情報）: 利用者の訴え、発言
O（客観的情報）: 観察した事実、バイタル等
A（アセスメント）: 状態の評価・分析
P（計画）: 今後の対応方針

注意事項:
- 口語表現は適切な記録表現に変換すること
- 推測や解釈は含めず、事実のみを記録すること
- この出力は参考情報です。必ず介護職員が内容を確認してください。

音声記録:
{transcription}
`;
```

### 3.2 手書き記録OCR

**使用モデル**: Gemini 2.5 Pro

```
手書き記録の写真撮影（PWAカメラ機能）
        │
        ▼
  画像前処理
  ・解像度調整（最適化）
  ・傾き補正
  ・コントラスト調整
        │
        ▼
  Gemini 2.5 Pro（マルチモーダル入力）
  ・日本語手書き文字OCR（ほぼ100%精度）
  ・日英混在テキスト対応
  ・縦書き・旧字体対応
        │
        ▼
  構造化テキスト出力
        │
        ▼
  介護職員による確認・修正
```

**OCRプロンプト**:

```typescript
const ocrPrompt = `
この手書きの介護記録画像からテキストを正確に読み取ってください。

出力形式:
- 日付: YYYY-MM-DD
- 記録者: (氏名)
- 記録内容: (本文をそのまま転記)

注意事項:
- 判読困難な文字は [?] で示してください
- 旧字体は新字体に変換してください
- 数値（バイタル等）は特に正確に読み取ってください
`;
```

### 3.3 ケアプラン作成支援

**使用モデル**: Gemini 2.5 Pro（高精度が必要なため）

```
フェイスシート・アセスメント情報
        │
        ▼
  Gemini 2.5 Pro
  ・課題（ニーズ）の自動抽出
  ・長期目標・短期目標の提案
  ・サービス内容の提案
  ・第1表〜第3表の下書き生成
        │
        ▼
  ケアマネジャーによる確認・修正・承認
```

**ケアプラン生成プロンプト**:

```typescript
const carePlanPrompt = `
以下のアセスメント情報に基づき、居宅サービス計画書の下書きを作成してください。

# 重要な注意事項
- この出力は参考情報・下書きです
- 最終的なケアプランはケアマネジャーが判断し決定してください
- 医学的判断や診断に関する記述は含めないでください

# 出力形式
## 第1表
- 利用者及び家族の生活に対する意向:
- 総合的な援助の方針:

## 第2表
各課題について:
- 生活全般の解決すべき課題（ニーズ）:
- 長期目標:
- 長期目標期間:
- 短期目標:
- 短期目標期間:
- サービス内容:
- サービス種別:

## 第3表
- 週間サービス計画:

# アセスメント情報
{assessmentData}
`;
```

### 3.4 介護記録の要約・分析

**使用モデル**: Gemini 2.5 Flash

- 日次記録の月次サマリー自動生成
- 利用者の状態変化トレンドの検出
- LIFE提出用データの自動抽出候補生成

### 3.5 PDF構造化データ抽出

**使用モデル**: Gemini 2.5 Flash

- 既存のPDF形式ケアプランからのデータ抽出
- V3→V4移行時の第3表PDF→CSVデータ変換
- 外部事業所からのPDFケアプランの取込

---

## 4. 統合アーキテクチャ

### 4.1 クライアントサイドAI（Firebase AI Logic）

```typescript
// Firebase AI Logic（旧Vertex AI in Firebase）
// クライアントSDKからの直接利用

import { initializeApp } from 'firebase/app';
import { getAI, getGenerativeModel } from 'firebase/ai';

const app = initializeApp(firebaseConfig);
const ai = getAI(app);
const model = getGenerativeModel(ai, {
  model: 'gemini-2.5-flash',
});

// 簡易なAI機能に使用
// - チャット応答
// - 画像分析（写真からの状態記録）
// - 記録要約の即時プレビュー
```

**セキュリティ**: Firebase App Checkとの統合でAPIキーの不正利用を防止

**運用**: Firebase Remote Configでモデル名・バージョンをアプリ更新なしに変更可能

### 4.2 サーバーサイドAI（Genkit）

```typescript
// Genkit（Cloud Run / Cloud Functions上で動作）
// 複雑なAIワークフローに使用

import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';

const ai = genkit({
  plugins: [googleAI()],
});

// ケアプラン生成フロー
const generateCarePlanFlow = ai.defineFlow(
  { name: 'generateCarePlan' },
  async (assessmentData: AssessmentData) => {
    const result = await ai.generate({
      model: 'gemini-2.5-pro',
      prompt: carePlanPrompt.replace('{assessmentData}',
        JSON.stringify(assessmentData)),
    });
    return result.text;
  }
);

// バッチ要約処理フロー
const batchSummarizeFlow = ai.defineFlow(
  { name: 'batchSummarize' },
  async (records: CareRecord[]) => {
    // バッチ処理（50%割引適用）
    const results = await Promise.all(
      records.map(record =>
        ai.generate({
          model: 'gemini-2.5-flash',
          prompt: summarizePrompt(record),
        })
      )
    );
    return results;
  }
);
```

### 4.3 使い分けの判断基準

| 基準 | クライアントサイド（Firebase AI Logic） | サーバーサイド（Genkit） |
|------|---------------------------------------|----------------------|
| レスポンス | 即座（バックエンド不要） | API呼び出し経由 |
| 処理の複雑さ | 単純（1回のAPI呼び出し） | 複雑（マルチステップ、RAG） |
| データ量 | 少量（1件の記録等） | 大量（バッチ処理等） |
| セキュリティ | App Check保護 | サーバーサイド認証 |
| コスト管理 | クライアント単位 | サーバー側で一元管理 |
| 例 | チャット、画像分析、即時プレビュー | ケアプラン生成、バッチ要約、CSV変換 |

---

## 5. コスト最適化

### 5.1 コンテキストキャッシュ

繰り返し使用するプロンプト（テンプレート、システムプロンプト）をキャッシュすることで最大75%のコスト削減が可能。

```typescript
// コンテキストキャッシュの活用例
// ケアプラン作成支援のシステムプロンプトをキャッシュ
const cachedContext = await ai.cacheContext({
  model: 'gemini-2.5-pro',
  contents: [
    { role: 'system', text: carePlanSystemPrompt },
    { role: 'system', text: carePlanTemplates },
  ],
  ttl: '3600s', // 1時間キャッシュ
});
```

### 5.2 バッチ処理

月末のLIFE提出用データ一括処理など、リアルタイム性が不要な処理はバッチAPIで50%割引を活用。

### 5.3 モデル使い分け

| タスク | 推奨モデル | 理由 |
|--------|-----------|------|
| 記録分類・タグ付け | Flash-Lite | 最低コスト、十分な精度 |
| 記録要約 | Flash | コストと品質のバランス |
| ケアプラン生成 | Pro | 高精度が必要 |
| 手書きOCR | Pro | 最高精度のOCR |
| 音声入力 | Flash（Live API） | リアルタイム性とコスト |

### 5.4 月間コスト試算（1事業所あたり）

| 機能 | 月間推定使用量 | モデル | 推定コスト |
|------|--------------|--------|-----------|
| 音声記録→要約 | 100回×500トークン | Flash | ~$0.02 |
| ケアプラン生成 | 10回×2,000トークン | Pro | ~$0.23 |
| 手書きOCR | 50回×1,000トークン | Pro | ~$0.56 |
| 記録分類 | 500回×200トークン | Flash-Lite | ~$0.01 |
| バッチ要約 | 月1回×50,000トークン | Flash(バッチ) | ~$0.06 |
| **合計** | | | **~$0.88/月** |

---

## 6. エラーハンドリングとフォールバック

### 6.1 API障害時の動作

```typescript
// リトライ + フォールバック戦略
async function callGeminiWithFallback(
  prompt: string,
  preferredModel: string = 'gemini-2.5-flash'
): Promise<string> {
  const fallbackChain = [
    preferredModel,
    'gemini-2.5-flash-lite',  // 軽量モデルにフォールバック
  ];

  for (const model of fallbackChain) {
    try {
      return await callWithRetry(model, prompt, {
        maxRetries: 3,
        backoffMs: [1000, 2000, 4000],
      });
    } catch (error) {
      console.warn(`Model ${model} failed, trying next...`);
    }
  }

  // 全モデル失敗時はオフラインモードに切り替え
  return '（AI処理が一時的に利用できません。手動で入力してください）';
}
```

### 6.2 レート制限対応

- Vertex AIのクォータに基づくリクエスト管理
- Cloud Tasksによるリクエストキューイング
- 事業所単位のリクエスト上限設定

---

## 7. テスト要件

- 日本語テキスト処理の精度検証（介護専門用語を含む）
- 手書きOCRの精度検証（様々な筆跡、劣化した記録を含む）
- 音声入力の認識精度検証（方言、高齢者の発話を含む）
- ケアプラン生成の適切性検証（ケアマネジャーによるレビュー）
- API障害時のフォールバック動作検証
- コスト実績の月次モニタリング

---

## 8. 参考情報

- Google「Gemini API ドキュメント」
- Google「Vertex AI Gemini API リファレンス」
- Google「Firebase AI Logic ドキュメント」
- Google「Genkit ドキュメント」
- Google「Gemini API 利用規約」

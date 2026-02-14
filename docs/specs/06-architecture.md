# アーキテクチャ仕様書

**バージョン**: 2.0
**最終更新日**: 2026-02-07
**ステータス**: 改訂版ドラフト

---

## 1. 概要

CareData-AI Connectは、PWA＋Firebase＋Cloud Runによるサーバーレスアーキテクチャを採用する。小規模介護事業所でも月額$0〜15で運用開始可能なコスト構造と、WiFi不安定な介護現場でも使えるオフライン対応を両立する。

---

## 2. 全体アーキテクチャ

```
┌──────────────────────────────────────────────────────┐
│              PWA Client（React/Next.js）               │
│   Service Workers + Firestore Offline + FCM           │
│   Firebase AI Logic（クライアント側Gemini）             │
│   Camera/Mic via Web APIs                             │
└───────────────────┬──────────────────────────────────┘
                    │
          Firebase Hosting（CDN・HTTPS）
                    │
          Firebase Auth（Identity Platform）
          └─ Custom Claims: facilityId + role
                    │
          Cloud Firestore（東京リージョン）
          └─ /facilities/{facilityId}/residents/...
          └─ リアルタイム同期 + オフライン永続化
                    │
          Cloud Functions + Cloud Run
          └─ Genkit + Gemini（サーバーサイドAI処理）
          └─ PDF生成（Puppeteer）
          └─ CSV入出力（ケアプラン/LIFE連携）
                    │
          Cloud Storage（写真・文書・PDFエクスポート）
```

---

## 3. フロントエンド

### 3.1 PWA（Progressive Web App）

#### 採用理由

| 優位性 | 説明 |
|--------|------|
| 即時展開 | アプリストア不要、URLから即座に利用開始可能 |
| 導入障壁低 | ITリテラシーにばらつきのある介護スタッフへの展開が容易 |
| オフライン対応 | Service Workers＋Firestore永続化でオフライン記録入力可能 |
| プッシュ通知 | iOS 16.4+対応、シフト通知やケアアラートの配信 |
| クロスプラットフォーム | 単一コードベースでiOS・Android・デスクトップ対応 |
| コスト効率 | ネイティブアプリ開発と比較して概ね半分以下の開発コスト |

#### 技術スタック

| レイヤー | 技術 |
|---------|------|
| フレームワーク | React 18 + TypeScript / Next.js |
| ビルドツール | Vite |
| PWA | Service Workers（Workbox） |
| 状態管理 | Firestore onSnapshot（リアルタイム同期） |
| UI | レスポンシブデザイン（モバイルファースト） |
| カメラ | Web API `getUserMedia()` |
| マイク | Web API `getUserMedia()` + Live API |
| 通知 | Firebase Cloud Messaging（FCM） |

#### Service Worker設計

```typescript
// sw.ts - Service Worker設定
import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { StaleWhileRevalidate, CacheFirst } from 'workbox-strategies';

// ビルド済みアセットのプリキャッシュ
precacheAndRoute(self.__WB_MANIFEST);

// API応答のキャッシュ戦略
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/'),
  new StaleWhileRevalidate({
    cacheName: 'api-cache',
  })
);

// 静的アセットのキャッシュ
registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'image-cache',
    plugins: [{
      maxEntries: 100,
      maxAgeSeconds: 30 * 24 * 60 * 60, // 30日
    }],
  })
);
```

#### オフライン動作

```
オンライン時:
  入力 → Firestore書き込み → リアルタイム同期 → 他デバイスに反映

オフライン時:
  入力 → Firestoreローカルキャッシュに書き込み
       → Service Workerがバックグラウンドで保持
       → オンライン復帰時に自動同期
       → コンフリクト時はタイムスタンプベースで解決
```

---

## 4. 認証・認可

### 4.1 Firebase Authentication

```typescript
// Firebase Auth設定
const authConfig = {
  providers: [
    'email/password',     // メール・パスワード認証
    'phone',              // 電話番号認証（SMS）
  ],
  mfa: {
    enabled: true,        // 多要素認証
    methods: ['phone'],   // SMS二段階認証
  },
};
```

### 4.2 カスタムクレーム（RBAC）

```typescript
// カスタムクレームの設定
interface UserClaims {
  facilityId: string;     // 所属事業所ID
  role: 'admin' | 'manager' | 'staff' | 'viewer';
}

// Cloud Functions でカスタムクレームを設定
export const setUserClaims = functions.https.onCall(
  async (data, context) => {
    // 管理者権限の検証
    if (context.auth?.token.role !== 'admin') {
      throw new functions.https.HttpsError(
        'permission-denied', '管理者権限が必要です'
      );
    }

    await admin.auth().setCustomUserClaims(data.uid, {
      facilityId: data.facilityId,
      role: data.role,
    });
  }
);
```

### 4.3 ロール定義

| ロール | 権限 |
|--------|------|
| admin | 全機能の管理（事業所設定、ユーザー管理、データ管理） |
| manager | ケアプラン管理、記録閲覧・編集、CSV入出力、レポート |
| staff | 記録入力・閲覧、自身の担当利用者のデータ |
| viewer | 閲覧のみ（記録・スケジュール等） |

---

## 5. データストア

### 5.1 Cloud Firestore

#### 採用理由

| 特徴 | 介護SaaSでの利点 |
|------|----------------|
| リアルタイム同期 | 複数スタッフが同時に記録を確認・更新可能 |
| オフライン永続化 | WiFi不安定な介護施設で必須 |
| サーバーレス課金 | 小規模事業所での低コスト運用 |
| Firebase統合 | Auth、Functions、Hostingとのシームレスな連携 |
| 自動スケーリング | 事業所数の増加に自動対応 |

#### データモデル

```
/facilities/{facilityId}
├── /info                          # 事業所基本情報
│   ├── name: string
│   ├── address: string
│   ├── facilityNumber: string     # 事業所番号（10桁）
│   ├── serviceTypeCode: string    # サービス種類コード（2桁）
│   └── ...
│
├── /residents/{residentId}        # 利用者情報
│   ├── name: string
│   ├── furigana: string
│   ├── gender: number
│   ├── birthDate: Timestamp
│   ├── address: string
│   ├── insuredNumber: string      # 被保険者番号
│   ├── careLevel: string          # 要介護度
│   ├── certStartDate: Timestamp
│   ├── certEndDate: Timestamp
│   │
│   ├── /carePlans/{planId}        # ケアプラン
│   │   ├── version: "v3" | "v4"
│   │   ├── table1: { ... }
│   │   ├── table2: [{ ... }]
│   │   ├── table3: [{ ... }]     # V4新規
│   │   ├── table4: { ... }
│   │   ├── table5: [{ ... }]
│   │   ├── table6: [{ ... }]
│   │   ├── table7: [{ ... }]
│   │   ├── createdAt: Timestamp
│   │   └── updatedAt: Timestamp
│   │
│   ├── /careRecords/{recordId}    # 介護記録
│   │   ├── date: Timestamp
│   │   ├── type: "soap" | "fsoaip" | "narrative"
│   │   ├── content: { ... }
│   │   ├── audioUrl: string?      # 音声記録URL
│   │   ├── aiGenerated: boolean
│   │   ├── confirmedBy: string    # 確認者
│   │   └── confirmedAt: Timestamp
│   │
│   └── /lifeAssessments/{assessmentId}  # LIFE評価
│       ├── assessmentDate: Timestamp
│       ├── additionType: string
│       ├── data: { ... }
│       ├── submissionStatus: string
│       └── submittedAt: Timestamp?
│
├── /vehicles/{vehicleId}          # 車両情報
│   ├── name: string
│   ├── capacity: number
│   ├── driverName: string
│   └── plateNumber: string
│
├── /routes/{routeId}              # 送迎ルート
│   ├── date: Timestamp
│   ├── type: "pickup" | "dropoff"
│   ├── vehicleId: string
│   ├── stops: [{ ... }]
│   └── optimized: boolean
│
├── /staff/{staffId}               # スタッフ情報
│   ├── name: string
│   ├── role: string
│   ├── uid: string                # Firebase Auth UID
│   └── active: boolean
│
└── /lifeSubmissions/{submissionId}  # LIFE提出履歴
    ├── period: string
    ├── additionType: string
    ├── residentIds: string[]
    ├── status: string
    └── submittedAt: Timestamp?
```

#### セキュリティルール

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // ヘルパー関数
    function isAuthenticated() {
      return request.auth != null;
    }

    function belongsToFacility(facilityId) {
      return request.auth.token.facilityId == facilityId;
    }

    function hasRole(role) {
      return request.auth.token.role == role;
    }

    function isAdminOrManager() {
      return hasRole('admin') || hasRole('manager');
    }

    // 事業所データへのアクセス制御
    match /facilities/{facilityId}/{document=**} {
      // 読み取り: 所属事業所のスタッフ全員
      allow read: if isAuthenticated()
                  && belongsToFacility(facilityId);

      // 書き込み: 管理者・マネージャーのみ
      allow write: if isAuthenticated()
                   && belongsToFacility(facilityId)
                   && isAdminOrManager();
    }

    // 介護記録: スタッフも書き込み可能
    match /facilities/{facilityId}/residents/{residentId}/careRecords/{recordId} {
      allow read: if isAuthenticated()
                  && belongsToFacility(facilityId);
      allow create: if isAuthenticated()
                    && belongsToFacility(facilityId);
      allow update: if isAuthenticated()
                    && belongsToFacility(facilityId)
                    && (hasRole('staff')
                        || isAdminOrManager());
      allow delete: if isAuthenticated()
                    && belongsToFacility(facilityId)
                    && isAdminOrManager();
    }
  }
}
```

#### リアルタイム同期

```typescript
// onSnapshotによるリアルタイムリスナー
// 他のスタッフの入力がリアルタイムで画面に反映される
import { collection, onSnapshot, query, where, orderBy } from 'firebase/firestore';

function subscribeToCareRecords(
  facilityId: string,
  residentId: string,
  date: Date,
  callback: (records: CareRecord[]) => void
): () => void {
  const q = query(
    collection(db, `facilities/${facilityId}/residents/${residentId}/careRecords`),
    where('date', '>=', startOfDay(date)),
    where('date', '<=', endOfDay(date)),
    orderBy('date', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const records = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as CareRecord));
    callback(records);
  });
}
```

### 5.2 Cloud Storage

| 用途 | パス | 説明 |
|------|------|------|
| 利用者写真 | `/facilities/{fid}/residents/{rid}/photos/` | 状態記録用写真 |
| 音声記録 | `/facilities/{fid}/residents/{rid}/audio/` | 音声入力の原データ |
| PDF出力 | `/facilities/{fid}/exports/` | ケアプランPDF等 |
| CSV出力 | `/facilities/{fid}/csv/` | 連携用CSV一時保存 |
| 手書き記録画像 | `/facilities/{fid}/residents/{rid}/handwritten/` | OCR対象画像 |

---

## 6. バックエンド

### 6.1 Cloud Functions

軽量で即応性が必要な処理に使用。

| 関数 | トリガー | 処理内容 |
|------|---------|---------|
| `onUserCreated` | Auth create | カスタムクレーム初期設定 |
| `onRecordCreated` | Firestore create | 記録作成通知送信 |
| `onAssessmentDue` | Cloud Scheduler | LIFE提出期限通知 |
| `generateCsv` | HTTPS callable | ケアプラン/LIFE CSV生成 |
| `importCsv` | HTTPS callable | CSV取込処理 |

### 6.2 Cloud Run

重い処理やステートフルな処理に使用。

| サービス | 処理内容 | スケーリング |
|---------|---------|------------|
| `ai-processor` | Genkit AIワークフロー | min: 0, max: 10 |
| `pdf-generator` | Puppeteer PDF生成 | min: 0, max: 5 |
| `batch-processor` | バッチ処理（月次要約等） | min: 0, max: 3 |

**Scale-to-zero設定**: アイドル時はインスタンス数が0になり、コスト発生なし。

### 6.3 Cloud Scheduler

| ジョブ | スケジュール | 処理内容 |
|--------|------------|---------|
| LIFE提出期限チェック | 毎日 9:00 JST | 期限14日前/7日前/3日前/当日の通知 |
| 月次レポート生成 | 毎月1日 6:00 JST | 前月の介護記録月次サマリー |
| データバックアップ検証 | 毎週日曜 3:00 JST | バックアップ整合性チェック |

---

## 7. マルチテナント設計

### 7.1 論理分離方式

共有Firestoreインスタンス上で`/facilities/{facilityId}/`を頂点とした論理分離を行う。

```
Firestore (共有インスタンス)
├── /facilities/FAC001/    ← 事業所A
│   ├── /residents/...
│   └── /careRecords/...
├── /facilities/FAC002/    ← 事業所B
│   ├── /residents/...
│   └── /careRecords/...
└── /facilities/FAC003/    ← 事業所C
    ├── /residents/...
    └── /careRecords/...
```

#### テナント分離の保証

- **認証レイヤー**: Firebase Authカスタムクレーム（`facilityId`）
- **データアクセス**: Firestoreセキュリティルールで`facilityId`を検証
- **サーバーサイド**: Cloud Functions/Runでもクレームを検証

### 7.2 論理分離を選択した理由

| 方式 | コスト | 分離性 | 運用負荷 | 選定 |
|------|--------|--------|---------|------|
| **論理分離（共有DB）** | **最低** | **中** | **最低** | **採用** |
| プロジェクト分離 | 高 | 高 | 高 | - |
| コレクショングループ分離 | 中 | 中 | 中 | - |

小規模介護事業所向けの最低コスト運用を優先し、論理分離を採用。セキュリティルールによるアクセス制御で十分なテナント分離を実現する。

---

## 8. 通知

### 8.1 Firebase Cloud Messaging（FCM）

```typescript
// プッシュ通知の送信
async function sendNotification(
  facilityId: string,
  title: string,
  body: string,
  data?: Record<string, string>
): Promise<void> {
  // 事業所に所属するスタッフのFCMトークンを取得
  const tokens = await getStaffFcmTokens(facilityId);

  await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    data,
    webpush: {
      fcmOptions: {
        link: `https://app.caredata-ai.jp/facility/${facilityId}`,
      },
    },
  });
}
```

### 8.2 通知種別

| 種別 | タイミング | 対象 |
|------|-----------|------|
| LIFE提出期限 | 期限14日前/7日前/3日前/当日 | manager, admin |
| 記録未入力 | 当日18:00（未入力の利用者あり） | staff |
| ケアプラン更新期限 | 有効期間終了30日前 | manager |
| シフト通知 | 前日20:00 | staff |
| システム通知 | 随時 | admin |

---

## 9. デプロイメント

### 9.1 CI/CDパイプライン

```
GitHub Push
    │
    ▼
  GitHub Actions
    ├── Lint + Type Check
    ├── Unit Tests
    ├── Integration Tests
    │
    ▼
  ビルド
    ├── PWAビルド（Vite）
    ├── Cloud Functionsビルド
    ├── Cloud Runコンテナビルド
    │
    ▼
  デプロイ
    ├── Firebase Hosting（PWA）
    ├── Cloud Functions
    ├── Cloud Run
    └── Firestore Rules / Indexes
```

### 9.2 環境構成

| 環境 | 用途 | Firebaseプロジェクト |
|------|------|-------------------|
| development | 開発・テスト | caredata-ai-dev |
| staging | ステージング | caredata-ai-stg |
| production | 本番 | caredata-ai-prod |

---

## 10. パフォーマンス目標

| 指標 | 目標値 |
|------|--------|
| 初回ロード（LCP） | 2.5秒以内 |
| 画面遷移 | 3秒以内 |
| AI処理（音声→記録） | 10秒以内 |
| CSV出力（100件） | 5秒以内 |
| Firestoreクエリ | 500ms以内 |
| オフライン→オンライン同期 | 30秒以内（復帰後） |

---

## 11. 参考情報

- Google「Firebase ドキュメント」
- Google「Cloud Run ドキュメント」
- Google「Cloud Firestore ドキュメント」
- Google「Progressive Web Apps（MDN）」

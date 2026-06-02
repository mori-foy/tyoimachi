# ちょいまち — 待ち合わせGPS共有アプリ

待ち合わせ中だけGPS位置情報をリアルタイム共有できるWebアプリです。

## 技術スタック

- **フロントエンド**: Next.js 15 (App Router) + TypeScript + Tailwind CSS
- **バックエンド/DB**: Firebase (Authentication + Firestore)
- **地図**: Leaflet + OpenStreetMap（無料）
- **デプロイ**: Vercel

---

## セットアップ手順

### 1. Firebase プロジェクトの作成

1. [Firebase Console](https://console.firebase.google.com/) にアクセス
2. 「プロジェクトを追加」→ プロジェクト名を入力（例: `tyoimachi`）
3. Google アナリティクスは任意（オフで可）

### 2. Firebase Authentication の設定

1. 左メニュー「Authentication」→「始める」
2. 「Sign-in method」タブ →「Google」を有効化
3. プロジェクトのサポートメールを設定して保存

### 3. Firestore Database の設定

1. 左メニュー「Firestore Database」→「データベースを作成」
2. ロケーションを選択（asia-northeast1 推奨）
3. 「本番環境モード」で開始

#### Firestore セキュリティルール

Firestore コンソールの「ルール」タブに以下を貼り付けてください：

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // セッション: 誰でも読める、ホストだけ作成・更新可
    match /sessions/{sessionId} {
      allow read: if true;
      allow create: if request.auth != null;
      allow update: if request.auth != null && resource.data.hostUid == request.auth.uid;

      // 参加者: 誰でも読める、参加者本人だけ書き込める
      match /participants/{participantId} {
        allow read: if true;
        allow write: if true; // ゲストはログイン不要なためtrue
      }
    }
  }
}
```

### 4. Firestore インデックスの作成

ホームページで過去セッション一覧を表示するために複合インデックスが必要です。

Firestore コンソールの「インデックス」タブ →「インデックスを追加」：

| コレクション | フィールド1 | フィールド2 | クエリスコープ |
|---|---|---|---|
| sessions | hostUid (昇順) | createdAt (降順) | コレクション |

### 5. Web アプリの登録と環境変数の取得

1. Firebase Console 左上の歯車アイコン →「プロジェクトの設定」
2. 「マイアプリ」→「Web アプリを追加」（`</>`アイコン）
3. アプリのニックネームを入力して「アプリを登録」
4. 表示された `firebaseConfig` の値を控える

`.env.local.example` をコピーして `.env.local` を作成し、値を設定：

```bash
cp .env.local.example .env.local
```

```env
NEXT_PUBLIC_FIREBASE_API_KEY=AIza...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abc...
NEXT_PUBLIC_FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com
```

> `NEXT_PUBLIC_FIREBASE_DATABASE_URL` は今回の実装では未使用のため空欄でも動作します。

---

## ローカル開発

```bash
npm install
npm run dev
```

`http://localhost:3000` でアクセスできます。

---

## Vercel へのデプロイ

1. [Vercel](https://vercel.com/) にログインし「New Project」
2. GitHub リポジトリをインポート
3. 「Environment Variables」に `.env.local` の内容を設定
4. 「Deploy」をクリック

### Firebase の Authorized domains に Vercel ドメインを追加

Firebase Console →「Authentication」→「Settings」→「承認済みドメイン」に Vercel のドメイン（例: `your-app.vercel.app`）を追加してください。

---

## 画面構成

| URL | 説明 |
|---|---|
| `/` | トップページ（Googleログイン） |
| `/home` | ホームページ（セッション作成・一覧） |
| `/session/[id]/host` | ホスト用セッション画面 |
| `/session/[id]` | ゲスト用参加画面 |

## プラン

| プラン | ゲスト上限 |
|---|---|
| 無料 | 2人まで |
| 有料（準備中） | 無制限 |

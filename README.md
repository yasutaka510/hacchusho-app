# 発注書作成アプリ（スマホ用 PWA）

スマホでお客様名・定期納品曜日・商品情報（メーカー名・商品名・納価・発注単位、任意で備考）を入力すると、
既存の Excel テンプレート（`template/order-template.xlsx`）の書式そのままに発注書を作成し、
端末の共有機能からメールに添付して送信できるアプリです。

- サーバー不要（Excel 生成もすべて端末内で完結）
- ビルド不要（HTML / CSS / JS をそのまま配置するだけ）
- ホーム画面に追加してアプリのように使える（PWA）

詳しい要件は [REQUIREMENTS.md](REQUIREMENTS.md) を参照してください。

## フォルダ構成

```
発注書アプリ/
├── index.html                  # 画面本体
├── css/style.css                # スタイル
├── js/app.js                    # 入力管理・バリデーション
├── js/order-builder.js          # テンプレ読込 → セル差込 → xlsx 生成
├── js/share.js                  # 共有 / ダウンロード
├── lib/exceljs.min.js           # ExcelJS（MIT license）
├── template/order-template.xlsx # 発注書テンプレート（元ファイルのコピー）
├── icons/icon-192.png, icon-512.png
├── manifest.json                # PWA 設定
└── sw.js                        # オフラインキャッシュ
```

## 使い方（利用者向け）

1. お客様名（必須）・定期納品曜日（任意）を入力する
2. 商品ごとに必須4項目（メーカー名・商品名・納価・発注単位）を入力する
   - 備考は「＋ 任意項目」を開くと入力できる
3. 「＋ 商品を追加」で行を増やす（最大24件まで通常の書式のまま出力、超えた分も行を追加して出力可能）
4. 「発注書を作成」を押すと Excel ファイルが生成される
   - スマホでは共有シートが開き、Gmail 等を選ぶとファイル添付済みでメール作成画面が開く
     （送信先アドレスはメールアプリ側で入力する）
   - 共有に対応していない環境（主に PC）ではファイルがダウンロードされる
5. ファイル名は「お客様名＋発注書.xlsx」になる
6. 発注数・発注日・納品日は出力後に手書きで記入する

入力内容は画面を閉じても消えないよう端末内（セッション）に一時保存されますが、外部には送信されません。

## ローカルでの動作確認

このアプリはビルド不要で、静的ファイルを HTTP サーバーで配信するだけで動作します。
Node.js が使える場合は以下などで確認できます。

```bash
npx http-server . -p 8080
```

Node.js が無い場合は、同梱の PowerShell 製の簡易サーバー（開発確認用）でも代用できます。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File _devserver.ps1 -Port 8080
```

起動後、`http://localhost:8080/` をブラウザで開いて確認してください。
Service Worker（オフラインキャッシュ）や共有機能は、サンドボックス化されたプレビュー環境では正しく動作しないことがあります。
必ず実機（スマホ）または GitHub Pages 公開後の環境で最終確認してください。

## GitHub Pages への公開手順

1. GitHub で新しいリポジトリを作成する（Public）
2. このフォルダの内容をそのまま push する

   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<ユーザー名>/<リポジトリ名>.git
   git push -u origin main
   ```

3. GitHub のリポジトリ画面 → Settings → Pages で
   - Source: `Deploy from a branch`
   - Branch: `main` / `/(root)`
   を選択して保存する
4. 数分後、`https://<ユーザー名>.github.io/<リポジトリ名>/` でアプリにアクセスできるようになる
5. スマホでその URL を開き、共有メニューから「ホーム画面に追加」するとアプリのように使える

### 注意（テンプレートの公開について）

`template/order-template.xlsx` には発行元の会社名・FAX番号が含まれています。
リポジトリを Public にすると、この情報も誰でも閲覧できる状態で公開されます。
非公開にしたい場合は、リポジトリを Private にしてください。ただし GitHub Pages を
Private リポジトリで公開するには GitHub の有料プランが必要な場合があります。

## 技術メモ

- Excel 生成は [ExcelJS](https://github.com/exceljs/exceljs)（MIT License）を使用
  - 新規シートを組み立てるのではなく、テンプレート `.xlsx` を読み込んで該当セルに値を差し込む方式
  - そのため罫線・フォント・列幅・結合セル・印刷設定がそのまま保持される
- 明細は 7〜30 行目（24行）。24件を超える場合は 29 行目（中間の通常書式行）を複製して
  太罫線の最終行（30行目）の手前に行を追加する
- お客様名は A1 セル、定期納品曜日は D1 セル（「定期納品曜日：〇〇」の形で上書き）に転記
- 発注数（E列）・発注日・納品日は空欄のまま出力し、手書き用として残す
- メール送信は Web Share API（`navigator.share`）を使用し、対応していない環境ではファイルダウンロードにフォールバック
  （送信先メールアドレスはアプリでは入力せず、共有先のメールアプリ側で入力する）
- 入力データは `sessionStorage` にのみ保存され、外部送信やアクセス解析は行っていない
- アイコン（icons/icon-192.png, icon-512.png）は見積書アプリと同じものを暫定利用中。必要に応じて差し替え可能

# Piyoyoの配布手順

PiyoyoはGitHub ReleasesへVSIXを添付して配布します。
npmやVisual Studio Marketplaceへの公開登録は不要です。
この手順で使うnpmとnpxは、配布担当者が開発用ツールを実行するためのものです。
Piyoyoを使うために必要なのは、VS CodeとPython、配布されたVSIXです。

## ライセンス

PiyoyoはMIT Licenseで配布します。
`LICENSE`に、著作権表示（`Copyright (c) 2026 latticebold`）とMIT Licenseの全文を収録しています。
VSIXにも`LICENSE`を含めます。

公開先を変える場合は、README、利用ガイド、`package.json`のGitHubリンクを公開先に揃えます。

## 配布前の確認

1. 配布する変更を確認し、説明書の手順と実際の画面が一致していることを確認します。
2. `package.json`のバージョンを確認します。公開済みの番号は再利用せず、次の配布では番号を上げます。
   `CHANGELOG.md`の先頭に、その版の変更点を追記します。
3. 拡張機能の識別子は`local.piyoyo`です。`publisher`と`name`を変えると別の拡張機能になるため、更新時も維持します。
4. 次のチェックをリポジトリのルートで実行します。

```powershell
npm test
npm run check
git diff --check
```

このリポジトリには実行時依存がなく、現状のテストにも`npm install`は不要です。
テストにはPythonとuvが必要です。
バージョンを変えたときは、パッケージのバージョンを検証するテストの期待値も更新します。
`main`へpushすると、GitHub Actionsが同じテストをWindows上で実行します。タグを付ける前に、Actionsが成功していることも確認します。

## VSIXの作成

Node.jsとnpmを導入済みの環境で実行します。
初回のツール取得にはネットワーク接続が必要です。

```powershell
npx --yes @vscode/vsce@3.9.2 package --baseImagesUrl https://github.com/latticebold/Piyoyo/raw/v<バージョン> --baseContentUrl https://github.com/latticebold/Piyoyo/blob/v<バージョン> --out dist/piyoyo-<バージョン>.vsix
```

`dist/piyoyo-<バージョン>.vsix`が生成されます。
`--baseImagesUrl`と`--baseContentUrl`で、READMEの画像（ロゴ）とリンクをその版のタグに固定します。
固定しないと最新の`main`を参照するため、後から画像や文書を変えたときに、古い版の詳細ページの表示が変わってしまいます。
タグは先にGitHubへpushしておきます。
既存の検証用VSIXと混同しないよう、Releaseにはこのファイルだけを添付します。
VSIXはGitの追跡対象外です。

`.vscodeignore`でテスト、開発設定、配布担当者向け資料を除外しています。
利用者向けのREADME、利用ガイド、実行コード、アイコン、ライセンスは含めます。
パッケージ作成時のファイル一覧で、除外対象が混入していないか確認してください。
READMEの相対リンクや画像はvsceがGitHub向けURLへ書き換えるため、同じ文書をGitHubにも反映してから配布します。

## 分離したVS Codeで検証する

普段使う拡張機能と設定から分離するため、作業用フォルダを用意します。
以下はPowerShell用です。

```powershell
$verifyRoot = Join-Path $env:TEMP ('piyoyo-check-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $verifyRoot | Out-Null
$vsixPath = (Resolve-Path '.\dist\piyoyo-<バージョン>.vsix').Path
code --user-data-dir "$verifyRoot\profile" --extensions-dir "$verifyRoot\extensions" --install-extension $vsixPath
code --user-data-dir "$verifyRoot\profile" --extensions-dir "$verifyRoot\extensions" --new-window
```

VSIXのファイル名は配布するバージョンに合わせます。
初回案内を閉じ、利用ガイドの手順で次を確認します。

- Installedの一覧にPiyoyoが表示される。
- `main.py`を保存し、入力`3 5`から出力`8`が得られる。
- エラーやタイムアウト時に日本語の説明を確認でき、`piyoyo.errorDisplayMode`を変えると元のエラーの表示が切り替わる。
- 「検証」タブで入力形式を作り、ストレステストを開始できる。保存すると「計算量」欄に結果が出る。

## スクリーンショットを使わない方針

READMEと利用ガイドには、画面のスクリーンショットを載せません。
画面が変わるたびに撮り直す手間をなくすためです。
操作は、ボタンや欄の名前を使って文章で説明します。
画面の文言を変えたときは、READMEと利用ガイドの文言も合わせて直します。

## GitHub Releaseの作成

1. 検証したコードと文書をコミットしてGitHubへ反映します。
2. リポジトリのReleasesから新しいReleaseを作成します。
3. `v1.0.0`のようにパッケージと一致するタグを選び、検証したコミットを指定します。
4. Release名にバージョンを入れ、変更点、必要環境、利用ガイドへのリンクを記載します。
5. 検証した`piyoyo-<バージョン>.vsix`を添付し、最初は下書きとして保存します。
6. タグ、添付ファイル、説明文を確認して公開します。

利用者にはReleaseの「Assets」からVSIXを選ぶよう案内します。
自動で付く「Source code (zip)」は拡張機能のインストーラーではありません。
更新版も同じ識別子で配布し、利用者には新しいVSIXを再インストールしてもらいます。

リポジトリは公開しているため、Releaseはログインしていない人も閲覧できます。
公開を確認するときは、ログインしていない状態でVSIXをダウンロードできることを確かめます。

# Piyoyo

<p align="center">
  <img src="resources/piyoyo-128.png" alt="Piyoyoのロゴ" width="96">
</p>

<p align="center">
  <a href="https://github.com/latticebold/Piyoyo/releases/latest"><img src="https://img.shields.io/github/v/release/latticebold/Piyoyo?label=%E6%9C%80%E6%96%B0%E7%89%88" alt="最新版"></a>
  <a href="https://github.com/latticebold/Piyoyo/actions/workflows/test.yml"><img src="https://github.com/latticebold/Piyoyo/actions/workflows/test.yml/badge.svg" alt="テスト"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="ライセンス MIT"></a>
</p>

Piyoyoは、競技プログラミングをPythonで始めた人のためのVS Code拡張機能です。
サイドバーのパネルに、次の2つのタブがあります。

- **実行**：保存したPythonファイルに標準入力を渡して実行し、出力、エラー（日本語の説明付き）、実行時間を確かめる。
- **検証**：提出する前に、ランダムな入力で反例を探し（ストレステスト）、計算量から制限時間に間に合うかを見積もる。

## 名前の由来

Piyoyo（ピヨヨ）は、Pythonの入力と出力を試す「Python Input Output Tester」という役割から生まれた名前です。

Python I/Oを縮めた **PYIO** を出発点に、文字を並べ替えて **PIYO** に。
そこへ文字を加え、初心者にも親しみやすい響きの **Piyoyo** にしました。

Pythonや競技プログラミングを始めた人が、入力と出力を気軽に試せる道具を目指しています。

## できること

- 複数行の標準入力を渡して、開いているPythonファイルを実行する。
- Python、Python Launcher、PyPyなどから実行環境を選ぶ。
- Pythonの実行エラーを日本語で説明する。
- 「検証」タブで、問題の入力形式から入力を自動で作り、本番の解と愚直解の出力を比べて反例を探す（ストレステスト）。最大サイズの入力で時間切れや実行時エラーも探す（[検証タブ](docs/user-guide.md#検証タブで反例を探す)）。
- 書いたコードの計算量（`O(N²)`など）を見積もり、入力の上限から制限時間に間に合うか（余裕 / 厳しい / TLE の恐れ）を出す。入力のサイズを変えて実際の時間も測る（[計算量を見積もる](docs/user-guide.md#計算量を見積もる)）。
- キーボードだけで操作する。Pythonファイルで`Ctrl+Enter`（macOSは`Cmd+Enter`）を押すと、保存して実行する。`Alt+I`（macOSは`Option+I`）でエディタとPiyoyoパネル（最後に開いていたタブ）を行き来し、Piyoyoパネルの中では`Shift+←` / `Shift+→`で「実行」「検証」タブを切り替える（文字の入力欄の中では、カーソルが端にあるときだけ切り替わる。標準入力の欄ではいつでも切り替わる）。よく使うキーはパネルの上に常に表示される（[キーボード操作](docs/user-guide.md#キーボード操作)）。

## 動作の仕組み（生成AIは使用しません）

Piyoyoは、拡張機能の**実行時に生成AI（外部のAI APIやローカルLLMなど）を一切利用しません**。
次の機能はすべて、手元のPC上でルールベース（決まった規則と手順）により動作します。

- **エラーの日本語説明**：Pythonの例外の種類とエラー本文を、登録済みの形式・対応表と照合して説明する。
- **入力形式の解析**：問題文のHTMLや貼り付けたテキストから、正規表現などの規則で入力形式を組み立てる。
- **ストレステスト**：入力形式とシード付き乱数から入力を作り、本番の解と愚直解をローカルで実行して出力を比べる。
- **計算量の推定**：Python標準の`ast`モジュールによる静的解析と、入力サイズを変えた手元での実測から見積もる。

通常の実行・検証では外部通信を行いません。外部へアクセスするのは、「検証」タブでAtCoderの公開問題URLを入れて「読み取る」を押したときの1回のページ取得と、PyPy案内のダウンロードページをブラウザで開く操作だけです。
処理の仕組み、外部通信の有無、AtCoderの問題文取得方式、計算量推定の限界の詳細は[技術概要](docs/technical-overview.md)にまとめています。

## 必要なもの

- VS Code 1.90以降。
- Pythonが実行できる環境。PyPyが入っていれば、何も設定しなくてもPyPyで実行します（AtCoderでよく使われ、Pythonより速く動きます）。
- Windowsで動作を確認しています。

macOSとLinuxは未検証です。

## インストール

Piyoyoは、GitHub ReleasesからダウンロードしたVSIXファイルを、VS Codeにインストールして使えます。

1. [Releases](https://github.com/latticebold/Piyoyo/releases) から `piyoyo-*.vsix` をダウンロードします。
2. VS Codeで `Ctrl + Shift + X` を押し、拡張機能ビューを開きます。
3. ビュー上部の `...` から **Install from VSIX...（VSIXからのインストール）** を選びます。
4. ダウンロードしたVSIXファイルを選びます。
5. 再読み込みを求められた場合は、VS Codeを再読み込みします。

`Source code (zip)` や `Source code (tar.gz)` はソースコードのアーカイブです。
インストールには `.vsix` ファイルを使ってください。

最初の実行、Pythonの選び方、検証タブの使い方は[利用ガイド](docs/user-guide.md)を参照してください。
版ごとの変更点は[変更履歴](CHANGELOG.md)にまとめています。
配布担当者は[リリース手順](docs/releasing.md)を参照してください。

### インストール後のVSIXファイル

インストールが完了し、Piyoyoが動くことを確認したら、ダウンロードしたVSIXファイルは削除してかまいません。
拡張機能の本体はVS Code側に保存されるため、元のVSIXファイルを残しておく必要はありません。

### VS Codeの再読み込み

1. 編集中のファイルを保存します。
2. `Ctrl + Shift + P` を押し、コマンドパレットを開きます。
3. `Developer: Reload Window` と入力し、表示されたコマンドを実行します。

## 最短で試す

1. 保存済みの `.py` ファイルを開きます。
2. エディタ右上のPiyoyoアイコン、またはコマンドパレットの `Piyoyo: Open` でPiyoyoを開きます。
3. 「標準入力」にテストデータを入れ、「実行」を押します。
4. 「標準出力」と「実行詳細」を確認します。

「実行」を押すと、開いているPythonファイルを保存してから実行します。
エディタで`Ctrl+Enter`を押しても、保存と実行をまとめて行えます。
この割り当ては、Pythonファイルで通常の「下に行を挿入」の代わりになります。変え方は[利用ガイド](docs/user-guide.md#ctrlenterの割り当てを変える)を参照してください。
標準出力と標準エラーは合計1 MiBまで保持します。
上限を超えた場合は実行を停止し、残りの出力を省略した理由を表示します。

## Piyoyoを開く・表示位置を変える

Pythonファイルを開き、エディタ右上のPiyoyoアイコンを押すと、実行パネルが開きます。
コマンドパレットから `Piyoyo: Open` を実行して開くこともできます。

### Piyoyoだけを右側に表示する

通常、Piyoyoは左側のサイドバーに表示されます。
ファイル一覧を左側に残し、Piyoyoを右側に表示したい場合は、次のように移動します。

1. **表示 → 外観 → セカンダリ サイド バー** を選び、反対側のサイドバーを表示します。
2. `Piyoyo Runner` の見出しを、セカンダリサイドバーへドラッグします。

左側に戻す場合は、見出しを元のサイドバーへドラッグします。

### サイドバー全体を左右に移動する

ファイル一覧なども含めて移動したい場合は、**表示 → 外観 → プライマリ サイド バーを右に移動** を選びます。
戻す場合は、左に移動する項目を選びます。
セカンダリサイドバーは、常にプライマリサイドバーの反対側に表示されます。

## 設定

Piyoyoパネル上部の歯車ボタン（または`Piyoyo Runner`の見出しの歯車アイコン）を押すと、Piyoyoの設定だけを表示した設定画面が開きます。
詳しくは[利用ガイド](docs/user-guide.md#設定を変える)の「設定を変える」を参照してください。

| 設定 | 初期値 | 内容 |
| --- | --- | --- |
| `piyoyo.pythonPath` | 空 | Python実行ファイルのパスです。実行環境で選んだ値を優先し、空の場合は起動できるPyPy（`pypy3`、`pypy`）、`python.defaultInterpreterPath`、OSの標準候補の順に使います。 |
| `piyoyo.timeoutMs` | `2000` | Pythonの最大実行時間をミリ秒で指定します。初期値はAtCoderのABCに合わせた2秒です。 |
| `piyoyo.showPyPyInstallHint` | `true` | PyPyが見つからずPythonで実行したときに、PyPyの入れ方の案内を出します。 |
| `piyoyo.complexity.showInlineHints` | `true` | 計算量の解析結果を、エディタのループの行と関数の行の右端に薄く表示します。 |
| `piyoyo.errorDisplayMode` | `friendly` | Pythonのエラーの表示方法です。`friendly`（やさしい表示）は日本語の説明を表示し、元のエラーは「原文を見る」に折りたたみます。`both`（両方表示）は両方を表示し、`original`（原文表示）は元のエラーとトレースバックを中心に表示します。 |
| `piyoyo.inputFocusShortcut` | `altI` | PythonのエディタとPiyoyoパネルを行き来するキーです。`altI`（`Alt+I`）、`shiftShift`（`Shift`を2回）、`both`（両方）から選びます。 |

## 開発者向け

テストとJavaScriptの構文確認は次のコマンドで実行します。

```powershell
npm test
npm run check
```

テストにはPythonと[uv](https://docs.astral.sh/uv/)が必要です。
`main`へのpushとプルリクエストでは、GitHub Actionsが同じコマンドをWindows上で自動で実行します。結果はGitHubの「Actions」タブで確認できます。

開発のルールは[AGENTS.md](AGENTS.md)、配布の手順は[リリース手順](docs/releasing.md)にあります。
機能ごとの設計や仕様は次の文書にまとめています。

| 文書 | 内容 |
| --- | --- |
| [技術概要](docs/technical-overview.md) | 機能ごとの処理の仕組み、外部通信の有無、AtCoderの問題文取得方式、計算量推定の限界 |
| [検証タブの設計](docs/verify-design.md) | ストレステストと入力の自動生成の仕組み |
| [計算量推定の設計](docs/complexity-design.md) | 静的解析と実測による計算量の見積もり |
| [Pythonエラーの日本語説明の仕様](docs/python-error-explanation-spec.md) | どのエラーをどう説明するか |

## 参考にしたサービス

Piyoyoは、初心者向けのPython開発環境 [PyTry（パイトライ）](https://pro-ktmr.github.io/pytry/) の、入力と実行結果を分けて気軽に試せる体験に着想を得ています。
そのような環境をVS Codeでも使いたいと考え、AIエージェントと一緒に開発しました。

## 開発方針

Piyoyoの本体は、開発時にAIエージェントと一緒に作成しています。
拡張機能の実行時には生成AIを使用しません（詳しくは[技術概要](docs/technical-overview.md)を参照）。

## 今後の予定

今後、コードを挿入する機能を追加する予定です。

## 開発クレジット

この拡張機能は、AIエージェントを使ったVibe Codingで開発しました。

## ライセンス

Piyoyoは、MIT Licenseで提供します。
著作権表示とライセンスの全文は [LICENSE](LICENSE) を参照してください。

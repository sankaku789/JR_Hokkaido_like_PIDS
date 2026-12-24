![JR北海道風 発車標 PIDS 一覧](fig/overview.png)

# JR北海道風 発車標 PIDS

日本語 | [English](README.en.md) | [简体中文](README.cn.md)

JR北海道風のデザインをした発車標を追加します。

- 紺色筐体・3色LED準拠（札幌駅、新札幌駅）
- 紺色筐体・フルカラーLED準拠（恵庭駅、新千歳空港駅）
- ねずみ色筐体・3色LED準拠（手稲駅、苫小牧駅など）
- ねずみ色筐体・フルカラーLED準拠（南千歳駅）

の4タイプを追加します。

また、コンコース向けとホーム向けがあります。

## 依存関係
次のmodが必要です。

- MTR 4 
- Joban Client Mod v2 

## 動作確認済み環境
次の環境でのテストは実施済みです。

- Minecraft1.20.1 + Forge47.4.10

## 使い方

[こちらをご覧ください。](HOWTO.md)

## 注意
- 時刻以外のテキストは文字数が長いと縮小されて表示されます。メッセージ、駅名などが長すぎると表示できても小さいことがありますので、ご注意ください。
- MTR側のカスタムフォントが有効な環境では、PIDS内の文字描画に Minecraft の Unifont を指定します。

## 変更したい場合

`assets/jsblock/joban_custom_resources.json` の各プリセットにある `scriptInput` を編集することで、次の項目を設定できます。

- `backgroundColor`: 背景色の16進RGB値（3色方式: `05051F`、フルカラー方式: `1D2053`）
- `arrivalWarningSeconds`: ホーム版で到着警告を開始する到着前秒数（既定値: `25`。LCD版では使用しません）
- `arrivalWarningBlinkIntervalMs`: ホーム版の到着警告の点滅間隔（ミリ秒。既定値: `700`。LCD版では使用しません）
- `languageSwitchIntervalMs`: `|` 区切りの多言語表示を切り替える間隔（ミリ秒。既定値: `5000`）
- `messageMarqueeSecondsPerCharacter`: 長文メッセージのスクロール速度を決める1文字幅あたりの秒数（既定値: `0.33`。小さいほど速くなります）
- `arrivalWarningText`: ホーム版の到着警告の文章（既定値: `列車がまいります。`。LCD版では使用しません）
- `outOfServiceText`: 回送列車の表示。`|` 区切りで多言語表示できます（既定値: `回送|Out Of Service`）
- `directionText`: PIDS側でメッセージが未入力の場合の上段案内（既定値: `発車ご案内 Train Infomation`）
- `noTrainText`: 列車がない場合の表示（既定値: `調整中`）

編集後は `F3 + T` で再読み込みしてください。

## ライセンス
本リソースパック（作者が作成・改変した部分）は、CC BY-NC-SA 4.0にて配布されます（[LICENSE](LICENSE) 参照）。

同梱している第三者フォントは CC BY-NC-SA 4.0 の対象外であり、それぞれの権利者の条件に従います（詳細は [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt) を参照してください）。

- **JFドットAyuゴシック20**（`assets/jsblock/fonts/jf_dot_ayu_20.ttf`）
  - 原版: Ayu ビットマップフォント（After X-TT Project） / TrueTypeフォント化・頒布: 自家製フォント工房
  - ライセンス: パブリックドメイン（利用・改変・再配布自由 / http://jikasei.me/font/jf-dotfont/）
- **KHドット日比谷24**（`assets/jsblock/fonts/kh_dot_hibiya_24.ttf`）
  - 著作権表示: Copyright (c) Keitarou Hiraki, Font Silo. 1990-2015（平木敬太郎） / TrueTypeフォント化・頒布: 自家製フォント工房
  - ライセンス: SIL Open Font License 1.1（[kh_dot_hibiya_24-ofl.txt](assets/jsblock/fonts/kh_dot_hibiya_24-ofl.txt) / http://jikasei.me/font/kh-dotfont/）

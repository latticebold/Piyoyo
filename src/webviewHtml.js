'use strict';

const crypto = require('node:crypto');
const {
  DEFAULT_ERROR_DISPLAY_MODE,
  getErrorPresentation,
  normalizeErrorDisplayMode
} = require('./errorDisplayMode');
const {
  DEFAULT_INPUT_FOCUS_SHORTCUT,
  SHIFT_DOUBLE_TAP_INTERVAL_MS,
  createShiftDoubleTapDetector,
  getNextIndex,
  getTextFieldEdgeWorkspaceTarget,
  getWorkspaceShortcutLabels,
  getWorkspaceShortcutTarget,
  isImeComposing,
  isInputFocusShortcut,
  isRunShortcut,
  isTextEntryTarget,
  normalizeInputFocusShortcut
} = require('./keyboardShortcuts');
const { VERIFY_MARKUP, VERIFY_STYLES, initVerifyWorkspace } = require('./verify/verifyWebview');
const { COMPLEXITY_STYLES, initComplexitySection } = require('./complexity/complexityWebview');

function getStdinPlaceholder(shortcutLabel) {
  return `ここに複数行の入力を貼り付け（${shortcutLabel} でエディタと行き来）`;
}

function getStdinTitle(shortcutLabel) {
  return `${shortcutLabel} でPythonのエディタと行き来できます`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getNonce() {
  return crypto.randomBytes(16).toString('hex');
}

function scriptJson(value) {
  return JSON.stringify(String(value))
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function renderErrorField(mode) {
  const explanationLabel = '<span class="fileLabel toneError">エラーの説明</span>';
  const explanationBox = '<pre id="errorExplanation" class="outputBox stderrBox"></pre>';
  const originalBox = '<pre id="stderr" class="outputBox stderrBox"></pre>';
  const originalSection = '<div id="originalErrorSection" class="outputField">'
    + '<span class="fileLabel toneError">Pythonの原文（エラーとトレースバック）</span>'
    + originalBox
    + '</div>';

  let body;
  if (mode === 'original') {
    body = originalSection
      + '<details id="errorExplanationDetails" class="errorDetails"><summary>日本語の説明を見る</summary>'
      + explanationBox
      + '</details>';
  } else if (mode === 'both') {
    body = explanationLabel + explanationBox + originalSection;
  } else {
    body = explanationLabel + explanationBox
      + '<details id="originalErrorDetails" class="errorDetails"><summary>原文を見る</summary>'
      + originalBox
      + '</details>';
  }
  body += '<button type="button" class="settingsLink" data-open-settings title="Piyoyoの設定を開く">エラーの表示方法を設定で変える</button>';
  return `<div id="stderrField" class="outputField" data-error-display-mode="${escapeHtml(mode)}" hidden>${body}</div>`;
}

function getWebviewHtml({
  brandName = 'Piyoyo',
  savedPythonPath = '',
  errorDisplayMode = DEFAULT_ERROR_DISPLAY_MODE,
  runShortcutLabel = 'Ctrl+Enter',
  inputFocusShortcut = { mode: DEFAULT_INPUT_FOCUS_SHORTCUT, label: 'Alt+I' },
  platform = '',
  workspaceShortcutLabels = getWorkspaceShortcutLabels(platform)
} = {}) {
  const nonce = getNonce();
  const runTabShortcut = escapeHtml(workspaceShortcutLabels.runAlias);
  const verifyTabShortcut = escapeHtml(workspaceShortcutLabels.verifyAlias);
  const tabSwitchLabel = escapeHtml(workspaceShortcutLabels.switch);
  // Inside text fields Shift+Arrow only switches at the caret edge, except in stdin
  // (getTextFieldEdgeWorkspaceTarget).
  const tabTitleSuffix = `。${tabSwitchLabel}で隣のタブへ移ります。文字の入力欄の中では、文字を選んでおらずカーソルが端にあるときに切り替わります`
    + '（標準入力の欄ではいつでも切り替わります）';
  const tabSwitchHelp = 'Shift+←→でタブを切り替えます。文字の入力欄の中では、文字を選んでいないときに、'
    + 'カーソルが左端ならShift+←、右端ならShift+→で切り替わります。それ以外は文字の選択になります。'
    + '標準入力の欄では、カーソルの位置にかかわらずShift+←→で切り替わります。Escでタブへ移動することもできます';
  const inputFocusMode = normalizeInputFocusShortcut(inputFocusShortcut && inputFocusShortcut.mode);
  const inputFocusLabel = String((inputFocusShortcut && inputFocusShortcut.label) || 'Alt+I');
  const escapedRunShortcutLabel = escapeHtml(runShortcutLabel);
  const isMacShortcut = runShortcutLabel.startsWith('Cmd');
  const modifierAria = isMacShortcut ? 'Meta' : 'Control';
  const runShortcutAria = `${modifierAria}+Enter`;
  const resolvedErrorDisplayMode = normalizeErrorDisplayMode(errorDisplayMode);
  const escapedBrandName = escapeHtml(brandName);
  const initialPythonPathJson = scriptJson(savedPythonPath);

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'; connect-src 'none'; img-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
  <title>${escapedBrandName}</title>
  <style nonce="${nonce}">
    :root {
      color-scheme: dark;
      --piyoyo-bg: #090909;
      --piyoyo-surface: #141414;
      --piyoyo-raised: #1c1c1c;
      --piyoyo-text: #f7f7f5;
      --piyoyo-muted: #c5c5c5;
      --piyoyo-line: #333333;
      --piyoyo-yellow: #ffd84d;
      --piyoyo-orange: #ff9d45;
      --piyoyo-red: #ff6b6b;
      --piyoyo-action-red: #c43b32;
    }

    html,
    body {
      height: 100%;
    }

    body {
      /* Local theme adapter: never changes the user's workbench theme.
         Body scope takes precedence over VS Code's inherited theme variables. */
      --vscode-foreground: var(--piyoyo-text);
      --vscode-editor-foreground: var(--piyoyo-text);
      --vscode-editor-background: var(--piyoyo-bg);
      --vscode-sideBar-background: var(--piyoyo-bg);
      --vscode-editorWidget-background: var(--piyoyo-surface);
      --vscode-descriptionForeground: var(--piyoyo-muted);
      --vscode-panel-border: var(--piyoyo-line);
      --vscode-input-border: var(--piyoyo-line);
      --vscode-input-foreground: var(--piyoyo-text);
      --vscode-input-background: var(--piyoyo-bg);
      --vscode-focusBorder: var(--piyoyo-orange);
      --vscode-list-hoverBackground: var(--piyoyo-raised);
      --vscode-list-activeSelectionBackground: #261b10;
      --vscode-toolbar-hoverBackground: var(--piyoyo-raised);
      --vscode-errorForeground: var(--piyoyo-red);
      --vscode-disabledForeground: var(--piyoyo-muted);
      --vscode-charts-green: var(--piyoyo-yellow);
      --vscode-charts-yellow: var(--piyoyo-yellow);
      --vscode-charts-blue: var(--piyoyo-orange);
      --vscode-charts-purple: var(--piyoyo-text);
      --vscode-symbolIcon-fileForeground: var(--piyoyo-muted);
      --vscode-symbolIcon-keywordForeground: var(--piyoyo-orange);
      box-sizing: border-box;
      margin: 0;
      padding: 10px;
      overflow: hidden;
      color: var(--vscode-foreground);
      background: var(--vscode-editor-background);
      font-family: var(--vscode-font-family, "Segoe UI", "Yu Gothic UI", sans-serif);
      --piyoyo-font-base: max(13px, var(--vscode-font-size, 13px));
      --piyoyo-font-small: max(12px, calc(var(--piyoyo-font-base) - 1px));
      font-size: var(--piyoyo-font-base);
      line-height: 1.5;
      --vscode-editor-font-family: "Cascadia Code", Consolas, monospace;
      --vscode-editor-font-size: 13px;
      scrollbar-color: var(--piyoyo-line) transparent;
    }

    .runner {
      display: grid;
      grid-template-rows: auto auto minmax(0, 1fr);
      gap: 8px;
      height: 100%;
      max-width: 720px;
    }

    .shortcutHintBar {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 12px;
      margin: 0 0 -4px;
      padding: 0 2px;
      color: var(--vscode-descriptionForeground);
      font-size: var(--piyoyo-font-small);
      line-height: 1.4;
    }

    .shortcutHintItem {
      white-space: nowrap;
    }

    .shortcutHintItem kbd {
      color: var(--piyoyo-text);
      font: inherit;
      font-weight: 600;
    }

    .workspaceHeader {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 4px;
      border-bottom: 1px solid var(--piyoyo-line);
    }

    .workspaceTabs {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }

    .settingsButton {
      display: inline-grid;
      place-items: center;
      width: 30px;
      height: 30px;
      padding: 0;
      border-color: transparent;
      color: var(--piyoyo-muted);
      background: transparent;
    }

    .settingsButton:hover {
      color: var(--piyoyo-text);
      background: var(--vscode-toolbar-hoverBackground);
    }

    .settingsButton svg {
      width: 16px;
      height: 16px;
    }

    .settingsLink {
      justify-self: start;
      padding: 0;
      border: 0;
      color: var(--piyoyo-orange);
      background: transparent;
      font-size: var(--piyoyo-font-small);
      text-decoration: underline;
    }

    .settingsLink:hover {
      color: var(--piyoyo-yellow);
      background: transparent;
    }

    .workspaceTab {
      min-width: 0;
      min-height: 38px;
      position: relative;
      border-color: transparent;
      color: var(--piyoyo-muted);
      background: transparent;
      font-size: 13px;
      font-weight: 600;
    }

    .workspaceTab:hover {
      background: var(--vscode-toolbar-hoverBackground);
    }

    .workspaceTab[aria-selected="true"] {
      color: var(--piyoyo-yellow);
      background: transparent;
    }

    .workspaceTab[aria-selected="true"]::after {
      content: '';
      position: absolute;
      inset: auto 8px -1px;
      height: 3px;
      border-radius: 3px 3px 0 0;
      background: var(--piyoyo-yellow);
    }

    .workspacePanel {
      display: grid;
      gap: 10px;
      min-height: 0;
      overflow-y: auto;
    }

    #runWorkspace {
      align-content: start;
      grid-auto-rows: max-content;
    }

    [hidden] {
      display: none !important;
    }

    .fileLabel {
      color: var(--vscode-descriptionForeground);
      font-size: var(--piyoyo-font-small);
      letter-spacing: 0;
    }

    .ioLabel {
      color: var(--piyoyo-text);
      font-size: 16px;
      font-weight: 650;
    }

    .runSection {
      display: grid;
      gap: 8px;
      padding-top: 10px;
      border-top: 1px solid var(--piyoyo-line);
    }

    .runSectionHeader {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }

    .runSectionHeader h2 {
      margin: 0;
      color: var(--piyoyo-text);
      font-size: 14px;
      font-weight: 650;
    }

    .runSectionBody {
      display: grid;
      gap: 6px;
      padding: 0 2px 10px;
    }

    .summaryValue {
      min-width: 0;
      max-width: 65%;
      overflow: hidden;
      color: var(--vscode-foreground);
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 500;
    }

    .detailGrid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(108px, 1fr));
      gap: 8px 12px;
    }

    .detailItem {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: baseline;
      gap: 4px;
      min-width: 0;
    }

    .detailKey {
      color: var(--vscode-descriptionForeground);
      font-size: 12px;
    }

    .detailValue {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: normal;
      overflow-wrap: anywhere;
      font-size: 12px;
      font-weight: 600;
    }

    .toneState {
      color: var(--vscode-charts-green, #89d185);
    }

    .toneExit {
      color: var(--vscode-charts-yellow, #cca700);
    }

    .toneTime {
      color: var(--vscode-charts-blue, #3794ff);
    }

    .tonePython {
      color: var(--vscode-charts-purple, #b180d7);
    }

    .toneVersion {
      color: var(--piyoyo-orange);
    }

    .tonePath {
      color: var(--vscode-symbolIcon-fileForeground, var(--vscode-foreground));
    }

    .toneLauncher {
      color: var(--vscode-symbolIcon-keywordForeground, var(--vscode-foreground));
    }

    .toneMuted {
      color: var(--vscode-descriptionForeground);
    }

    .toneError {
      color: var(--vscode-errorForeground);
    }

    button {
      border: 1px solid var(--vscode-button-border, transparent);
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
      border-radius: 7px;
      padding: 8px 12px;
      font: inherit;
      cursor: pointer;
      transition: background 120ms ease, color 120ms ease;
    }

    button:hover {
      background: var(--vscode-button-hoverBackground);
    }

    button:disabled {
      cursor: default;
      opacity: 0.65;
    }

    button:focus-visible,
    summary:focus-visible,
    select:focus-visible,
    input:focus-visible,
    textarea:focus-visible {
      outline: 1px solid var(--vscode-focusBorder);
      outline-offset: 1px;
    }

    .primaryRun {
      width: 100%;
      min-height: 28px;
      padding: 3px 12px;
      color: var(--piyoyo-text);
      background: var(--piyoyo-action-red);
      font-size: 13px;
      font-weight: 600;
    }

    .shortcutHint {
      margin-left: 6px;
      font-weight: 400;
      opacity: 0.75;
    }

    .primaryRun:hover {
      background: #b6352d;
    }

    select,
    input {
      box-sizing: border-box;
      width: 100%;
      border: 1px solid var(--vscode-input-border, var(--vscode-panel-border));
      border-radius: 6px;
      color: var(--vscode-input-foreground);
      background: var(--vscode-input-background);
      padding: 5px 8px;
      font: inherit;
      text-transform: none;
    }

    option:disabled {
      color: var(--vscode-disabledForeground);
    }

    input:disabled {
      display: none;
    }

    label {
      display: grid;
      gap: 6px;
      color: var(--vscode-descriptionForeground);
      font-size: var(--piyoyo-font-small);
      font-weight: 600;
      letter-spacing: 0;
    }

    textarea,
    pre {
      box-sizing: border-box;
      width: 100%;
      border: 1px solid var(--vscode-input-border, var(--vscode-panel-border));
      border-radius: 4px;
      color: var(--vscode-input-foreground);
      background: var(--vscode-input-background);
      font-family: var(--vscode-editor-font-family);
      font-size: var(--vscode-editor-font-size);
      line-height: 1.45;
      text-transform: none;
    }

    textarea {
      min-height: 112px;
      resize: vertical;
      padding: 8px;
    }

    .outputSection,
    .outputField {
      display: grid;
      gap: 6px;
    }

    pre {
      min-height: 96px;
      max-height: 320px;
      margin: 0;
      overflow: auto;
      padding: 8px;
      white-space: pre-wrap;
      word-break: break-word;
    }

    pre:empty::before {
      color: var(--vscode-descriptionForeground);
      content: attr(data-placeholder);
    }

    .stdinBox {
      color: var(--piyoyo-bg);
      background: var(--piyoyo-text);
      border-color: var(--piyoyo-text);
      caret-color: var(--piyoyo-bg);
    }

    .stdinBox::placeholder {
      color: #505050;
      opacity: 1;
    }

    .outputBox {
      color: var(--vscode-editor-foreground);
    }

    .stdoutBox {
      color: var(--piyoyo-bg);
      background: var(--piyoyo-yellow);
      border-color: var(--piyoyo-yellow);
    }

    .stdoutBox:empty::before {
      color: #514516;
    }

    .stderrBox {
      color: var(--piyoyo-red);
      background: #251112;
      border-color: #994547;
    }

    .errorDetails {
      display: grid;
      gap: 6px;
    }

    .errorDetails > summary {
      color: var(--vscode-descriptionForeground);
      font-size: var(--piyoyo-font-small);
      cursor: pointer;
    }

    @media (max-height: 560px) {
      body { padding: 10px; }
      .runner { gap: 8px; }
    }

${VERIFY_STYLES}
${COMPLEXITY_STYLES}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { transition: none !important; }
    }

    @media (forced-colors: active) {
      .workspaceTab[aria-selected="true"] {
        outline: 2px solid Highlight;
        outline-offset: -2px;
      }
    }

  </style>
</head>
<body>
  <main class="runner">
    <div class="shortcutHintBar" aria-label="主なショートカット">
      <span class="shortcutHintItem"><kbd id="inputFocusHintKey">${escapeHtml(inputFocusLabel)}</kbd>: エディタ⇄パネル</span>
      <span class="shortcutHintItem" title="${tabSwitchHelp}"><kbd>${tabSwitchLabel}</kbd>: タブ切替</span>
      <span class="shortcutHintItem"><kbd>${escapedRunShortcutLabel}</kbd>: 保存して実行</span>
    </div>
    <div class="workspaceHeader">
      <nav class="workspaceTabs" role="tablist" aria-label="Piyoyoの機能">
        <button id="runWorkspaceTab" class="workspaceTab" type="button" role="tab" aria-selected="true" aria-controls="runWorkspace" tabindex="0" data-workspace="run" title="実行 (${runTabShortcut})${tabTitleSuffix}" aria-keyshortcuts="Alt+1">実行</button>
        <button id="verifyWorkspaceTab" class="workspaceTab" type="button" role="tab" aria-selected="false" aria-controls="verifyWorkspace" tabindex="-1" data-workspace="verify" title="検証 (${verifyTabShortcut})${tabTitleSuffix}" aria-keyshortcuts="Alt+2">検証</button>
      </nav>
      <button id="openSettingsButton" class="settingsButton" type="button" data-open-settings aria-label="Piyoyoの設定を開く" title="Piyoyoの設定を開く"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="8" cy="8" r="4.6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></button>
    </div>

    <section id="runWorkspace" class="workspacePanel" role="tabpanel" aria-labelledby="runWorkspaceTab" data-workspace-panel="run">
      <button id="runButton" class="primaryRun" type="button" title="実行 (${escapedRunShortcutLabel} で保存して実行)" aria-keyshortcuts="${runShortcutAria}">実行<span class="shortcutHint">(${escapedRunShortcutLabel})</span></button>

      <label class="ioLabel">
        標準入力
        <textarea id="stdin" class="stdinBox" spellcheck="false" placeholder="${escapeHtml(getStdinPlaceholder(inputFocusLabel))}" title="${escapeHtml(getStdinTitle(inputFocusLabel))}"></textarea>
      </label>

      <section class="outputSection" aria-label="実行結果">
        <span class="ioLabel">標準出力</span>
        <pre id="stdout" class="outputBox stdoutBox" data-placeholder="実行結果がここに表示されます"></pre>
        ${renderErrorField(resolvedErrorDisplayMode)}
      </section>

      <section id="runDetails" class="runDetails runSection" aria-labelledby="runDetailsHeading">
        <div class="runSectionHeader">
          <h2 id="runDetailsHeading">実行詳細</h2>
          <span id="status" class="summaryValue toneState" role="status">待機</span>
        </div>
        <div class="runSectionBody">
          <div class="detailGrid">
            <div class="detailItem">
              <span class="detailKey">終了</span>
              <span id="exitCode" class="detailValue toneExit"></span>
            </div>
            <div class="detailItem">
              <span class="detailKey">時間</span>
              <span id="elapsed" class="detailValue toneTime"></span>
            </div>
            <div class="detailItem">
              <span class="detailKey">実装</span>
              <span id="runtimeImplementation" class="detailValue tonePython">未実行</span>
            </div>
            <div class="detailItem">
              <span class="detailKey">版</span>
              <span id="runtimeVersion" class="detailValue toneVersion"></span>
            </div>
            <div class="detailItem">
              <span class="detailKey">exe</span>
              <span id="runtimeExecutable" class="detailValue tonePath"></span>
            </div>
            <div class="detailItem">
              <span class="detailKey">起動</span>
              <span id="runtimeLauncher" class="detailValue toneLauncher"></span>
            </div>
          </div>
        </div>
      </section>

      <section class="launcher runSection" aria-labelledby="launcherHeading">
        <div class="runSectionHeader">
          <h2 id="launcherHeading">実行環境</h2>
          <span id="launcherSummary" class="summaryValue">設定値</span>
        </div>
        <div class="runSectionBody">
          <select id="pythonLauncherSelect" aria-label="Python実行環境" title="この実行だけに使う Python 起動設定">
            <option value="">設定値を使う</option>
            <option value="python">python</option>
            <option value="py">py</option>
            <option value="python3">python3</option>
            <option value="pypy">pypy</option>
            <option value="pypy3">pypy3</option>
            <option value="__custom__">カスタム...</option>
          </select>
          <input id="customPythonPath" type="text" aria-label="カスタムPythonパス" placeholder="例: C:\\Python\\python.exe" disabled>
          <span class="fileLabel" id="launcherProbeStatus">起動時に Python 候補を判定中...</span>
          <button type="button" class="settingsLink" data-open-settings title="Piyoyoの設定を開く">「設定値」と制限時間を設定で変える</button>
        </div>
      </section>
    </section>

    <section id="verifyWorkspace" class="workspacePanel verifyWorkspace" role="tabpanel" aria-labelledby="verifyWorkspaceTab" data-workspace-panel="verify" hidden>${VERIFY_MARKUP}    </section>
  </main>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const viewState = vscode.getState() || {};
    const initialPythonPath = ${initialPythonPathJson};
    const runButton = document.getElementById('runButton');
    const stdin = document.getElementById('stdin');
    const status = document.getElementById('status');
    const exitCode = document.getElementById('exitCode');
    const elapsed = document.getElementById('elapsed');
    const stdout = document.getElementById('stdout');
    const stderr = document.getElementById('stderr');
    const errorExplanation = document.getElementById('errorExplanation');
    const stderrField = document.getElementById('stderrField');
    const errorDisplayMode = stderrField.dataset.errorDisplayMode;
    const originalErrorDetails = document.getElementById('originalErrorDetails');
    const originalErrorContainer = originalErrorDetails || document.getElementById('originalErrorSection');
    const errorExplanationDetails = document.getElementById('errorExplanationDetails');
    ${getErrorPresentation.toString()}
    ${isImeComposing.toString()}
    ${isRunShortcut.toString()}
    ${getNextIndex.toString()}
    ${isInputFocusShortcut.toString()}
    ${getWorkspaceShortcutTarget.toString()}
    ${getTextFieldEdgeWorkspaceTarget.toString()}
    ${isTextEntryTarget.toString()}
    ${createShiftDoubleTapDetector.toString()}
    ${getStdinPlaceholder.toString()}
    ${getStdinTitle.toString()}
    ${initVerifyWorkspace.toString()}
    ${initComplexitySection.toString()}
    let inputFocusMode = ${scriptJson(inputFocusMode)};
    const inputFocusHintKey = document.getElementById('inputFocusHintKey');
    const shiftDoubleTap = createShiftDoubleTapDetector(${SHIFT_DOUBLE_TAP_INTERVAL_MS});
    const runtimeImplementation = document.getElementById('runtimeImplementation');
    const runtimeVersion = document.getElementById('runtimeVersion');
    const runtimeExecutable = document.getElementById('runtimeExecutable');
    const runtimeLauncher = document.getElementById('runtimeLauncher');
    const pythonLauncherSelect = document.getElementById('pythonLauncherSelect');
    const customPythonPath = document.getElementById('customPythonPath');
    const launcherProbeStatus = document.getElementById('launcherProbeStatus');
    const launcherSummary = document.getElementById('launcherSummary');
    const workspaceTabs = document.querySelectorAll('[data-workspace]');
    const workspacePanels = document.querySelectorAll('[data-workspace-panel]');

    function saveViewState(values) {
      Object.assign(viewState, values);
      vscode.setState(viewState);
    }

    const lastFocusedInWorkspace = {};
    workspacePanels.forEach((panel) => {
      panel.addEventListener('focusin', (event) => {
        lastFocusedInWorkspace[panel.dataset.workspacePanel] = event.target;
      });
    });

    function canRestoreFocus(element) {
      return Boolean(element && element.isConnected && !element.disabled
        && element.getClientRects().length > 0);
    }

    function getDefaultWorkspaceFocusTarget(workspace) {
      if (workspace === 'verify') {
        return document.getElementById('verifyProblemUrl');
      }
      return stdin;
    }

    // avoidTextEntry falls back to the workspace's tab instead of a text field.
    function getWorkspaceFocusTarget(workspace, { avoidTextEntry = false } = {}) {
      const remembered = lastFocusedInWorkspace[workspace];
      const target = canRestoreFocus(remembered) ? remembered : getDefaultWorkspaceFocusTarget(workspace);
      if (avoidTextEntry && isTextEntryTarget(target)) {
        return Array.from(workspaceTabs).find((tab) => tab.dataset.workspace === workspace) || target;
      }
      return target;
    }

    // focusPanel moves focus into the shown panel. Otherwise focus only moves when it
    // would be lost inside the panel being hidden.
    function setWorkspace(workspace, { focusPanel = false, avoidTextEntry = false } = {}) {
      const activeElement = document.activeElement;
      // An unfocused webview still reports its last activeElement; never steal focus then.
      const focusWillBeHidden = document.hasFocus() && Array.from(workspacePanels).some(
        (panel) => panel.dataset.workspacePanel !== workspace && panel.contains(activeElement)
      );
      workspaceTabs.forEach((tab) => {
        const isSelected = tab.dataset.workspace === workspace;
        tab.setAttribute('aria-selected', String(isSelected));
        tab.tabIndex = isSelected ? 0 : -1;
      });
      workspacePanels.forEach((panel) => {
        panel.hidden = panel.dataset.workspacePanel !== workspace;
      });
      saveViewState({ workspace });
      if (focusPanel || focusWillBeHidden) {
        getWorkspaceFocusTarget(workspace, { avoidTextEntry }).focus();
      }
    }

    function formatElapsed(value) {
      if (typeof value !== 'number' || Number.isNaN(value)) {
        return '';
      }

      if (value < 1000) {
        return value.toFixed(1) + ' ms';
      }

      return (value / 1000).toFixed(3) + ' s';
    }

    function updateRuntime(runtime) {
      const safeRuntime = runtime || {};

      runtimeImplementation.textContent = safeRuntime.implementation || '不明';
      runtimeVersion.textContent = safeRuntime.version || (safeRuntime.errorMessage ? '取得できません' : '');
      runtimeExecutable.textContent = safeRuntime.executable || '';
      runtimeExecutable.title = safeRuntime.executable || '';
      runtimeLauncher.textContent = safeRuntime.launcher || '';
      runtimeLauncher.title = safeRuntime.launcher || '';
    }

    function updateCustomPythonPathState() {
      customPythonPath.disabled = pythonLauncherSelect.value !== '__custom__';
      const selectedPythonPath = getSelectedPythonPath();
      launcherSummary.textContent = selectedPythonPath
        || (pythonLauncherSelect.value === '__custom__' ? 'カスタム' : '設定値');
      launcherSummary.title = selectedPythonPath;
    }

    function applySavedPythonPath(value) {
      const pythonPath = typeof value === 'string' ? value.trim() : '';
      const option = Array.from(pythonLauncherSelect.options).find((item) => item.value === pythonPath);

      if (!pythonPath) {
        pythonLauncherSelect.value = '';
        customPythonPath.value = '';
      } else if (option && pythonPath !== '__custom__') {
        pythonLauncherSelect.value = pythonPath;
        customPythonPath.value = '';
      } else {
        pythonLauncherSelect.value = '__custom__';
        customPythonPath.value = pythonPath;
      }

      updateCustomPythonPathState();
    }

    function getSelectedPythonPath() {
      if (pythonLauncherSelect.value === '__custom__') {
        return customPythonPath.value.trim();
      }

      return pythonLauncherSelect.value;
    }

    function savePythonPathPreference() {
      vscode.postMessage({
        type: 'savePythonPath',
        pythonPath: getSelectedPythonPath()
      });
    }

    function updateLauncherAvailability(launchers) {
      const availabilityByLauncher = new Map(
        (Array.isArray(launchers) ? launchers : []).map((launcher) => [launcher.launcher, launcher])
      );
      let availableCount = 0;

      Array.from(pythonLauncherSelect.options).forEach((option) => {
        if (!option.value || option.value === '__custom__') {
          return;
        }

        const info = availabilityByLauncher.get(option.value);
        option.textContent = option.value;
        option.title = '';

        if (!info) {
          option.disabled = false;
          return;
        }

        option.disabled = !info.available;
        if (info.available) {
          availableCount += 1;
          option.title = info.version || option.value;
          return;
        }

        option.textContent = option.value + ' (未検出)';
        option.title = info.errorMessage || '見つかりませんでした';
      });

      if (pythonLauncherSelect.selectedOptions[0]?.disabled) {
        pythonLauncherSelect.value = '';
      }

      launcherProbeStatus.textContent = '起動時に判定: 利用可能 ' + availableCount + ' / ' + availabilityByLauncher.size;
      updateCustomPythonPathState();
    }

    pythonLauncherSelect.addEventListener('change', () => {
      updateCustomPythonPathState();
      savePythonPathPreference();
    });
    customPythonPath.addEventListener('input', () => {
      updateCustomPythonPathState();
      savePythonPathPreference();
    });
    applySavedPythonPath(initialPythonPath);

    workspaceTabs.forEach((tab) => {
      tab.addEventListener('click', () => setWorkspace(tab.dataset.workspace));
      tab.addEventListener('keydown', (event) => {
        const tabs = Array.from(workspaceTabs);
        const nextIndex = getNextIndex(tabs.indexOf(tab), tabs.length, event.key, 'horizontal');
        if (nextIndex < 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
          return;
        }
        event.preventDefault();
        setWorkspace(tabs[nextIndex].dataset.workspace);
        tabs[nextIndex].focus();
      });
    });
    document.querySelectorAll('[data-open-settings]').forEach((button) => {
      button.addEventListener('click', () => vscode.postMessage({ type: 'openSettings' }));
    });
    setWorkspace(viewState.workspace === 'verify' ? 'verify' : 'run');

    // saveFirst asks the extension to save the active Python file before running.
    function startRun({ saveFirst = false } = {}) {
      if (runButton.disabled) {
        return;
      }
      setWorkspace('run');
      const selectedPythonPath = getSelectedPythonPath();
      runButton.disabled = true;
      status.textContent = '実行中';
      status.className = 'summaryValue toneState';
      exitCode.textContent = '';
      exitCode.className = 'detailValue toneExit';
      elapsed.textContent = '';
      stdout.textContent = '';
      errorExplanation.textContent = '';
      stderr.textContent = '';
      stderrField.hidden = true;
      savePythonPathPreference();
      vscode.postMessage({
        type: 'run',
        input: stdin.value,
        pythonPath: selectedPythonPath,
        saveFirst
      });
    }

    runButton.addEventListener('click', () => startRun({ saveFirst: true }));
    // Esc leaves the stdin box for the run tab.
    stdin.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || isImeComposing(event)
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      event.preventDefault();
      document.getElementById('runWorkspaceTab').focus();
    });

    function allowsAltI() {
      return inputFocusMode !== 'shiftShift';
    }
    function allowsShiftShift() {
      return inputFocusMode !== 'altI';
    }
    // Returns to the tab that was last open; the run tab always lands on stdin.
    function focusLastWorkspace() {
      if (viewState.workspace === 'verify') {
        setWorkspace(viewState.workspace, { focusPanel: true });
        return;
      }
      setWorkspace('run');
      stdin.focus();
    }
    function postFocusState() {
      vscode.postMessage({ type: 'focusState', focused: document.hasFocus() });
    }
    window.addEventListener('focus', postFocusState);
    window.addEventListener('blur', postFocusState);
    // Capture phase so keys stopped by inner handlers still break a Shift double tap.
    document.addEventListener('keydown', (event) => {
      shiftDoubleTap.handleKeyDown(event);
    }, true);
    document.addEventListener('keyup', (event) => {
      if (shiftDoubleTap.handleKeyUp(event, event.timeStamp) && allowsShiftShift()) {
        vscode.postMessage({ type: 'focusEditor' });
      }
    }, true);

    document.addEventListener('keydown', (event) => {
      if (allowsAltI() && isInputFocusShortcut(event)) {
        // The key is still forwarded to VS Code; both paths only ever target the editor.
        event.preventDefault();
        vscode.postMessage({ type: 'focusEditor' });
        return;
      }
      const inTextField = isTextEntryTarget(event.target);
      const shortcutWorkspace = getWorkspaceShortcutTarget(event, {
        allowArrows: !inTextField,
        currentWorkspace: viewState.workspace
      })
        || (inTextField
          ? getTextFieldEdgeWorkspaceTarget(event, event.target, viewState.workspace, { anywhere: event.target === stdin })
          : '');
      if (shortcutWorkspace) {
        // Let it bubble: VS Code must still see the Alt key combo (see Alt+I).
        event.preventDefault();
        // Shift+Arrow must stay usable after the switch, so it never lands in a text field.
        setWorkspace(shortcutWorkspace, { focusPanel: true, avoidTextEntry: event.shiftKey });
        return;
      }
      if (isRunShortcut(event)) {
        event.preventDefault();
        startRun({ saveFirst: true });
        return;
      }
    });
    window.addEventListener('message', (event) => {
      const message = event.data;

      if (message.type === 'launcherProbeStatus') {
        launcherProbeStatus.textContent = message.message;
        return;
      }

      if (message.type === 'launcherAvailability') {
        updateLauncherAvailability(message.launchers);
        return;
      }

      if (message.type === 'requestRun') {
        startRun();
        return;
      }

      if (message.type === 'focusStdin') {
        focusLastWorkspace();
        return;
      }

      if (message.type === 'inputFocusShortcut') {
        inputFocusMode = message.mode;
        stdin.placeholder = getStdinPlaceholder(message.label);
        stdin.title = getStdinTitle(message.label);
        inputFocusHintKey.textContent = message.label;
        return;
      }

      if (message.type === 'notice') {
        status.textContent = message.message;
        status.className = 'summaryValue toneError';
        return;
      }

      if (message.type !== 'result') {
        return;
      }

      runButton.disabled = false;
      stdout.textContent = message.stdout || '';
      const failed = Boolean(message.errorMessage || message.timedOut
        || (typeof message.exitCode === 'number' && message.exitCode !== 0));
      errorExplanation.textContent = message.errorExplanation
        || (failed ? '実行中にエラーが発生しました。コードと入力を確認してください。'
          : message.stderr ? '実行は完了しましたが、Pythonが注意事項を出力しました。' : '');
      stderr.textContent = [message.errorMessage, message.stderr].filter(Boolean).join('\\n');
      const errorPresentation = getErrorPresentation({
        mode: errorDisplayMode,
        explanation: errorExplanation.textContent,
        originalText: stderr.textContent
      });
      stderrField.hidden = !errorPresentation.showField;
      originalErrorContainer.hidden = !errorPresentation.showOriginal;
      if (originalErrorDetails) originalErrorDetails.open = errorPresentation.originalExpanded;
      if (errorExplanationDetails) {
        errorExplanationDetails.hidden = !errorPresentation.showExplanation;
        errorExplanationDetails.open = errorPresentation.explanationExpanded;
      }
      if (message.exitCode === null || message.exitCode === undefined) {
        exitCode.textContent = 'n/a';
        exitCode.className = 'detailValue toneMuted';
      } else {
        exitCode.textContent = String(message.exitCode);
        exitCode.className = message.exitCode === 0
          ? 'detailValue toneState'
          : 'detailValue toneError';
      }
      elapsed.textContent = formatElapsed(message.elapsedMs);
      updateRuntime(message.pythonRuntime);

      if (message.timedOut) {
        status.textContent = 'タイムアウト';
        status.className = 'summaryValue toneError';
      } else if (message.errorMessage) {
        status.textContent = '実行できませんでした';
        status.className = 'summaryValue toneError';
      } else if (message.exitCode !== 0) {
        status.textContent = '異常終了';
        status.className = 'summaryValue toneError';
      } else {
        status.textContent = '完了';
        status.className = 'summaryValue toneState';
      }
    });

    initVerifyWorkspace({
      vscode,
      sendInputToRun(input) {
        stdin.value = input;
        setWorkspace('run');
        stdin.focus();
      }
    });
    initComplexitySection({ vscode });

    postFocusState();
    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
}

module.exports = {
  getWebviewHtml
};

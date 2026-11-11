'use strict';

const ERROR_DISPLAY_MODES = Object.freeze(['friendly', 'both', 'original']);
const DEFAULT_ERROR_DISPLAY_MODE = 'friendly';

function normalizeErrorDisplayMode(value) {
  return ERROR_DISPLAY_MODES.includes(value) ? value : DEFAULT_ERROR_DISPLAY_MODE;
}

// Injected into the webview script via toString(), so keep it self-contained.
function getErrorPresentation({ mode, explanation, originalText }) {
  const hasExplanation = Boolean(explanation);
  const hasOriginal = Boolean(originalText);
  return {
    showField: hasExplanation || hasOriginal,
    showExplanation: hasExplanation,
    showOriginal: hasOriginal,
    originalExpanded: mode !== 'friendly',
    explanationExpanded: mode !== 'original' || !hasOriginal
  };
}

module.exports = {
  DEFAULT_ERROR_DISPLAY_MODE,
  ERROR_DISPLAY_MODES,
  getErrorPresentation,
  normalizeErrorDisplayMode
};

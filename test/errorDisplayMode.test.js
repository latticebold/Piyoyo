const test = require('node:test');
const assert = require('node:assert/strict');

const {
  getErrorPresentation,
  normalizeErrorDisplayMode
} = require('../src/errorDisplayMode');

test('normalizes unknown display modes to friendly', () => {
  assert.equal(normalizeErrorDisplayMode('friendly'), 'friendly');
  assert.equal(normalizeErrorDisplayMode('both'), 'both');
  assert.equal(normalizeErrorDisplayMode('original'), 'original');
  for (const value of [undefined, null, '', 'Both', 'raw', true, 1]) {
    assert.equal(normalizeErrorDisplayMode(value), 'friendly');
  }
});

test('friendly mode keeps the original collapsed', () => {
  assert.deepEqual(getErrorPresentation({
    mode: 'friendly', explanation: '0で割ろうとしています。', originalText: 'Traceback ...'
  }), {
    showField: true,
    showExplanation: true,
    showOriginal: true,
    originalExpanded: false,
    explanationExpanded: true
  });
});

test('both mode shows the explanation and the original', () => {
  const presentation = getErrorPresentation({
    mode: 'both', explanation: '説明', originalText: 'Traceback ...'
  });
  assert.equal(presentation.showExplanation, true);
  assert.equal(presentation.showOriginal, true);
  assert.equal(presentation.originalExpanded, true);
  assert.equal(presentation.explanationExpanded, true);
});

test('original mode puts the original first and folds the explanation', () => {
  const presentation = getErrorPresentation({
    mode: 'original', explanation: '説明', originalText: 'Traceback ...'
  });
  assert.equal(presentation.showOriginal, true);
  assert.equal(presentation.originalExpanded, true);
  assert.equal(presentation.explanationExpanded, false);
});

test('original mode opens the explanation when there is no original text', () => {
  const presentation = getErrorPresentation({
    mode: 'original', explanation: '実行が 100 ms を超えたため停止しました。', originalText: ''
  });
  assert.equal(presentation.showField, true);
  assert.equal(presentation.showOriginal, false);
  assert.equal(presentation.explanationExpanded, true);
});

test('nothing is shown after a clean successful run in every mode', () => {
  for (const mode of ['friendly', 'both', 'original']) {
    const presentation = getErrorPresentation({ mode, explanation: '', originalText: '' });
    assert.equal(presentation.showField, false, mode);
    assert.equal(presentation.showOriginal, false, mode);
  }
});

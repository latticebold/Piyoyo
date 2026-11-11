'use strict';

const PYTHON_PATH_STATE_KEY = 'piyoyo.selectedPythonPath';

function normalizePythonPathPreference(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim();
}

function getSavedPythonPathPreference(globalState) {
  if (!globalState || typeof globalState.get !== 'function') {
    return '';
  }

  return normalizePythonPathPreference(globalState.get(PYTHON_PATH_STATE_KEY));
}

function savePythonPathPreference(globalState, value) {
  if (!globalState || typeof globalState.update !== 'function') {
    return Promise.resolve();
  }

  return globalState.update(PYTHON_PATH_STATE_KEY, normalizePythonPathPreference(value));
}

module.exports = {
  PYTHON_PATH_STATE_KEY,
  getSavedPythonPathPreference,
  normalizePythonPathPreference,
  savePythonPathPreference
};

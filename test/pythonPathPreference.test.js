const test = require('node:test');
const assert = require('node:assert/strict');

const {
  PYTHON_PATH_STATE_KEY,
  getSavedPythonPathPreference,
  savePythonPathPreference
} = require('../src/pythonPathPreference');

test('getSavedPythonPathPreference reads and trims global state value', () => {
  const globalState = {
    get(key) {
      assert.equal(key, PYTHON_PATH_STATE_KEY);
      return '  pypy3  ';
    }
  };

  assert.equal(getSavedPythonPathPreference(globalState), 'pypy3');
});

test('savePythonPathPreference stores normalized launcher value', async () => {
  const writes = [];
  const globalState = {
    update(key, value) {
      writes.push({ key, value });
      return Promise.resolve();
    }
  };

  await savePythonPathPreference(globalState, '  C:\\Python\\python.exe  ');

  assert.deepEqual(writes, [{
    key: PYTHON_PATH_STATE_KEY,
    value: 'C:\\Python\\python.exe'
  }]);
});

// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'coverage/*'],
  },
  {
    rules: {
      // Prüft TypeScript schon zuverlässiger; meldet sonst re-exportierte Enums
      // (z. B. Notifications.AndroidImportance) fälschlich als fehlend.
      'import/namespace': 'off',
    },
  },
]);

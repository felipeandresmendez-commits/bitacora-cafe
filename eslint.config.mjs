// Linter mínimo sin dependencias locales. Ejecutar: npx --yes eslint@9 .
export default [
  { ignores: ['.claude/**', '.impeccable/**', 'assets/**', 'vendor/**'] },
  {
    files: ['tests/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'commonjs',
      globals: {
        require: 'readonly', module: 'writable', process: 'readonly', __dirname: 'readonly', console: 'readonly',
        setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly', clearInterval: 'readonly', URL: 'readonly',
        // Código que corre dentro del navegador vía page.evaluate (pruebas de UI)
        window: 'readonly', document: 'readonly', location: 'readonly', localStorage: 'readonly', sessionStorage: 'readonly', innerWidth: 'readonly', innerHeight: 'readonly', getComputedStyle: 'readonly', Event: 'readonly', requestAnimationFrame: 'readonly', NodeFilter: 'readonly'
      }
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-redeclare': 'error',
      'eqeqeq': ['error', 'smart']
    }
  },
  {
    files: ['js/**/*.js', 'sw.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: {
        window: 'readonly', document: 'readonly', navigator: 'readonly', location: 'readonly',
        localStorage: 'readonly', console: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly',
        setInterval: 'readonly', clearInterval: 'readonly', requestAnimationFrame: 'readonly',
        cancelAnimationFrame: 'readonly', performance: 'readonly', FileReader: 'readonly', Blob: 'readonly',
        URL: 'readonly', Image: 'readonly', AudioContext: 'readonly', Promise: 'readonly',
        self: 'readonly', caches: 'readonly', fetch: 'readonly', history: 'readonly', getComputedStyle: 'readonly',
        matchMedia: 'readonly', HTMLElement: 'readonly', Event: 'readonly', crypto: 'readonly', alert: 'readonly'
      }
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'eqeqeq': ['error', 'smart'],
      'no-empty': ['error', { allowEmptyCatch: true }]
    }
  }
];

import js from '@eslint/js';

const workerGlobals = {
  caches: 'readonly',
  atob: 'readonly',
  btoa: 'readonly',
  console: 'readonly',
  crypto: 'readonly',
  ExecutionContext: 'readonly',
  fetch: 'readonly',
  FormData: 'readonly',
  Headers: 'readonly',
  HTMLRewriter: 'readonly',
  Request: 'readonly',
  Response: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  TextEncoder: 'readonly',
  WebSocketPair: 'readonly',
};

export default [
  {
    ignores: ['.wrangler/**', 'node_modules/**'],
  },
  {
    files: ['workers/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: workerGlobals,
    },
    rules: {
      ...js.configs.recommended.rules,
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
    },
  },
];

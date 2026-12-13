import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_' }],
      // Feature-Sliced Design: lower layers must not import from higher ones.
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@/app/*', '@/pages/*'], message: 'Lower layers must not depend on app or pages.' }] },
      ],
    },
  },
  {
    files: ['src/app/**', 'src/pages/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
);

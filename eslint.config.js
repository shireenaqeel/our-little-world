const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'supabase/functions/*', 'coverage/*', 'public/sw.js'],
  },
  {
    rules: {
      // User content is always rendered as text, never as HTML.
      'react/no-danger': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Rendering raw HTML is not allowed.',
        },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
]);

# React + TypeScript + Vite

## Browser automation

From `frontend`, install dependencies and Playwright's Chromium browser:

```sh
npm ci
npx playwright install chromium
```

Start the app with `npm run dev`. The default address is
`http://localhost:5173`; start the backend separately for features that need
the API. Use a test environment and test data, not production data.

Agents can use Playwright's Node.js API from `frontend` to inspect and interact
with the app. For example:

```sh
node --input-type=module <<'EOF'
import { chromium } from '@playwright/test'

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto('http://localhost:5173')
  console.log(await page.title())
  // Use page.getByRole(...), click(), fill(), etc. to interact with the app.
} finally {
  await browser.close()
}
EOF
```

For an interactive browser and locator generation, run
`npx playwright codegen http://localhost:5173`.

Future Playwright tests belong in `e2e/` and run with `npm run test:e2e`.
Start the app separately before running them. The existing `npm test` command
remains for Vitest tests and excludes `e2e/`. Playwright reports, test results,
and `playwright/.auth/` are ignored by Git; do not commit credentials or browser
storage state.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

The app uses [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react) for React Fast Refresh.

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

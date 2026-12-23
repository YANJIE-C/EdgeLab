import globals from 'globals'
import react from 'eslint-plugin-react'
import unused from 'eslint-plugin-unused-imports'
const rules={'no-undef':'error','no-unreachable':'error','unused-imports/no-unused-imports':'error','no-unused-vars':['warn',{args:'none',varsIgnorePattern:'^_'}],'no-dupe-keys':'error'}
export default [
  {ignores:['node_modules','dist','tests/output','practice','.local']},
  {files:['src/**/*.{jsx,js}'],plugins:{react,'unused-imports':unused},
    languageOptions:{globals:globals.browser,parserOptions:{ecmaFeatures:{jsx:true}}},
    rules:{...rules,'react/jsx-uses-vars':'error','react/jsx-no-undef':'error','react/jsx-key':'warn'}},
  {files:['**/*.mjs'],plugins:{'unused-imports':unused},languageOptions:{globals:globals.node},rules}
]

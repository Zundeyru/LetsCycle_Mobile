// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    // supabase/functions = kode Deno (Edge Function), diperiksa oleh Supabase CLI saat deploy.
    ignores: ["dist/*", "supabase/functions/**"],
  }
]);

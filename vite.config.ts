import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // `npx convex dev` saves the deployment URL to .env.local as CONVEX_URL.
  // Pass only that value to the browser, never the other CONVEX_* variables.
  const env = loadEnv(mode, ".", "");
  const convexUrl = env.VITE_CONVEX_URL || env.CONVEX_URL;
  if (!convexUrl) {
    throw new Error("No Convex URL. Run `npx convex dev` once to create .env.local.");
  }
  return {
    define: {
      "import.meta.env.VITE_CONVEX_URL": JSON.stringify(convexUrl),
    },
  };
});

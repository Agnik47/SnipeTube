/** @type {import("@sveltejs/vite-plugin-svelte").SvelteConfig} */
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
export default {
  // style: false because preprocessing styles loads vite.config.ts in dev mode,
  // which points the installed panel at the dev server. The styles are plain CSS.
  preprocess: [vitePreprocess({ style: false })],
};

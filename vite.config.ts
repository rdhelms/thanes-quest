// Source maps are published beside the build, so that crash reports (src/stats.ts) show the game's
// own code rather than the minified bundle. The source is public anyway; a browser only fetches a
// map when its developer tools are open.
import { defineConfig } from 'vite';

export default defineConfig({ build: { sourcemap: true } });

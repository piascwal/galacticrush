import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

function readCommit(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'dev';
  }
}
const commit = readCommit();

/** Publie `version.json` à côté du jeu : c'est lui que lit la recherche de mise à jour. */
function versionFile(): Plugin {
  return {
    name: 'version-file',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, commit }) });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  // Chemins relatifs : le site est servi sous /galacticrush/ (GitHub Pages,
  // project page) et pas à la racine du domaine.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version), __APP_COMMIT__: JSON.stringify(commit) },
  build: { chunkSizeWarningLimit: 1100 },
  plugins: [svelte(), versionFile()],
});

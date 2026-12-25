import { defineConfig, type Plugin } from 'vite';

/** Folds the one JS chunk into index.html so the game is a single file that opens anywhere. */
function singleFile(): Plugin {
  return {
    name: 'single-file',
    enforce: 'post',
    generateBundle(_o, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') return;
      let page = String(html.source);
      for (const [name, item] of Object.entries(bundle)) {
        if (item.type === 'chunk') {
          const code = item.code.replace(/<\/script/g, '<\\/script');
          page = page.replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, '');
          page = page.replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
          delete bundle[name];
        }
      }
      html.source = page;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [singleFile()],
  build: { outDir: 'docs', emptyOutDir: true, assetsInlineLimit: 1e8, modulePreload: false, chunkSizeWarningLimit: 3000 },
});

import { defineConfig, type Plugin } from 'vite';

/** 把脚本和样式都放进 index.html，成品只有一个文件，双击也能打开 */
const oneFile = (): Plugin => ({
  name: 'one-file', enforce: 'post',
  generateBundle(_o, bundle) {
    const html = Object.values(bundle).find(f => f.fileName === 'index.html');
    if (!html || html.type !== 'asset') return;
    let page = String(html.source);
    for (const [name, f] of Object.entries(bundle)) {
      if (f.type === 'chunk') {
        const code = f.code.replace(/<\/script/gi, '<\\/script');
        page = page.replace(new RegExp(`<script[^>]*src="[^"]*${f.fileName}"[^>]*></script>`), '').replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
        delete bundle[name];
      } else if (name.endsWith('.css')) {
        page = page.replace(new RegExp(`<link[^>]*href="[^"]*${f.fileName}"[^>]*>`), () => `<style>${f.source}</style>`);
        delete bundle[name];
      }
    }
    html.source = page;
  },
});

export default defineConfig({
  base: './',
  plugins: [oneFile()],
  build: { target: 'es2020', assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false },
  test: { include: process.env.SHOTS ? ['scripts/*.test.ts'] : ['tests/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);

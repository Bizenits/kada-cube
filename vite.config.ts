import { readFileSync } from 'node:fs';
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
    // three.js 的许可证要求随成品一起附上
    const licence = readFileSync(new URL('./node_modules/three/LICENSE', import.meta.url), 'utf8');
    html.source = page.replace('</body>', () => `<!-- 使用了 three.js：\n${licence}-->\n</body>`);
  },
});

const version = `2.0（${new Date().toISOString().slice(0, 10)}）`;
export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  base: './',
  plugins: [oneFile()],
  build: { target: 'es2020', cssTarget: 'chrome84', assetsInlineLimit: 1e8, cssCodeSplit: false, modulePreload: false },
  test: { include: process.env.SHOTS ? ['scripts/*.test.ts'] : ['tests/**/*.test.ts'] },
} as Parameters<typeof defineConfig>[0]);

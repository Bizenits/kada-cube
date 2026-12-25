import './old.ts';
import './ui/style.css';
import { App } from './ui/app.ts';
import { shell } from './ui/shell.ts';

const app = new App(document.getElementById('app')!); app.start();
// 检查应用时，从外面看得到里面的样子
Object.assign(window, { kadaApp: app });
// 第一屏真的画出来了，再把启动画面收起来
if (shell) requestAnimationFrame(() => requestAnimationFrame(() => shell!.ready()));

// 放到网站上以后，打开过一次，断网也能用。双击打开的文件本来就不用网
if (!shell && location.protocol === 'https:' && window.top === window && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

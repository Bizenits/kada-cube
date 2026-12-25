import './ui/style.css';
import { App } from './ui/app.ts';

new App(document.getElementById('app')!).start();

// 放到网站上以后，打开过一次，断网也能用。双击打开的文件本来就不用网
if (location.protocol === 'https:' && window.top === window && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

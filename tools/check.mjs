// 打开页面并收集控制台错误 / 未捕获异常，同时截图
// 用法: node check.mjs <url> <out.png> [width] [height] [waitMs] [evalJs]
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const [url, out, w = '1440', h = '900', waitMs = '4000', evalJs = ''] = process.argv.slice(2);
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9334;

const proc = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio',
  `--remote-debugging-port=${port}`, `--window-size=${w},${h}`,
  '--user-data-dir=' + process.env.TEMP + '/cdp-check-' + Date.now(),
  ...(process.env.EXTRA_ARGS || '').split(' ').filter(Boolean),
  'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { }
    await sleep(250);
  }
  throw new Error('devtools not ready');
}

const ws = new WebSocket(await getWs());
let id = 0;
const pending = new Map();
const logs = [];
const requests = [];

ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Network.requestWillBeSent') {
    const u = new URL(m.params.request.url);
    requests.push(u.origin + u.pathname);
  }
  if (m.id && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
    return;
  }
  if (m.method === 'Runtime.consoleAPICalled') {
    const text = (m.params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
    if (['error', 'warning', 'warn'].includes(m.params.type)) logs.push(`[${m.params.type}] ${text}`);
  }
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params.exceptionDetails;
    logs.push('[exception] ' + (d.exception?.description || d.text));
  }
});

const send = (method, params = {}) => new Promise((resolve, reject) => {
  const mid = ++id;
  pending.set(mid, { resolve, reject });
  ws.send(JSON.stringify({ id: mid, method, params }));
});

await new Promise(r => ws.addEventListener('open', r, { once: true }));
await send('Runtime.enable');
await send('Page.enable');
if (process.env.TRACE_NET) await send('Network.enable');
if (process.env.INIT_JS) await send('Page.addScriptToEvaluateOnNewDocument', { source: process.env.INIT_JS });
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(+waitMs);

if (evalJs) {
  const r = await send('Runtime.evaluate', { expression: evalJs, awaitPromise: true, returnByValue: true });
  console.log('eval:', JSON.stringify(r.result?.value));
  if (r.exceptionDetails) { logs.push('[eval exception] ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); process.exitCode = 1; }
  await sleep(+(process.env.POST_MS || 900));
}

const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));

console.log('--- console/errors ---');
console.log(logs.length ? logs.join('\n') : '(none)');
if (process.env.TRACE_NET) console.log('requests:', JSON.stringify(requests));
console.log('saved', out);

ws.close();
proc.kill();
process.exit(process.exitCode || 0);

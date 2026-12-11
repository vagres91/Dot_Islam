import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const p = await b.newPage();
for (const [src, out, size] of JSON.parse(process.argv[2])) {
  await p.setViewportSize({ width: size, height: size });
  await p.goto('file://' + src);
  await p.screenshot({ path: out, omitBackground: true });
}
await b.close();

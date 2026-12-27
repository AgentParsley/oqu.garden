// Captures Marble in a headless browser, served from marble/ alone.
//
//   node tools/marble-shot.cjs <output folder> [shot name ...]
//
// Needs Playwright (preinstalled in Claude Code cloud sessions).
const fs = require('fs'), http = require('http'), path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..', 'marble');
const [out = '.', ...only] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

// `look` runs in the page; at() centres on a world point at pixels per unit.
const at = (x, y, scale) => `(() => { const c = marble.camera; c.touched = true;
  c.center = [${x} - ${y}, ${x} + ${y}]; c.scale = ${scale}; marble.invalidate(); })()`;
const hour = h => `marble.clock.hour = ${h}; marble.invalidate()`;
const heartRipple = seconds => `
  marble.scene.containers.find(({ node }) => node.id === 'sanctuary/fountain-cross').filling = true;
  marble.water.update(4);
  marble.water.tap([11, 5], 0);
  marble.water.update(${seconds});
  marble.water.update = () => false;
  ${hour(21.5)};
  ${at(11, 5, 90)}`;
const shoreRipple = (x, seconds) => `
  Math.random = () => 0.95;
  marble.water.tap([${x}, -2.625], 0);
  marble.water.update(${seconds});
  marble.water.update = () => false;
  ${at(28.5, -2.625, 95)}`;
const shots = {
  reference: { size: [1600, 1200] },
  iphone: { size: [393, 852], ratio: 3 },
  landscape: { size: [852, 393], ratio: 3 },
  court: { size: [900, 900], look: at(-11, -5, 32) },
  cross: { size: [900, 900], look: at(11, 5, 34) },
  path: { size: [900, 900], look: at(-4, 8, 46) },
  later: { size: [1600, 1200], look: `marble.drift[0] = 60; marble.invalidate()` },
  corner: { size: [900, 900], look: at(28, -3, 34) },
  lift: { size: [1000, 1000], look: `marble.node('sanctuary/fountain-great').lift = 0.75; ${at(-2, 2, 14)}` },
  // Taps, each with the seconds that pass after it.
  watered: { size: [900, 900], look: `for (const [x, y, seconds] of [[-12, -4, 1.2], [-13, 9, 0.7], [-5, 1, 0.8], [-16, 13, 0.4]]) {
    marble.water.tap([x, y], 0); marble.water.update(seconds);
  } ${at(-10, 0, 30)}` },
  rings: { size: [900, 900], look: `for (const [x, y, seconds] of [[26, -5, 0.5], [30, 6, 0.5], [15, 9, 0.2], [11, 3, 0.8]]) {
    marble.water.tap([x, y], 0); marble.water.update(seconds);
  } ${at(17, 2, 24)}` },
  full: { size: [1600, 1200], look: `marble.scene.containers.forEach(c => { c.filling = true; }); marble.water.update(60); marble.grass.update(60); marble.invalidate()` },
  'cross-full': { size: [900, 900], look: `marble.scene.meadows[2].containers.forEach(c => { c.filling = true; }); marble.water.update(60); marble.grass.update(60); ${at(11, 5, 52)}` },
  'heart-rim': { size: [700, 700], look: heartRipple(0) },
  'heart-ripple': { size: [700, 700], look: heartRipple(0.64) },
  'shore-ripple': { size: [700, 700], look: shoreRipple(27.6, 1.02) },
  'ocean-ripple': { size: [700, 700], look: shoreRipple(28.6, 0.76) },
  'growing-1': { size: [1600, 1200], look: `marble.scene.containers.forEach(c => { c.filling = true; }); marble.water.update(60); marble.grass.update(0.5); marble.invalidate()` },
  'growing-2': { size: [1600, 1200], look: `marble.scene.containers.forEach(c => { c.filling = true; }); marble.water.update(60); marble.grass.update(1); marble.invalidate()` },
  'growing-3': { size: [1600, 1200], look: `marble.scene.containers.forEach(c => { c.filling = true; }); marble.water.update(60); marble.grass.update(2); marble.invalidate()` },
  sprouting: { size: [900, 900], look: `marble.scene.containers.forEach(c => { c.filling = true; }); marble.water.update(60); marble.grass.update(0.7); ${at(-11, -5, 32)}` },
  ripples: { size: [393, 852], ratio: 3, look: `marble.clock.seconds = 100; marble.invalidate()` },
  dawn: { size: [1600, 1200], look: hour(6.5) },
  golden: { size: [1600, 1200], look: hour(17.25) },
  dusk: { size: [1600, 1200], look: hour(19) },
  night: { size: [1600, 1200], look: hour(21.5) },
  far: { size: [1200, 900], look: at(0, 0, 3.5) },
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const server = http.createServer((request, response) => {
    const file = path.join(root, request.url.split('?')[0].replace(/\/$/, '/index.html'));
    fs.readFile(file, (error, body) => {
      response.writeHead(error ? 404 : 200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
      response.end(body);
    });
  });
  await new Promise(ready => server.listen(0, ready));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let failed = false;
  await Promise.all(Object.entries(shots).filter(([name]) => !only.length || only.includes(name))
    .map(async ([name, { size: [width, height], ratio = 1, look }]) => {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio, reducedMotion: 'reduce' }); // Clouds hold still.
      page.on('pageerror', error => { failed = true; console.error(name, String(error)); });
      page.on('console', m => { if (m.type() === 'error') { failed = true; console.error(name, m.text()); } });
      await page.addInitScript(() => { // The same clouds and grass every time.
        let n = 7;
        Math.random = () => (n = n * 16807 % 2147483647) / 2147483647;
      });
      await page.goto(`http://localhost:${server.address().port}/`);
      if (look) await page.evaluate(look);
      await page.addStyleTag({ content: '#studio { display: none !important; }' });
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      await page.screenshot({ path: path.join(out, `${name}.png`) });
      console.log(`${name}.png`);
      await page.close();
    }));
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
})();

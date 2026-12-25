// Fails when any resume (ATS or pretty, English or Spanish) prints to more or less than one A4 page.
// Usage: node scripts/check-one-page.mjs [site folder, "docs" by default]
// Needs Node 22+ and Chrome, no npm packages. Set CHROME_PATH if Chrome is not in a usual place.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SITE_DIR = path.resolve(process.argv[2] ?? 'docs');
const TIMEOUT_MS = 30000;
const POLL_MS = 100;
const RESUMES = [
    { name: 'ATS English', query: '', font: 'Crimson Pro' },
    { name: 'ATS Spanish', query: '?lang=es', font: 'Crimson Pro' },
    { name: 'Pretty English', query: '?view=pretty', font: 'Montserrat' },
    { name: 'Pretty Spanish', query: '?view=pretty&lang=es', font: 'Montserrat' }
];
const MIME_TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.jpg': 'image/jpeg',
    '.png': 'image/png'
};
const CHROME_PATHS = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const withTimeout = (promise, message) =>
{
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), TIMEOUT_MS); });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const startServer = async () =>
{
    const server = createServer(async (request, response) =>
    {
        const { pathname } = new URL(request.url, 'http://localhost');
        const filePath = path.join(SITE_DIR, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));

        try
        {
            const content = await readFile(filePath);
            response.writeHead(200, { 'Content-Type': MIME_TYPES[path.extname(filePath)] ?? 'application/octet-stream' });
            response.end(content);
        }
        catch
        {
            response.writeHead(404).end();
        }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return server;
};

const startChrome = async profileDir =>
{
    const chromePath = CHROME_PATHS.find(candidate => candidate && existsSync(candidate));
    if (!chromePath) throw new Error('Chrome not found. Set CHROME_PATH to its executable.');

    const chrome = spawn(chromePath, [
        '--headless=new',
        '--remote-debugging-port=0',
        '--no-first-run',
        `--user-data-dir=${profileDir}`,
        'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });

    const debugPort = new Promise((resolve, reject) =>
    {
        let output = '';
        chrome.stderr.on('data', chunk =>
        {
            output += chunk;
            const match = output.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/);
            if (match) resolve(match[1]);
        });
        chrome.on('error', reject);
        chrome.on('exit', () => reject(new Error(`Chrome closed before it was ready:\n${output}`)));
    });

    try
    {
        return { chrome, port: await withTimeout(debugPort, 'Chrome did not start in time') };
    }
    catch (error)
    {
        chrome.kill();
        throw error;
    }
};

// Opens a tab and returns a function that sends it DevTools Protocol commands.
const openTab = async port =>
{
    const response = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    const socket = new WebSocket((await response.json()).webSocketDebuggerUrl);
    const pending = new Map();
    let lastId = 0;
    let alertError = null;

    socket.onmessage = event =>
    {
        const message = JSON.parse(event.data);
        // The resume alerts when its data fails to load, and an open alert would freeze the tab.
        if (message.method === 'Page.javascriptDialogOpening')
        {
            alertError = new Error(`the page showed an alert: ${message.params.message}`);
            pending.forEach(({ reject }) => reject(alertError));
            pending.clear();
            return;
        }
        if (!pending.has(message.id)) return;

        const { resolve, reject } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
    };
    await new Promise((resolve, reject) =>
    {
        socket.onopen = resolve;
        socket.onerror = () => reject(new Error('could not connect to the Chrome tab'));
    });

    return (method, params = {}) => new Promise((resolve, reject) =>
    {
        if (alertError) return reject(alertError);
        pending.set(++lastId, { resolve, reject });
        socket.send(JSON.stringify({ id: lastId, method, params }));
    });
};

const countPages = async (chromePort, sitePort, { query, font }) =>
{
    const send = await openTab(chromePort);
    const evaluate = async expression =>
        (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
    // The last section rendered by either version, plus the greeting bubble that replaces the name.
    const isRendered = `(() =>
    {
        const root = document.querySelector('simple-resume, pretty-resume')?.shadowRoot;
        return document.readyState === 'complete'
            && Boolean(root?.querySelector('#languages h2') && root.querySelector('dialog-bubble h1'));
    })()`;
    const isFontLoaded = `document.fonts.ready.then(() =>
        [...document.fonts].some(face => face.family.includes('${font}') && face.status === 'loaded'))`;

    await send('Page.enable');
    await send('Network.enable');
    // The greeting falls back to a fixed text without these, so the check does not depend on them.
    await send('Network.setBlockedURLs', { urls: ['*://ipapi.co/*', '*://api.openweathermap.org/*'] });
    await send('Page.navigate', { url: `http://127.0.0.1:${sitePort}/${query}` });

    const deadline = Date.now() + TIMEOUT_MS;
    while (!await evaluate(isRendered))
    {
        if (Date.now() > deadline) throw new Error('the resume did not finish rendering in time');
        await sleep(POLL_MS);
    }
    // Another font changes the line breaks, so the page count would not mean anything.
    if (!await evaluate(isFontLoaded)) throw new Error(`the ${font} font did not load, run the check again`);

    const { data } = await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
    return Buffer.from(data, 'base64').toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
};

const profileDir = await mkdtemp(path.join(tmpdir(), 'one-page-'));
let server;
let chrome;

try
{
    server = await startServer();
    const started = await startChrome(profileDir);
    chrome = started.chrome;

    await Promise.all(RESUMES.map(async resume =>
    {
        try
        {
            const pages = await withTimeout(countPages(started.port, server.address().port, resume), 'the check timed out');
            if (pages !== 1) throw new Error(`prints to ${pages} pages, it must be exactly 1`);
            console.log(`OK ${resume.name}: 1 page`);
        }
        catch (error)
        {
            console.error(`FAIL ${resume.name}: ${error.message}`);
            process.exitCode = 1;
        }
    }));
}
finally
{
    if (chrome && chrome.exitCode === null)
    {
        const closed = new Promise(resolve => chrome.once('exit', resolve));
        chrome.kill();
        await closed;
    }
    server?.closeAllConnections();
    server?.close();
    // Chrome can hold its profile files for a moment after closing; a leftover temp folder is not a failure.
    await rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}

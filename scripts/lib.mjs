import {chromium, request} from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BASE = (process.env.INSTANCE_URL || '').replace(/\/$/, '');
export const STATE = path.join(ROOT, '.local/state.json');
export const EXE = process.env.CHROME_PATH || undefined;
if (!BASE) throw new Error('Set INSTANCE_URL, for example https://<instance>.service-now.com');

// A refused request can count as a failed login and lock the account. After one refusal every script
// stops for 60 minutes without sending anything. Check the account, then delete .local/auth-blocked.
export const BLOCK = path.join(ROOT, '.local/auth-blocked');
export function assertNotBlocked() {
  if (!fs.existsSync(BLOCK)) return;
  const age = (Date.now() - fs.statSync(BLOCK).mtimeMs) / 60000;
  if (age < 60) throw new Error(`Auth is blocked (a request was refused ${Math.round(age)} min ago). Nothing was sent. Check the account, then delete .local/auth-blocked.`);
}
export function markBlocked(why) {
  fs.mkdirSync(path.dirname(BLOCK), {recursive: true});
  fs.writeFileSync(BLOCK, `${new Date().toISOString()} ${why}\n`);
}

export const launch = () => chromium.launch({headless: true, executablePath: EXE});

// Opens a classic page with the saved login so window.g_ck (the session token) exists, then
// returns small helpers for the Table API and any other instance REST path.
// With INSTANCE_AUTH=basic, INSTANCE_USER and INSTANCE_PASSWORD set, calls use Basic auth and no
// browser session is needed. Otherwise the saved browser session from scripts/login.mjs is used.
async function basicAuthed() {
  assertNotBlocked();
  const auth = 'Basic ' + Buffer.from(`${process.env.INSTANCE_USER}:${process.env.INSTANCE_PASSWORD}`).toString('base64');
  const api = await request.newContext({extraHTTPHeaders: {Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json'}});
  const call = async (method, url, data) => {
    const r = await api.fetch(BASE + url, {method, data: data ? JSON.stringify(data) : undefined});
    if (r.status() === 401) markBlocked(`${method} ${url} 401`);
    if (!r.ok()) throw new Error(`${method} ${url} ${r.status()} ${(await r.text()).slice(0, 200)}`);
    return r.status() === 204 ? null : (await r.json()).result;
  };
  return {
    browser: {close: () => api.dispose()}, page: {request: api}, tok: '',
    get: u => call('GET', '/api/now/table/' + u),
    post: (u, d) => call('POST', '/api/now/table/' + u, d),
    patch: (u, d) => call('PATCH', '/api/now/table/' + u, d),
    raw: call,
  };
}

export async function authed() {
  assertNotBlocked();
  // Basic auth only when asked for. A refused Basic request counts as a failed login and can lock the account.
  if (process.env.INSTANCE_AUTH === 'basic' && process.env.INSTANCE_USER && process.env.INSTANCE_PASSWORD) return basicAuthed();
  const browser = await launch();
  const ctx = await browser.newContext({storageState: STATE});
  const page = await ctx.newPage();
  await page.goto(BASE + '/sn_build_agent_instruction_list.do', {waitUntil: 'commit', timeout: 120000});
  await page.waitForTimeout(6000);
  const tok = await page.evaluate(() => window.g_ck);
  if (!tok) throw new Error('No session token. Run: node scripts/login.mjs');
  const H = {'X-UserToken': tok, Accept: 'application/json', 'Content-Type': 'application/json'};
  const call = async (method, url, data) => {
    const r = await page.request.fetch(BASE + url, {method, headers: H, data: data ? JSON.stringify(data) : undefined});
    if (r.status() === 401) markBlocked(`${method} ${url} 401`);
    if (!r.ok()) throw new Error(`${method} ${url} ${r.status()} ${(await r.text()).slice(0, 200)}`);
    return r.status() === 204 ? null : (await r.json()).result;
  };
  return {
    browser, page, tok,
    get: u => call('GET', '/api/now/table/' + u),
    post: (u, d) => call('POST', '/api/now/table/' + u, d),
    patch: (u, d) => call('PATCH', '/api/now/table/' + u, d),
    raw: call,
  };
}

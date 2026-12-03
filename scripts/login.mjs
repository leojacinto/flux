// Saves a browser session to .local/state.json (git-ignored). Makes at most ONE login attempt.
// - If the saved session still works, it does nothing and sends no credentials.
// - If the login is refused, or asks for multi-factor authentication, it blocks all scripts for 60
//   minutes (see lib.mjs) so nothing retries and locks the account.
// Usage: INSTANCE_URL=... INSTANCE_USER=... INSTANCE_PASSWORD=... node scripts/login.mjs
import fs from 'node:fs';
import path from 'node:path';
import {BASE, STATE, assertNotBlocked, launch, markBlocked} from './lib.mjs';

assertNotBlocked();
const {INSTANCE_USER: user, INSTANCE_PASSWORD: pass} = process.env;
const probe = async ctx => (await ctx.request.get(BASE + '/api/now/table/sys_user?sysparm_limit=1&sysparm_fields=sys_id')).ok();
const browser = await launch();
try {
  if (fs.existsSync(STATE)) {
    const old = await browser.newContext({storageState: STATE});
    if (await probe(old)) { console.log('saved session still works, no login sent'); process.exit(0); }
    await old.close();
  }
  if (!user || !pass) throw new Error('Saved session expired. Set INSTANCE_USER and INSTANCE_PASSWORD to log in once.');
  const ctx = await browser.newContext({viewport: {width: 1500, height: 950}});
  const page = await ctx.newPage();
  await page.goto(BASE + '/login.do');
  await page.fill('#user_name', user);
  await page.fill('#user_password', pass);
  await page.click('#sysverb_login');
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(3000);
  if (/login\.do|multifactor|validate_/i.test(page.url()) || !(await probe(ctx))) {
    markBlocked('login not accepted: ' + page.url().replace(BASE, ''));
    throw new Error('Login was not accepted (wrong password, MFA or locked). Not retrying. Fix the account, then delete .local/auth-blocked.');
  }
  fs.mkdirSync(path.dirname(STATE), {recursive: true});
  await ctx.storageState({path: STATE});
  console.log('saved', STATE);
} finally { await browser.close(); }

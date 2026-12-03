// Builds update-sets/flux-lux-skills-1.0.0.xml from the app's entries on the instance.
// Run after load-skills so the entries hold the current skill bodies.
// --refresh first re-saves the app and each skill (active off, then on) so the instance records a
// fresh update entry for every file; needed when older entries are gone.
// Usage: node scripts/build-update-set.mjs [--refresh]
import crypto from 'node:crypto';
import fs from 'node:fs';
import {authed, BASE} from './lib.mjs';

const NAME = 'Flux Lux skills 1.0.0';
const DESC = 'The Flux app and five Build Agent skills for building apps with a Lux (AIUX) UI: lux-app-method, lux-aiux-build, lux-ref-app, lux-ref-foundation, lux-ref-design.';
const {browser, get, patch, raw, page, tok} = await authed();
const app = (await get('sys_app?sysparm_query=scope=x_snc_flux&sysparm_fields=sys_id'))[0];
if (!app) throw new Error('No app with scope x_snc_flux');
const skills = await get(`sn_build_agent_instruction?sysparm_query=sys_scope=${app.sys_id}&sysparm_fields=sys_id,name`);
if (process.argv.includes('--refresh')) {
  const picker = id => raw('PUT', '/api/now/ui/concoursepicker/application', {app_id: id});
  const back = (await raw('GET', '/api/now/ui/concoursepicker/current')).currentApplication.sysId;
  try {
    await picker(app.sys_id);
    for (const sk of skills) {
      await patch(`sn_build_agent_instruction/${sk.sys_id}`, {active: 'false'});
      await patch(`sn_build_agent_instruction/${sk.sys_id}`, {active: 'true'});
    }
    const desc = (await get(`sys_app/${app.sys_id}?sysparm_fields=short_description`)).short_description;
    await patch(`sys_app/${app.sys_id}`, {short_description: desc + ' '});
    await patch(`sys_app/${app.sys_id}`, {short_description: desc});
  } finally { await picker(back); }
}
const names = [`sys_app_${app.sys_id}`, ...skills.map(s => `sn_build_agent_instruction_${s.sys_id}`)];
// Latest recorded version of each file, whichever update set captured it.
const rows = await get(`sys_update_xml?sysparm_query=${encodeURIComponent(`nameIN${names.join(',')}^action=INSERT_OR_UPDATE^ORDERBYDESCsys_updated_on`)}&sysparm_fields=sys_id,name&sysparm_limit=200`);
const latest = new Map();
for (const r of rows) if (!latest.has(r.name)) latest.set(r.name, r.sys_id);
const unl = await (await page.request.get(`${BASE}/sys_update_xml_list.do?UNL&sysparm_query=${encodeURIComponent(`sys_idIN${[...latest.values()].join(',')}`)}`, {headers: {'X-UserToken': tok}})).text();
const entries = unl.match(/<sys_update_xml action="INSERT_OR_UPDATE">[\s\S]*?<\/sys_update_xml>/g) || [];
if (entries.length !== names.length) throw new Error(`expected ${names.length} entries (app + ${skills.length} skills), found ${entries.length}`);
const id = () => crypto.randomBytes(16).toString('hex');
const NEW = id();
const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
const fixed = entries.map(e => e
  .replace(/<update_set display_value="[^"]*">[0-9a-f]{32}<\/update_set>/, '<update_set display_value=""/>')
  .replace('<remote_update_set display_value=""/>', `<remote_update_set display_value="${NAME}">${NEW}</remote_update_set>`));
const wrapper = `<sys_remote_update_set action="INSERT_OR_UPDATE">
<application display_value="Flux">${app.sys_id}</application>
<application_name>Flux</application_name>
<application_scope>x_snc_flux</application_scope>
<application_version>1.0.0</application_version>
<collisions/>
<commit_date/>
<deleted/>
<description>${DESC}</description>
<inserted/>
<name>${NAME}</name>
<origin_sys_id/>
<parent display_value=""/>
<release_date/>
<remote_base_update_set display_value=""/>
<remote_parent_id/>
<remote_sys_id>${id()}</remote_sys_id>
<state>loaded</state>
<summary/>
<sys_created_by>admin</sys_created_by>
<sys_created_on>${now}</sys_created_on>
<sys_id>${NEW}</sys_id>
<sys_mod_count>0</sys_mod_count>
<sys_updated_by>admin</sys_updated_by>
<sys_updated_on>${now}</sys_updated_on>
<update_set display_value=""/>
<update_source display_value=""/>
<updated/>
</sys_remote_update_set>`;
fs.mkdirSync('update-sets', {recursive: true});
fs.writeFileSync('update-sets/flux-lux-skills-1.0.0.xml', `<?xml version="1.0" encoding="UTF-8"?><unload unload_date="${now}">\n${wrapper}\n${fixed.join('\n')}\n</unload>\n`);
console.log('wrote update-sets/flux-lux-skills-1.0.0.xml with', fixed.length, 'entries');
await browser.close();

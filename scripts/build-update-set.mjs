// Builds update-sets/flux-lux-skills-1.0.0.xml from the app's entries on the instance.
// Run after load-skills so the entries hold the current skill bodies.
// Usage: node scripts/build-update-set.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import {authed, BASE} from './lib.mjs';

const NAME = 'Flux Lux skills 1.0.0';
const DESC = 'The Flux app and five Build Agent skills for building apps with a Lux (AIUX) UI: lux-app-method, lux-aiux-build, lux-ref-app, lux-ref-foundation, lux-ref-design.';
const {browser, get, page, tok} = await authed();
const app = (await get('sys_app?sysparm_query=scope=x_snc_flux&sysparm_fields=sys_id'))[0];
if (!app) throw new Error('No app with scope x_snc_flux');
const set = (await get(`sys_update_set?sysparm_query=application=${app.sys_id}^name=default&sysparm_fields=sys_id`))[0];
const unl = await (await page.request.get(`${BASE}/sys_update_xml_list.do?UNL&sysparm_query=${encodeURIComponent(`update_set=${set.sys_id}^action=INSERT_OR_UPDATE`)}`, {headers: {'X-UserToken': tok}})).text();
const entries = unl.match(/<sys_update_xml action="INSERT_OR_UPDATE">[\s\S]*?<\/sys_update_xml>/g) || [];
if (entries.length !== 6) throw new Error(`expected 6 entries (app + 5 skills), found ${entries.length}`);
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

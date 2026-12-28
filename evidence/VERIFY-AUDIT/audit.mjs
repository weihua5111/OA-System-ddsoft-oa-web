import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MODULE_AI_NATIVE_CONFIGS, findModuleConfigByRoute } from './registry.bundle.mjs';

const ROOT = 'D:/dev/ddsoft-oa-web';
const SPEC = 'D:/dev/ddsoft-oa-service/spec';
const ADMIN_IDS = ['app-admin','system-user','system-dept','system-tenant','system-post','menu-admin','role','portal-carousel','basic-settings'];
const j = p => JSON.parse(readFileSync(p, 'utf8'));
const actionNames = new Set(readdirSync(join(SPEC,'actions')).filter(f=>f.endsWith('.json')).map(f=>f.replace(/\.json$/,'')));
const registry = j(join(SPEC,'features','registry.json'));
const registryById = new Map((Array.isArray(registry)?registry:[]).map(r=>[r.feature_id ?? r.featureId, r]));

const out = { metadata: [], actions: [], inputs: [], projection: [], handoff: [], whitelist: [], routes: [] };
const whitelistSrc = readFileSync(join(ROOT,'src/views/_business/ai-native-shell/contract.ts'),'utf8');
const wlMatch = whitelistSrc.match(/export const ACTION_WHITELIST = \[([\s\S]*?)\] as const;/);
const whitelist = new Set([...wlMatch[1].matchAll(/'([^']+)'/g)].map(m=>m[1]));

for (const id of ADMIN_IDS) {
  const cfg = MODULE_AI_NATIVE_CONFIGS.find(c=>c.moduleId===id);
  if (!cfg) { out.metadata.push({id, error:'missing'}); continue; }
  const uiPath = join(SPEC,'ui',`${cfg.uiSchemaId}.json`);
  const ui = existsSync(uiPath) ? j(uiPath) : null;
  const reg = registryById.get(cfg.featureId) || null;
  const meta = {
    moduleId: id, uiSchemaId: cfg.uiSchemaId, uiExists: !!ui, featureId: cfg.featureId, registryFeatureExists: !!reg,
    uiFeatureMatch: ui ? ui.featureId===cfg.featureId : null,
    uiClassicRoute: ui?.fallback?.classicRoute ?? null, cfgClassicRoute: cfg.classicRoute,
    uiClassicRouteMatch: ui ? ui.fallback?.classicRoute===cfg.classicRoute : null,
    uiComponent: ui?.fallback?.component ?? null, cfgClassicComponent: cfg.classicComponent,
    uiComponentMatch: ui ? ui.fallback?.component===cfg.classicComponent : null,
    classicComponentExists: existsSync(join(ROOT, cfg.classicComponent)),
    registryRoute: reg?.classic_hci?.route ?? null,
    registryComponent: reg?.classic_hci?.component ?? null,
    routeHitsSelf: cfg.routePrefixes.map(p=>[p, findModuleConfigByRoute(p)?.moduleId ?? null]),
    classicRouteHit: findModuleConfigByRoute(cfg.classicRoute)?.moduleId ?? null,
    registryActions: reg ? (reg.actions ?? reg.ai_native?.actions ?? null) : null,
    registryKeys: reg ? Object.keys(reg) : null
  };
  out.metadata.push(meta);

  let handoff = 0, exec = 0;
  for (const intent of cfg.intents) {
    const aPath = join(SPEC,'actions',`${intent.action}.json`);
    const exists = actionNames.has(intent.action);
    const a = exists ? j(aPath) : null;
    const riskNum = a ? Number(String(a.risk).replace('L','')) : null;
    const inWl = whitelist.has(intent.action);
    const rec = {
      moduleId: id, intentId: intent.id, action: intent.action, exists, riskLevel: intent.riskLevel, specRisk: a?.risk ?? null,
      riskMatch: a ? riskNum===intent.riskLevel : null, capabilityType: a?.capability_type ?? null,
      requiresConfirmation: a?.requires_confirmation ?? null, requiresHumanApproval: a?.requires_human_approval ?? null,
      agentAllowed: a?.agent_allowed ?? null, inWhitelist: inWl, handoffOnly: !!intent.handoffOnly,
      hasInputs: !!intent.inputs, inputs: intent.inputs ?? [], resultColumns: intent.resultColumns ?? null,
      resultHint: intent.resultHint ?? null
    };
    out.actions.push(rec);
    if (intent.handoffOnly) handoff++; else exec++;
    if (exists && a.input_schema) {
      const isp = join('D:/dev/ddsoft-oa-service', a.input_schema);
      const isExists = existsSync(isp);
      if (!isExists) {
        out.inputs.push({ moduleId:id, action:intent.action, error:'input_schema file missing: '+a.input_schema });
      } else if (intent.inputs?.length || rec.capabilityType==='QUERY') {
        const sch = j(isp);
        const props = sch.properties ?? {};
        const required = sch.required ?? [];
        const missingInSchema = (intent.inputs ?? []).map(i=>i.name).filter(n=>!(n in props));
        const missingInIntent = Object.keys(props).filter(n=>!(intent.inputs ?? []).some(i=>i.name===n));
        const reqMissing = required.filter(n=>!(intent.inputs ?? []).some(i=>i.name===n));
        const reqNotMarked = (intent.inputs ?? []).filter(i=>required.includes(i.name) && !i.required).map(i=>i.name);
        const typeIssues = [];
        for (const inp of intent.inputs ?? []) {
          const p = props[inp.name]; if (!p) continue;
          const t = p.type;
          const types = Array.isArray(t)?t:[t];
          if (inp.boolean) { if (!types.includes('boolean')) typeIssues.push(inp.name+' boolean vs schema '+JSON.stringify(t)); }
          else if (inp.numeric) { if (!types.includes('integer') && !types.includes('number')) typeIssues.push(inp.name+' integer vs schema '+JSON.stringify(t)); }
          else { if (!types.includes('string')) typeIssues.push(inp.name+' string vs schema '+JSON.stringify(t)); }
          if (Array.isArray(p.enum) && !inp.options) typeIssues.push(inp.name+' schema enum '+JSON.stringify(p.enum)+' but no options');
        }
        out.inputs.push({ moduleId:id, action:intent.action, missingInSchema, missingInIntent, reqMissing, reqNotMarked, typeIssues, additionalProperties: sch.additionalProperties });
      }
    }
    if (rec.capabilityType==='QUERY' && !intent.handoffOnly && !(intent.resultColumns?.length)) {
      out.projection.push({ moduleId:id, intentId:intent.id, action:intent.action, resultHint:intent.resultHint ?? null, resultColumns:intent.resultColumns ?? null });
    }
  }
  out.handoff.push({ moduleId:id, total: cfg.intents.length, handoffOnly: handoff, executable: exec });
}

const moduleActionsCovered = new Set(out.actions.map(a=>a.action));
const relatedPrefixes = ['app.','carousel.','menu.','settings.','platform.','org.'];
const uncovered = [...actionNames].filter(n=>relatedPrefixes.some(p=>n.startsWith(p)) && !moduleActionsCovered.has(n)).sort();
out.uncoveredActions = uncovered;
out.whitelist = { size: whitelist.size, missingFromWhitelist: out.actions.filter(a=>!a.inWhitelist).map(a=>a.action) };

const probes = ['/app-admin','/svc/app-admin','/wecom/apps','/wecom/apps-standalone','/wecom/apps-standalone/list','/wecom','/wecom/chat',
 '/system/system/temp/migrate/user','/system/user','/svc/user','/system/system/temp/migrate/dept','/svc/dept','/system/system/temp/migrate/tenant','/system/system/temp/migrate/tenant-package','/svc/tenant',
 '/system/system/temp/migrate/post','/svc/post','/menu-admin','/menu-admin/home','/menu-admin/group-app-center2','/svc/menu','/role/role','/svc/role','/system/role','/portal/portal/carousel','/portal/carousel','/svc/basic','/svc/basic-copy'];
for (const p of probes) out.routes.push([p, findModuleConfigByRoute(p)?.moduleId ?? null]);

const arr = [...wlMatch[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
out.dupWhitelist = arr.filter((v,i)=>arr.indexOf(v)!==i);
console.log(JSON.stringify(out, null, 2));
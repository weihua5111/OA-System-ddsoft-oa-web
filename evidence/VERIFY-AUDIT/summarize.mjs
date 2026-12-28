import { readFileSync } from 'node:fs';
const r = JSON.parse(readFileSync('D:/dev/ddsoft-oa-web/evidence/VERIFY-AUDIT/audit-result.json','utf8'));
console.log('=== METADATA ===');
for (const m of r.metadata) console.log(JSON.stringify({id:m.moduleId,ui:m.uiSchemaId,uiOk:m.uiExists,feat:m.featureId,regOk:m.registryFeatureExists,uiFeatMatch:m.uiFeatureMatch,uiRoute:m.uiClassicRoute,cfgRoute:m.cfgClassicRoute,uiRouteMatch:m.uiClassicRouteMatch,uiComp:m.uiComponent,cfgComp:m.cfgClassicComponent,uiCompMatch:m.uiComponentMatch,compExists:m.classicComponentExists,regRoute:m.registryRoute,regComp:m.registryComponent,prefixSelf:m.routeHitsSelf,classicHit:m.classicRouteHit,regKeys:m.registryKeys}));
console.log('=== HANDOFF ==='); console.log(JSON.stringify(r.handoff));
console.log('=== ACTIONS ISSUES ===');
for (const a of r.actions) { if (!a.exists || a.riskMatch===false || !a.inWhitelist) console.log('ISSUE', JSON.stringify(a)); }
console.log('=== INPUTS ISSUES ===');
for (const i of r.inputs) { if (i.error || i.missingInSchema?.length || i.missingInIntent?.length || i.reqMissing?.length || i.reqNotMarked?.length || i.typeIssues?.length) console.log(JSON.stringify(i)); }
console.log('=== ALL INPUTS SUMMARY (query intents) ===');
for (const i of r.inputs) { if(!i.error) console.log(i.action, 'missingInSchema:',JSON.stringify(i.missingInSchema),'missingInIntent:',JSON.stringify(i.missingInIntent),'reqMissing:',JSON.stringify(i.reqMissing),'typeIssues:',JSON.stringify(i.typeIssues)); }
console.log('=== PROJECTION MISSING === count', r.projection.length);
for (const p of r.projection) console.log(p.moduleId, p.intentId, p.action, p.resultHint);
console.log('=== UNCOVERED SPEC ACTIONS ===', JSON.stringify(r.uncoveredActions));
console.log('=== WHITELIST ===', JSON.stringify(r.whitelist), 'dups', JSON.stringify(r.dupWhitelist));
console.log('=== ROUTES ===');
for (const [p,m] of r.routes) console.log(p, '=>', m);
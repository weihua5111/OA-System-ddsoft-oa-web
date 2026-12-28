import { MODULE_AI_NATIVE_CONFIGS } from './registry.bundle.mjs';
for (const c of MODULE_AI_NATIVE_CONFIGS){
  const total=c.intents.length;
  const ho=c.intents.filter(i=>i.handoffOnly).length;
  const withInputs=c.intents.filter(i=>!i.handoffOnly && (i.inputs||[]).length>0).length;
  const withCols=c.intents.filter(i=>i.resultColumns&&i.resultColumns.length).length;
  const writes=c.intents.filter(i=>i.riskLevel>0);
  console.log(`${c.moduleId} | total=${total} handoff=${ho} exec=${total-ho} withInputs=${withInputs} withResultColumns=${withCols} writeIntents=${writes.length} | prefixes=${JSON.stringify(c.routePrefixes)}`);
  for (const i of c.intents.filter(x=>x.riskLevel>0 && !x.handoffOnly)) console.log('   EXEC_WRITE', i.action, 'risk', i.riskLevel, 'inputs', JSON.stringify((i.inputs||[]).map(x=>x.name)));
}
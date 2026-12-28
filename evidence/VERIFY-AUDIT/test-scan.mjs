import { readFileSync } from 'node:fs';
const t = readFileSync('D:/dev/ddsoft-oa-web/src/views/_business/ai-native-shell/__tests__/moduleAiNativeAdmin.spec.ts','utf8');
console.log('lines', t.split('\n').length, 'has mount:', /mount\(|ModuleAiNativeEntry|extractRows|resultColumns|handoffReason\b/.test(t));
console.log('mentions ModuleAiNativeEntry:', t.includes('ModuleAiNativeEntry'));
console.log('mentions resultColumns:', t.includes('resultColumns'));
console.log('mentions extractRows:', t.includes('extractRows'));
console.log('mentions spec/actions:', t.includes('spec/actions'));
const r = readFileSync('D:/dev/ddsoft-oa-web/src/views/_business/ai-native-shell/__tests__/moduleAiNative.spec.ts','utf8');
console.log('moduleAiNative.spec mentions ModuleAiNativeEntry:', r.includes('ModuleAiNativeEntry'), 'mount:', /mount\(/.test(r));
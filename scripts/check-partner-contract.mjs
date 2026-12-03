/**
 * 伙伴模块后端契约文档 —— 交叉校验器
 *
 * 为什么要有这个脚本：这套文档是「给后端照着做」的真源，手写的资源名 / 路径 / 附录编号
 * 一定会随前端演进悄悄过期。校验器把文档与前端真源（demo 模块、source.ts datasets）
 * 逐条比对，不一致就报错，而不是等到联调才发现。
 *
 * 用法：node scripts/check-partner-contract.mjs
 * 退出码：0 = 全通过；1 = 有不一致
 *
 * 适用范围提示（20261203 开源就绪度审计 m-14）：本脚本的输入 `docs/partner-backend-contract/`
 * 共 10 份文档，全部在本地工作目录里、**未随公开仓库发布**
 * （`git ls-files docs/partner-backend-contract | wc -l` = 0，磁盘 = 10）。
 * 且仓内没有任何调用方：`package.json` scripts、`.github/workflows/*.yml`、`scripts/lint-staged.sh`
 * 均未引用本脚本，仓库根目录也没有文档指向它——所以它在公开仓库里是一枚「必然报 10 条缺文档」
 * 的孤儿校验器。保留它是因为内部工作副本里它确实有用；是否在公开版改为
 * 「输入缺失即跳过并 exit 0」或直接出库，留给负责人决定，不在本轮擅自动作。
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DOC_DIR = path.join(ROOT, 'docs/partner-backend-contract');
const APP_DIR = path.join(DOC_DIR, 'appendix');
const VOLUMES = [
  '00-公共约定.md',
  '01-伙伴主档与准入治理域.md',
  '02-寻源履约与结算域.md',
  '03-渠道授权与价盘域.md',
  '04-激励返利与配额域.md',
  '05-机会服务与治理域.md',
  '06-采购门户域.md'
];

const errors = [];
const warns = [];
const notes = [];

function read(p) {
  return fs.readFileSync(p, 'utf8');
}

/* 读前端真源 */
const sourceSrc = read(path.join(ROOT, 'src/views/partner/demo/source.ts'));
const datasets = [...sourceSrc.matchAll(/\[\s*(\w+)\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*\]/g)].map(m => ({
  container: m[1],
  collection: m[2],
  resource: m[3]
}));
const datasetResources = new Set(datasets.map(d => d.resource));

const partnerApi = read(path.join(ROOT, 'src/service/api/partner.ts'));
const bridgePaths = [...partnerApi.matchAll(/url:\s*`([^`]+)`/g)].map(m => m[1]);

/* 读附录 */
const appendixA = read(path.join(APP_DIR, 'A-资源字段字典.md'));
const appendixB = read(path.join(APP_DIR, 'B-数据域到接口族对照表.md'));

/** 附录 A 的资源条目：{ id: 'A.12', resource: 'info', iface: 'Partner' } */
const entries = [];
for (const line of appendixA.split(/\r?\n/)) {
  const m = /^##\s+(A\.\d+)\s+(\w+)　`(\w+)`/.exec(line);
  if (m) entries.push({ id: m[1], resource: m[2], iface: m[3] });
}
/** 附录 A 的专项族条目：{ id: 'A.100.3', family: 'fulfillment' } */
const families = [];
for (const line of appendixA.split(/\r?\n/)) {
  const m = /^##\s+(A\.100\.\d+)\s+专项族\s+`(\w+)`/.exec(line);
  if (m) families.push({ id: m[1], family: m[2] });
}
const entryIds = new Set(entries.map(e => e.id));
const familyIds = new Set(families.map(f => f.id));
const entryResources = new Set(entries.map(e => e.resource));
const familyNames = new Set(families.map(f => f.family));

/* 读正文 */
const docs = new Map();
for (const v of VOLUMES) {
  const p = path.join(DOC_DIR, v);
  if (!fs.existsSync(p)) {
    errors.push(`缺文档：docs/partner-backend-contract/${v}`);
    continue;
  }
  docs.set(v, read(p));
}
const readme = read(path.join(DOC_DIR, 'README.md'));

/* 校验 1：各卷资源表里的资源名必须在附录 A，且「通用」行必须在 datasets 里 */
for (const [name, text] of docs) {
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    // 资源表行：| `resource` | `table` | 期次 | 权限 |（可带「通用 / 专项」接入列）
    const cells = line
      .split('|')
      .map(c => c.trim())
      .filter((c, i, arr) => c !== '' && i > 0 && i < arr.length - 1);
    if (cells.length < 2) continue;
    const resource = cells[0].replace(/`/g, '');
    if (!/^\w+$/.test(resource)) continue;
    if (!/^`[\w_]+`$/.test(cells[1])) continue;
    const table = cells[1].replace(/`/g, '');
    if (!entryResources.has(resource)) {
      errors.push(`${name}：资源表里的 \`${resource}\` 不在附录 A（前端没有这个资源）`);
      continue;
    }
    const mode = cells.find(c => c === '通用' || c === '专项');
    const isGeneral = mode !== '专项';
    if (isGeneral && !datasetResources.has(resource)) {
      errors.push(
        `${name}：\`${resource}\` 标为「通用」但不在前端 datasets 里 ⇒ 通用 CRUD 接口对它无效（前端不会调 /partner/${resource}/list），应标「专项」`
      );
    }
    if (!isGeneral && datasetResources.has(resource)) {
      errors.push(`${name}：\`${resource}\` 标为「专项」但它其实在 datasets 里（前端会调通用接口），应标「通用」`);
    }
    const id = entries.find(e => e.resource === resource).id;
    // 表名必须与附录 A 一致
    const aLine = appendixA.split(/\r?\n/).find(l => l.startsWith(`## ${id} `));
    if (aLine) {
      const t = /建议表 `([^`]+)`/.exec(aLine);
      if (t && t[1] !== table && !t[1].includes('待定')) {
        errors.push(`${name}：\`${resource}\` 表名与附录 A 不一致（文档 ${table} / 附录 ${t[1]}）`);
      }
    }
  }
}

/* 校验 2：附录 B 的 56 行资源必须都在附录 A 里有字段 */
const bRows = appendixB
  .split(/\r?\n/)
  .filter(l => /^\|\s*`\w+\.\w+`\s*\|/.test(l));
notes.push(`附录 B 的前端数据集：${bRows.length} 个`);
for (const row of bRows) {
  const m = /`(\w+)`\s*\|\s*`GET \/partner\/(\w+)\/list`/.exec(row);
  if (!m) continue;
  const resource = m[2];
  if (!entryResources.has(resource)) {
    errors.push(`附录 B：\`${resource}\` 在附录 A 里没有字段条目`);
  }
}
if (bRows.length !== datasetResources.size) {
  errors.push(`附录 B 行数 ${bRows.length} ≠ 前端 datasets 资源数 ${datasetResources.size}`);
}

/* 校验 3：文档里 `/partner/{x}` 的第一段必须是已知资源名或专项族 */
/**
 * 只校验 第一段：`/partner/{resource}/list` 的第一段是资源名；
 * `/partner/{family}/{子资源}/{动作}` 的第一段是专项族，其余段是子路径，不再校验。
 * 这一条专治「把 camelCase 资源名写成 kebab-case」这类会 404 的错
 * （例：前端资源名是 priceAgreement，文档写成 /partner/price-agreement ⇒ 404）。
 */
const knownPathSegs = new Set([...datasetResources, ...familyNames]);
const pathRe = /`(\/partner\/[A-Za-z0-9_{}/-]+)`/g;
function checkPath(where, raw) {
  const segs = raw.split('/').filter(Boolean); // ['partner', x, ...]
  const first = segs[1];
  if (!first) return;
  if (first.startsWith('{')) return;
  if (knownPathSegs.has(first)) return;
  // 找最接近的候选，给出可改的写法
  const near = [...knownPathSegs].filter(s => s.toLowerCase() === first.toLowerCase().replace(/-/g, ''));
  const hint = near.length ? `（是不是想写 \`/partner/${near[0]}\`？）` : '';
  errors.push(`${where}：路径 \`${raw}\` 的第一段 \`${first}\` 不是已知资源名或专项族${hint}`);
}
for (const [name, text] of docs) {
  for (const m of text.matchAll(pathRe)) checkPath(name, m[1]);
}

/* 校验 4：文档引用的附录编号必须真实存在 */
for (const [name, text] of docs) {
  for (const m of text.matchAll(/附录\s*(A\.\d+(?:\.\d+)?)/g)) {
    const id = m[1];
    if (id.startsWith('A.100')) {
      if (!familyIds.has(id)) errors.push(`${name}：引用的附录编号 ${id} 不存在（专项族）`);
    } else if (!entryIds.has(id)) {
      errors.push(`${name}：引用的附录编号 ${id} 不存在`);
    }
  }
}

/* 校验 5：README 的接口索引里出现的路径同样要合法 */
for (const m of readme.matchAll(pathRe)) checkPath('README', m[1]);

/* 校验 6：前端桥接层的 4 个接口路径必须被文档覆盖 */
for (const p of bridgePaths) {
  const norm = p.replace(/\{resource\}/g, '{resource}');
  const covered = [...docs.values()].some(t => t.includes(norm) || t.includes('/partner/{resource}'));
  if (!covered) errors.push(`前端桥接接口 \`${p}\` 在文档里没有对应说明`);
}
notes.push(`前端桥接接口：${bridgePaths.length} 个（${bridgePaths.join('、')}）`);

/* 校验 7：附录 A 每个资源都要有期次与表名 */
let noPhase = 0;
let noTable = 0;
const aLines = appendixA.split(/\r?\n/);
for (const e of entries) {
  const i = aLines.findIndex(l => l.startsWith(`## ${e.id} `));
  if (i < 0) continue;
  const head = aLines.slice(i, i + 4).join('\n');
  if (!/期次\s+\S/.test(head)) {
    noPhase += 1;
    errors.push(`附录 A：${e.id} ${e.resource} 缺期次`);
  }
  if (!/建议表\s+`[^`]+`/.test(head)) {
    noTable += 1;
    errors.push(`附录 A：${e.id} ${e.resource} 缺建议表`);
  }
}
notes.push(`附录 A 通用资源条目：${entries.length} 个；专项族：${families.length} 个`);
notes.push(`附录 A 缺期次 ${noPhase} 个；缺建议表 ${noTable} 个`);

/* 校验 8：专项族必须都有路径前缀 */
let noPrefix = 0;
for (const f of families) {
  const i = aLines.findIndex(l => l.startsWith(`## ${f.id} `));
  if (i < 0) continue;
  const head = aLines[i];
  if (!/路径前缀\s+`\/partner\//.test(head)) {
    noPrefix += 1;
    errors.push(`附录 A：${f.id} 专项族 ${f.family} 缺路径前缀`);
  }
}
notes.push(`专项族缺路径前缀：${noPrefix} 个`);

/* 校验 9：字段级三方比对（附录 md ↔ 前端 interface ↔ contract.json） */
/**
 * 为什么独立再解析一遍前端：生成器可能有抽取 bug（漏字段、类型截断、必填判反）。
 * 这里用另一套实现直接读前端 interface，与附录 md 的表逐字段比对，
 * 任何一处不一致都报错 —— 这是「任何 AI 照着做都能做对」的最后一道闸。
 */
const DEMO_DIR = path.join(ROOT, 'src/views/partner/demo');

/** 独立解析前端 interface：返回 Map<`${file}::${iface}`, [{name,type,required}]> */
function parseFrontInterfaces() {
  const out = new Map();
  for (const file of fs.readdirSync(DEMO_DIR).filter(f => f.endsWith('.ts'))) {
    const src = fs.readFileSync(path.join(DEMO_DIR, file), 'utf8');
    const re = /export\s+interface\s+(\w+)(?:\s+extends\s+[\w,\s]+)?\s*\{/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      const name = m[1];
      // 从 { 之后按花括号深度取到配对的 }
      let i = re.lastIndex;
      let depth = 1;
      while (i < src.length && depth > 0) {
        if (src[i] === '{') depth += 1;
        else if (src[i] === '}') depth -= 1;
        i += 1;
      }
      const body = src.slice(re.lastIndex, i - 1);
      const fields = [];
      let d = 0;
      let buf = '';
      const flush = () => {
        const line = buf.trim();
        buf = '';
        if (!line || d !== 0) return;
        const fm = /^([A-Za-z_$][\w$]*)(\?)?\s*:\s*(.+?);?$/.exec(line);
        if (fm) fields.push({ name: fm[1], type: fm[3].replace(/;$/, '').trim(), required: fm[2] !== '?' });
      };
      for (const ch of body) {
        if (ch === '{' || ch === '[') d += 1;
        if (ch === '}' || ch === ']') d -= 1;
        if (ch === '\n' && d === 0) flush();
        else buf += ch;
      }
      flush();
      out.set(`${file}::${name}`, fields);
    }
  }
  return out;
}

/** 解析附录 A 的字段表：资源节 + 专项族节 */
function parseAppendixFields() {
  const byResource = new Map(); // resource -> {iface, file, fields}
  const bySpecial = new Map(); // `${family}::${iface}` -> fields
  let curRes = null;
  let curFamily = null;
  let curIface = null;
  // md 表格里 | 被转义成 \|，比对前要还原，否则联合类型全部误判
  const unesc = s => s.replace(/\\\|/g, '|').replace(/\\`/g, '`').replace(/\\\\/g, '\\');
  for (const line of appendixA.split(/\r?\n/)) {
    const r = /^##\s+A\.\d+\s+(\w+)　`(\w+)`/.exec(line);
    if (r) {
      curRes = r[1];
      curFamily = null;
      curIface = null;
      byResource.set(curRes, { iface: r[2], file: null, fields: [] });
      continue;
    }
    // 真源行给出确切的 demo 文件 —— 同名 interface 在多个模块里都有，必须按它定位
    const src = /^>\s*真源：`src\/views\/partner\/demo\/([\w.-]+)`/.exec(line);
    if (src && curRes) {
      byResource.get(curRes).file = src[1];
      continue;
    }
    const f = /^##\s+A\.100\.\d+\s+专项族\s+`(\w+)`/.exec(line);
    if (f) {
      curFamily = f[1];
      curRes = null;
      curIface = null;
      continue;
    }
    const s = /^###\s+(\w+)\s*$/.exec(line);
    if (s && curFamily) {
      curIface = s[1];
      bySpecial.set(`${curFamily}::${curIface}`, []);
      continue;
    }
    if (/^#{1,3} /.test(line)) {
      curRes = null;
      curIface = null;
      continue;
    }
    const row = /^\|\s*`(\w+)`\s*\|\s*`([^`]+)`\s*\|\s*(是|否)\s*\|/.exec(line);
    if (!row) continue;
    const rec = { name: row[1], type: unesc(row[2]), required: row[3] === '是' };
    if (curRes) byResource.get(curRes).fields.push(rec);
    else if (curFamily && curIface) bySpecial.get(`${curFamily}::${curIface}`).push(rec);
  }
  return { byResource, bySpecial };
}

const front = parseFrontInterfaces();
const { byResource, bySpecial } = parseAppendixFields();
let fieldChecks = 0;

function diffFields(label, docFields, frontFields) {
  if (!frontFields) {
    errors.push(`${label}：前端找不到对应 interface（附录写了前端没有的形状）`);
    return;
  }
  const dm = new Map(docFields.map(f => [f.name, f]));
  const fm = new Map(frontFields.map(f => [f.name, f]));
  for (const [n, f] of fm) {
    const d = dm.get(n);
    if (!d) {
      errors.push(`${label}：附录缺字段 \`${n}\`（前端有）`);
      continue;
    }
    if (d.type !== f.type) errors.push(`${label}.${n}：类型不一致（附录 ${d.type} / 前端 ${f.type}）`);
    if (d.required !== f.required) errors.push(`${label}.${n}：必填不一致（附录 ${d.required} / 前端 ${f.required}）`);
    fieldChecks += 1;
  }
  for (const n of dm.keys()) if (!fm.has(n)) errors.push(`${label}：附录多出字段 \`${n}\`（前端无）`);
}

// 9a. 通用资源：附录 A 的每个资源节 vs 前端 interface（按真源行的文件精确定位）
for (const [resource, info] of byResource) {
  if (!info.file) {
    errors.push(`A/${resource}：附录缺「真源」行，无法定位前端 interface`);
    continue;
  }
  diffFields(`A/${resource}`, info.fields, front.get(`${info.file}::${info.iface}`));
}

// 9b. 专项族：附录 A.100 的每个 interface vs 前端（按族定位源模块）
const specialSrc = read(path.join(ROOT, 'scripts/gen-partner-contract.mjs'));
const specialRows = [...specialSrc.matchAll(/\['(\w+)',\s*'(\w+)',\s*'([\w.-]+)'\]/g)].map(m => ({
  family: m[1],
  iface: m[2],
  file: m[3]
}));
for (const row of specialRows) {
  const key = `${row.family}::${row.iface}`;
  const docFields = bySpecial.get(key);
  if (!docFields) {
    errors.push(`A.100/${key}：附录缺该专项 interface 的字段表`);
    continue;
  }
  diffFields(`A.100/${key}`, docFields, front.get(`${row.file}::${row.iface}`));
}

// 9c. contract.json 必须与附录 md、前端三方一致
const contractPath = path.join(APP_DIR, 'contract.json');
if (!fs.existsSync(contractPath)) {
  errors.push('缺 appendix/contract.json（跑 node scripts/gen-partner-contract.mjs 生成）');
} else {
  const cj = JSON.parse(read(contractPath));
  if (cj.resources.length !== byResource.size) {
    errors.push(`contract.json 资源数 ${cj.resources.length} ≠ 附录 A 资源节 ${byResource.size}`);
  }
  for (const r of cj.resources) {
    const doc = byResource.get(r.resource);
    if (!doc) {
      errors.push(`contract.json/${r.resource}：附录 A 无此资源节`);
      continue;
    }
    diffFields(`json/${r.resource}`, r.fields, front.get(`${r.demoFile}::${r.interface}`));
    const jm = new Map(r.fields.map(f => [f.name, f]));
    for (const d of doc.fields) {
      const j = jm.get(d.name);
      if (!j) errors.push(`json/${r.resource}：缺附录里的字段 ${d.name}`);
      else if (j.type !== d.type || j.required !== d.required) {
        errors.push(`json/${r.resource}.${d.name}：与附录 md 不一致`);
      }
    }
  }
  if (cj.datasets.length !== datasetResources.size) {
    errors.push(`contract.json datasets ${cj.datasets.length} ≠ 前端 datasets ${datasetResources.size}`);
  }
  if (cj.envelope.pageSizeMin < 500) errors.push('contract.json pageSizeMin < 500（前端固定请求 500）');
  for (const sp of cj.specials) {
    for (const it of sp.interfaces) {
      const docFields = bySpecial.get(`${sp.family}::${it.name}`);
      if (!docFields) {
        errors.push(`json/${sp.family}/${it.name}：附录 A.100 无此字段表`);
        continue;
      }
      diffFields(`json/${sp.family}/${it.name}`, it.fields, front.get(`${it.demoFile}::${it.name}`));
    }
  }
  notes.push(`contract.json：${cj.resources.length} 资源 / ${cj.specials.length} 专项族 / ${cj.datasets.length} 数据集`);
}
notes.push(`字段级比对：${fieldChecks} 个字段逐条核过（名/类型/必填）`);

/* 输出 */
console.log('=== 伙伴契约文档 · 交叉校验 ===');
for (const n of notes) console.log(`  · ${n}`);
if (warns.length) {
  console.log('\n--- 警告 ---');
  for (const w of warns) console.log(`  ! ${w}`);
}
if (errors.length) {
  console.log(`\n--- 不一致（${errors.length}） ---`);
  for (const e of errors) console.log(`  ✗ ${e}`);
  console.log('\n结果：未通过');
  process.exit(1);
}
console.log('\n结果：全部通过 ✅');

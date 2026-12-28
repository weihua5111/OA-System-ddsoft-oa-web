<script setup lang="ts">
// 20261225-chenweihua：FE-W37-02 缺陷认定与穿行测试。
// 缺陷列表（等级徽标/来源/单位/认定依据展开）+ 详情抽屉（AI 定级建议、确认等级、改级理由、重大缺陷决策认定表单）；
// 穿行测试（样本量计算器、轨迹时间线、底稿附件、结论）；信息系统排查；七类控制措施嵌入矩阵；嵌入拦截规则。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AuditGlyph from '../components/AuditGlyph.vue';
import DefenseLineTag from '../components/DefenseLineTag.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import AiAdvice from '../components/AiAdvice.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import RiskBar from '../components/RiskBar.vue';
import { icsCoreApi } from '../api/ics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import type { ControlMatrixRow, DefectLevel, EmbedRule, IcsDefect, IsScan, Walkthrough } from '../demo/ext/ics-core';
import { DEFECT_LEVEL_MAP } from '../demo/ext/ics-core';
import type { AiAdviceData } from '../types-grc';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'IcsDefect' });

// B 批：缺陷台账内存态编辑/删除宿主（列 render 先于下方定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

const loading = ref(false);
const err = ref('');
const activeTab = ref('defect');
const defects = ref<IcsDefect[]>([]);
const walkthroughs = ref<Walkthrough[]>([]);
const scans = ref<IsScan[]>([]);
const matrix = ref<ControlMatrixRow[]>([]);
const rules = ref<EmbedRule[]>([]);
const query = reactive({ level: '', source: '', keyword: '' });

const levelOptions = [
  { label: DEFECT_LEVEL_MAP.MAJOR, value: 'MAJOR' },
  { label: DEFECT_LEVEL_MAP.IMPORTANT, value: 'IMPORTANT' },
  { label: DEFECT_LEVEL_MAP.GENERAL, value: 'GENERAL' }
];

const filteredDefects = computed(() =>
  defects.value.filter(d => {
    if (query.level && d.level !== query.level) return false;
    if (query.source && d.source !== query.source) return false;
    const text = query.keyword.trim().toLowerCase();
    if (text && !`${d.title} ${d.org} ${d.code}`.toLowerCase().includes(text)) return false;
    return true;
  })
);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [dp, wt, sc, mx, rl] = await Promise.all([
      icsCoreApi.defect.page({ pageNum: 1, pageSize: 50 }),
      icsCoreApi.walkthrough.list(),
      icsCoreApi.scan.list(),
      icsCoreApi.controlMatrix(),
      icsCoreApi.embedRule.list()
    ]);
    defects.value = dp.rows;
    walkthroughs.value = wt;
    scans.value = sc;
    matrix.value = mx;
    rules.value = rl;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

const C11_TITLE_MAP = {
  id: '编号',
  code: '缺陷编号',
  title: '缺陷标题',
  org: '责任单位',
  level: '认定等级',
  suggestLevel: 'AI建议等级',
  confirmLevel: '确认等级',
  source: '来源',
  status: '状态',
  description: '缺陷描述',
  basis: '认定依据',
  deviationReason: '改级理由',
  decisionMeetingNo: '重大缺陷决策会议',
  decisionAt: '决策时间',
  decisionBy: '决策人',
  confidence: '置信度',
  createdAt: '登记时间',
  ownerName: '责任人',
  anchors: '锚点',
  walkthroughNo: '穿行编号',
  controlName: '控制名称',
  conclusion: '测试结论',
  sampleSize: '样本量',
  scanNo: '排查编号',
  systemName: '系统名称',
  result: '排查结果',
  ruleCode: '规则编码',
  ruleName: '规则名称',
  enabled: '是否启用',
  hitCount: '命中次数',
  createdAtText: '时间'
};

function matchDefectFilter(d: IcsDefect): boolean {
  if (query.level && d.level !== query.level) return false;
  if (query.source && d.source !== query.source) return false;
  const text = query.keyword.trim().toLowerCase();
  if (text && !`${d.title} ${d.org} ${d.code}`.toLowerCase().includes(text)) return false;
  return true;
}

async function exportDefects(): Promise<void> {
  try {
    const page = await icsCoreApi.defect.page({ pageNum: 1, pageSize: 5000 });
    const list = page.rows.filter(matchDefectFilter);
    exportRowsAuto({
      fileBase: 'ICS缺陷认定台账',
      title: '内部控制缺陷认定台账（当前筛选全量）',
      rows: list as unknown as Record<string, unknown>[],
      titleMap: C11_TITLE_MAP
    });
    toastOk(`已导出 ${list.length} 条缺陷记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

onMounted(load);

// ---------------- 详情抽屉 / 定级确认 ----------------

const detail = reactive({
  show: false,
  item: null as IcsDefect | null,
  confirmLevel: '' as DefectLevel | '',
  reason: '',
  meetingNo: '',
  meetingAt: '',
  meetingBy: ''
});

const advice = computed<AiAdviceData | null>(() => {
  const d = detail.item;
  if (!d) return null;
  return {
    title: 'AI 定级建议',
    text: `依据缺陷要素与现行认定标准锚点比对，建议定级为「${DEFECT_LEVEL_MAP[d.suggestLevel]}」；命中 ${d.anchors.length} 项锚点，最终等级由人工确认。`,
    basis: d.anchors.map(a => `${a.dimension}：${a.anchorText}（实测 ${a.actualValue}）`),
    confidence: d.confidence,
    mode: '规则引擎 + 历史样本比对',
    actionLabel: '采纳建议等级'
  };
});

function openDetail(d: IcsDefect): void {
  detail.item = d;
  detail.confirmLevel = d.confirmLevel || d.suggestLevel;
  detail.reason = d.deviationReason;
  detail.meetingNo = d.decisionMeetingNo;
  detail.meetingAt = d.decisionAt;
  detail.meetingBy = d.decisionBy;
  detail.show = true;
}

function exportDetail(): void {
  if (!detail.item) return;
  exportRowsAuto({
    fileBase: `ICS缺陷-${detail.item.code}`,
    title: '内部控制缺陷认定记录',
    rows: [detail.item] as unknown as Record<string, unknown>[],
    titleMap: C11_TITLE_MAP
  });
  toastOk('已导出当前缺陷记录（CSV）');
}

async function submitConfirm(): Promise<void> {
  if (!detail.item) return;
  if (!detail.confirmLevel) {
    toastError('请选择确认等级');
    return;
  }
  if (detail.confirmLevel !== detail.item.suggestLevel && !detail.reason.trim()) {
    toastError('确认等级与 AI 建议不一致时，必须填写偏离理由');
    return;
  }
  if (detail.confirmLevel === 'MAJOR') {
    if (!detail.meetingNo.trim() || !detail.meetingAt.trim() || !detail.meetingBy.trim()) {
      toastError('重大缺陷必须登记决策机构会议号、认定时间与决策人');
      return;
    }
  }
  try {
    await icsCoreApi.defect.confirm(detail.item.id, {
      confirmLevel: detail.confirmLevel,
      deviationReason: detail.reason,
      meetingNo: detail.meetingNo,
      meetingAt: detail.meetingAt,
      meetingBy: detail.meetingBy
    });
    toastOk('缺陷等级已确认');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 样本量计算器 ----------------

const sampleCalc = reactive({
  controlType: 'MANUAL' as 'AUTO' | 'MANUAL',
  frequency: 'MONTHLY',
  annualCount: 5,
  samples: 0,
  basis: ''
});

async function runCalc(): Promise<void> {
  try {
    const r = await icsCoreApi.walkthrough.calcSample(
      sampleCalc.controlType,
      sampleCalc.frequency,
      sampleCalc.annualCount
    );
    sampleCalc.samples = r.samples;
    sampleCalc.basis = r.basis;
  } catch (e) {
    toastError(e);
  }
}

onMounted(runCalc);

const frequencyOptions = [
  { label: '年度', value: 'ANNUAL' },
  { label: '季度', value: 'QUARTERLY' },
  { label: '月度', value: 'MONTHLY' },
  { label: '周', value: 'WEEKLY' },
  { label: '每日', value: 'DAILY' },
  { label: '一日多次', value: 'MULTI_DAILY' },
  { label: '不定期', value: 'IRREGULAR' }
];

const conclusionMap: Record<string, string> = {
  EFFECTIVE: '有效',
  DEFICIENT_DESIGN: '设计缺陷',
  DEFICIENT_EXEC: '执行缺陷',
  NA: '不适用'
};

function missingAttachments(w: Walkthrough): boolean {
  return w.attachments.some(a => a.missing);
}

// ---------------- 排查 / 矩阵 / 规则 ----------------

async function toggleScan(s: IsScan): Promise<void> {
  try {
    await icsCoreApi.scan.toggle(s.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

const measureLabels = ['职务分离', '授权审批', '会计系统', '财产保护', '预算控制', '运营分析', '绩效考评'];

const matrixRate = computed(() => {
  const should = matrix.value.filter(m => m.embedPolicy || m.embedSystem);
  const embedded = should.filter(m => (m.embedPolicy && m.embedSystem) || m.embedPolicy || m.embedSystem);
  const rate = should.length ? Math.round((embedded.length / should.length) * 100) : 0;
  return { should: should.length, embedded: embedded.length, rate };
});

const domainSummary = computed(() => {
  const map = new Map<string, { should: number; embedded: number }>();
  matrix.value.forEach(m => {
    const cur = map.get(m.domain) || { should: 0, embedded: 0 };
    if (m.embedPolicy || m.embedSystem) cur.should += 1;
    if (m.embedPolicy && m.embedSystem) cur.embedded += 1;
    map.set(m.domain, cur);
  });
  return [...map.entries()].map(([domain, v]) => ({
    domain,
    ...v,
    rate: v.should ? Math.round((v.embedded / v.should) * 100) : 0
  }));
});

async function toggleRule(r: EmbedRule): Promise<void> {
  try {
    await icsCoreApi.embedRule.toggle(r.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

const ruleModeMap: Record<EmbedRule['mode'], string> = { HARD: '硬拦截', SOFT: '软提醒', GRAY: '灰度记录' };
const ruleToneMap: Record<EmbedRule['mode'], 'red' | 'yellow' | 'neutral'> = {
  HARD: 'red',
  SOFT: 'yellow',
  GRAY: 'neutral'
};
const ruleTone = (m: EmbedRule['mode']) => ruleToneMap[m];

const ruleTrial = reactive({ show: false, rule: null as EmbedRule | null, bizDesc: '' });

function openTrial(r: EmbedRule): void {
  ruleTrial.rule = r;
  ruleTrial.bizDesc = '';
  ruleTrial.show = true;
}

interface TrialRecord {
  id: string;
  ruleCode: string;
  bizDesc: string;
  hit: boolean;
  matched: string[];
  at: string;
}
const trialRecords = ref<TrialRecord[]>([]);

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 规则试算：基于规则条件要素对示例文本做确定性匹配，并在当前会话留痕 */
function runTrial(): void {
  const rule = ruleTrial.rule;
  if (!rule) return;
  const desc = ruleTrial.bizDesc.trim();
  if (!desc) {
    toastError('请先填写单据 / 事项示例');
    return;
  }
  const stopWords = new Set(['规则', '条件', '必须', '应当', '以及', '或者', '的', '与', '和', '且', '或', '时']);
  const tokens = Array.from(new Set(rule.condition.match(/[一-龥A-Za-z0-9]{2,}/g) || [])).filter(
    t => !stopWords.has(t)
  );
  const matched = tokens.filter(t => desc.includes(t));
  const hit = matched.length > 0;
  trialRecords.value.unshift({
    id: `TR-${Date.now()}`,
    ruleCode: rule.code,
    bizDesc: desc,
    hit,
    matched,
    at: nowText()
  });
  toastOk(hit ? `试算完成：命中 ${matched.length} 个条件要素，记录已留存` : '试算完成：未命中规则条件要素，记录已留存');
}

const currentTrialRecords = computed(() =>
  ruleTrial.rule ? trialRecords.value.filter(r => r.ruleCode === ruleTrial.rule?.code) : []
);

// ---------------- 排查异常生成缺陷草稿（前端演示数据更新） ----------------

const generatedScanIds = ref<string[]>([]);

function generateDefectFromScan(s: IsScan): void {
  if (generatedScanIds.value.includes(s.id)) return;
  const code = `DEF-IS-${Date.now().toString().slice(-6)}`;
  const defect: IcsDefect = {
    id: `def-is-${Date.now()}`,
    code,
    level: 'GENERAL',
    source: '信息系统排查',
    org: s.org,
    title: `${s.systemName} · ${s.checkItem}`,
    desc: s.problem || `信息系统排查发现异常：${s.checkItem}（检查人 ${s.checker}，${s.checkAt}）`,
    anchors: [],
    suggestLevel: 'GENERAL',
    confirmLevel: '',
    confidence: 55,
    deviationReason: '',
    decisionMeetingNo: '',
    decisionAt: '',
    decisionBy: '',
    status: 'PENDING'
  };
  defects.value.unshift(defect);
  generatedScanIds.value.push(s.id);
  toastOk(`已生成缺陷草稿 ${code}，可在“缺陷认定”页签处理`);
}

// ---------------- 穿行测试底稿提交（前端状态流转 + 轨迹） ----------------

const submittedWalkIds = ref<string[]>([]);

function submitWalkthrough(w: Walkthrough): void {
  if (submittedWalkIds.value.includes(w.id)) return;
  submittedWalkIds.value.push(w.id);
  w.trail.push({ node: '底稿提交', at: nowText(), by: '当前审计人员' });
  toastOk(`穿行测试底稿 ${w.code} 已提交，轨迹已记录`);
}

const defectColumns = [
  { title: '编号', key: 'code', width: 130, render: (r: IcsDefect) => h('span', { class: 'mono' }, r.code) },
  {
    title: '缺陷事项',
    key: 'title',
    minWidth: 220,
    render: (r: IcsDefect) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.title), h('div', { class: 'sub' }, r.desc)])
  },
  {
    title: '等级',
    key: 'level',
    width: 100,
    render: (r: IcsDefect) =>
      h(DefenseLineTag, { kind: 'IC_DEFECT', code: r.level, text: DEFECT_LEVEL_MAP[r.level] })
  },
  { title: '来源', key: 'source', width: 100 },
  { title: '单位', key: 'org', width: 140 },
  {
    title: '认定依据（命中锚点）',
    key: 'anchors',
    minWidth: 260,
    render: (r: IcsDefect) =>
      h(
        'div',
        {},
        r.anchors.map((a, i) =>
          h('div', { class: 'anchor', key: i }, [
            h('span', { class: 'anchor-dim' }, a.dimension),
            h('span', {}, a.anchorText),
            h('span', { class: 'anchor-val' }, `实测：${a.actualValue}`)
          ])
        )
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: IcsDefect) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.status === 'CONFIRMED' ? 'success' : 'warning' }, () =>
        r.status === 'CONFIRMED' ? '已确认' : '待认定'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 188,
    render: (r: IcsDefect) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '认定'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => gapBHost.value?.openEdit(r) },
          () => '编辑'
        ),
        h(GapBConfirmButton, {
          text: '删除',
          type: 'error',
          size: 'tiny',
          title: `确认删除缺陷「${r.code}」？仅删除当前页面内存态记录，刷新后复位。`,
          onConfirm: () => gapBHost.value?.remove(r)
        })
      ])
  }
];

// B 批：缺陷内存态编辑字段（新增仍走既有扫描生成/认定流程，删除走二次确认）
const gapBLevelOptions = Object.entries(DEFECT_LEVEL_MAP).map(([value, label]) => ({
  label: String(label),
  value
}));
const gapBDefectFields: GapBField[] = [
  { key: 'code', label: '缺陷编号', required: true },
  { key: 'title', label: '缺陷标题', required: true, span: 2 },
  { key: 'org', label: '责任单位' },
  { key: 'source', label: '来源' },
  { key: 'level', label: '缺陷等级', type: 'select', options: gapBLevelOptions },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { label: '待认定', value: 'PENDING' },
      { label: '已确认', value: 'CONFIRMED' }
    ]
  },
  { key: 'desc', label: '缺陷描述', type: 'textarea', span: 2 }
];
function gapBOnDefectCreated(row: Record<string, unknown>): void {
  // 缺陷表渲染依赖 anchors 数组，内存态新建行补空锚点
  row.anchors = [];
}

const scanColumns = [
  { title: '单位', key: 'org', width: 130 },
  { title: '系统', key: 'systemName', width: 140 },
  { title: '排查类别', key: 'itemType', width: 110 },
  { title: '检查项', key: 'checkItem', minWidth: 160 },
  {
    title: '结果',
    key: 'result',
    width: 90,
    render: (r: IsScan) =>
      h(LightTag, { tone: r.result === 'OK' ? 'green' : 'red', text: r.result === 'OK' ? '正常' : '异常' })
  },
  { title: '问题说明', key: 'problem', minWidth: 160, render: (r: IsScan) => r.problem || '-' },
  { title: '检查人 / 时间', key: 'checker', width: 160, render: (r: IsScan) => `${r.checker} · ${r.checkAt}` },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    render: (r: IsScan) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => toggleScan(r) }, () => '切换结果')
      ];
      if (r.result === 'NG') {
        const generated = generatedScanIds.value.includes(r.id);
        btns.push(
          generated
            ? h(NButton, { text: true, type: 'success', size: 'tiny', disabled: true }, () => '已生成缺陷')
            : h(
                NPopconfirm,
                { onPositiveClick: () => generateDefectFromScan(r) },
                {
                  trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '生成缺陷'),
                  default: () => '确认将该异常生成缺陷草稿？生成后可在“缺陷认定”页签补充认定。'
                }
              )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

const matrixColumns = [
  {
    title: '控制点',
    key: 'controlName',
    minWidth: 180,
    render: (r: ControlMatrixRow) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.controlName), h('div', { class: 'sub mono' }, r.controlNo)])
  },
  { title: '领域', key: 'domain', width: 110 },
  ...measureLabels.map((m, i) => ({
    title: m,
    key: `measure-${i}`,
    width: 76,
    align: 'center' as const,
    render: (r: ControlMatrixRow) =>
      h('span', { class: ['check', r.measures[i] ? 'on' : ''] }, r.measures[i] ? h(AuditGlyph, { name: 'check', size: 14 }) : '—')
  })),
  {
    title: '自动化',
    key: 'automation',
    width: 90,
    render: (r: ControlMatrixRow) => (r.automation === 'AUTO' ? '自动' : '人工')
  },
  { title: '关键控制', key: 'keyControl', width: 90, render: (r: ControlMatrixRow) => (r.keyControl ? '是' : '否') }
];

const ruleColumns = [
  { title: '规则编码', key: 'code', width: 130, render: (r: EmbedRule) => h('span', { class: 'mono' }, r.code) },
  { title: '规则类型', key: 'ruleType', width: 110 },
  { title: '业务类型', key: 'bizType', width: 110 },
  {
    title: '模式',
    key: 'mode',
    width: 100,
    render: (r: EmbedRule) => h(LightTag, { tone: ruleTone(r.mode), text: ruleModeMap[r.mode] })
  },
  { title: '触发条件', key: 'condition', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '命中次数',
    key: 'hitCount',
    width: 90,
    render: (r: EmbedRule) => h('span', { class: 'num' }, String(r.hitCount))
  },
  { title: '版本', key: 'version', width: 80, render: (r: EmbedRule) => h('span', { class: 'num' }, `V${r.version}`) },
  {
    title: '启用',
    key: 'enabled',
    width: 80,
    render: (r: EmbedRule) => h(NSwitch, { value: r.enabled, size: 'small', 'onUpdate:value': () => toggleRule(r) })
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: EmbedRule) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTrial(r) }, () => '试算')
  }
];
</script>

<template>
  <AuditPage
    title="缺陷认定与穿行测试"
    desc="缺陷分级引擎、AI 定级建议、穿行测试样本量与轨迹、系统排查、措施嵌入矩阵与拦截规则"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <PageAiAdvice page-key="ics/defect" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar v-if="activeTab === 'defect'">
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 标题 / 单位"
          clearable
          style="width: 220px"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="等级"
          clearable
          :options="levelOptions"
          style="width: 140px"
        />
      </AuditFilterBar>
      <NButton v-if="activeTab === 'defect'" size="small" @click="exportDefects">导出 CSV</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs v-model:value="activeTab" type="line">
        <!-- 缺陷认定 -->
        <NTabPane name="defect" tab="缺陷认定">
          <NDataTable
            class="dt"
            :columns="defectColumns"
            :data="filteredDefects"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: IcsDefect) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无缺陷记录" size="small" />
            </template>
          </NDataTable>
        </NTabPane>

        <!-- 穿行测试 -->
        <NTabPane name="walk" tab="穿行测试">
          <div class="calc-grid">
            <PanelCard title="样本量计算器" extra="按控制类型、频率与全年发生次数归并档位">
              <div class="calc-form">
                <NSelect
                  v-model:value="sampleCalc.controlType"
                  size="small"
                  :options="[
                    { label: '系统自动控制', value: 'AUTO' },
                    { label: '人工控制', value: 'MANUAL' }
                  ]"
                  style="width: 160px"
                  @update:value="runCalc"
                />
                <NSelect
                  v-model:value="sampleCalc.frequency"
                  size="small"
                  :options="frequencyOptions"
                  style="width: 140px"
                  @update:value="runCalc"
                />
                <NInput
                  :value="inputText(sampleCalc.annualCount)"
                  size="small"
                  :type="numberInputType"
                  placeholder="全年次数"
                  style="width: 120px"
                  @update:value="(v: string) => setInputValue(sampleCalc, 'annualCount', v)"
                  @keyup.enter="runCalc"
                />
                <NButton size="small" type="primary" @click="runCalc">计算样本量</NButton>
              </div>
              <div class="calc-result">
                <div class="calc-num">{{ sampleCalc.samples }}</div>
                <div class="calc-basis">{{ sampleCalc.basis }}</div>
              </div>
            </PanelCard>
          </div>
          <div class="walk-list">
            <div v-for="w in walkthroughs" :key="w.id" class="walk-card">
              <div class="walk-head">
                <span class="mono">{{ w.code }}</span>
                <span class="walk-name">{{ w.controlName }}</span>
                <NTag size="tiny" :bordered="false">{{ w.testMode === 'WALK' ? '穿行测试' : '重新测试' }}</NTag>
                <LightTag :tone="w.conclusion === 'EFFECTIVE' ? 'green' : 'red'" :text="conclusionMap[w.conclusion]" />
              </div>
              <div class="walk-meta">样本 {{ w.sampleCount }} 份 · 测试人 {{ w.testBy }} · {{ w.testAt }}</div>
              <div class="trail">
                <div v-for="(t, i) in w.trail" :key="i" class="trail-node">
                  <span class="trail-dot" />
                  <div>
                    <div class="trail-name">{{ t.node }}</div>
                    <div class="trail-meta">{{ t.at }} · {{ t.by }}</div>
                  </div>
                </div>
              </div>
              <div class="attach-list">
                <div v-for="a in w.attachments" :key="a.name" class="attach" :class="{ missing: a.missing }">
                  <span class="mono">{{ a.type }}</span>
                  <span>{{ a.name }}</span>
                  <NTag v-if="a.missing" size="tiny" type="error" :bordered="false">缺底稿</NTag>
                  <NTag v-else size="tiny" type="success" :bordered="false">已附</NTag>
                </div>
              </div>
              <div class="walk-foot">
                <span>设计结论：{{ w.designResult }}</span>
                <span>执行结论：{{ w.execResult }}</span>
                <NPopconfirm v-if="!submittedWalkIds.includes(w.id)" @positive-click="submitWalkthrough(w)">
                  <template #trigger>
                    <NButton size="tiny" :disabled="!missingAttachments(w)" title="底稿不齐时提交置灰">
                      提交底稿
                    </NButton>
                  </template>
                  确认提交穿行测试底稿「{{ w.code }}」？提交后追加测试轨迹并进入复核。
                </NPopconfirm>
                <NButton v-else size="tiny" type="success" disabled>已提交</NButton>
              </div>
            </div>
          </div>
        </NTabPane>

        <!-- 信息系统排查 -->
        <NTabPane name="scan" tab="信息系统排查">
          <NDataTable
            class="dt"
            :columns="scanColumns"
            :data="scans"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: IsScan) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无排查记录" size="small" />
            </template>
          </NDataTable>
        </NTabPane>

        <!-- 措施嵌入矩阵 -->
        <NTabPane name="matrix" tab="控制措施嵌入矩阵">
          <div class="matrix-summary">
            <div class="sum-card">
              <span class="sum-num">{{ matrixRate.should }}</span>
              <span class="sum-label">应嵌入控制点</span>
            </div>
            <div class="sum-card">
              <span class="sum-num">{{ matrixRate.embedded }}</span>
              <span class="sum-label">已嵌入措施</span>
            </div>
            <div class="sum-card rate-card">
              <RiskBar :value="matrixRate.rate" :max="100" />
              <span class="sum-label">嵌入率</span>
            </div>
          </div>
          <NDataTable
            class="dt matrix-tbl"
            :columns="matrixColumns"
            :data="matrix"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ControlMatrixRow) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无矩阵数据" size="small" />
            </template>
          </NDataTable>
          <div class="domain-grid">
            <div v-for="d in domainSummary" :key="d.domain" class="domain-card">
              <div class="domain-head">
                <span>{{ d.domain }}</span>
                <span class="num">{{ d.rate }}%</span>
              </div>
              <RiskBar :value="d.rate" :max="100" />
            </div>
          </div>
        </NTabPane>

        <!-- 嵌入拦截规则 -->
        <NTabPane name="rule" tab="嵌入拦截规则">
          <NDataTable
            class="dt"
            :columns="ruleColumns"
            :data="rules"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: EmbedRule) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无拦截规则" size="small" />
            </template>
          </NDataTable>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 缺陷详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" :title="`缺陷认定 · ${detail.item.code}`" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <DefenseLineTag
              kind="IC_DEFECT"
              :code="detail.item.level"
              :text="DEFECT_LEVEL_MAP[detail.item.level]"
            />
            <span>{{ detail.item.source }}</span>
            <span>{{ detail.item.org }}</span>
          </div>
        </div>
        <p class="d-desc">{{ detail.item.desc }}</p>

        <AiAdvice v-if="advice" :advice="advice" />

        <div class="form-block">
          <label>确认等级</label>
          <NSelect v-model:value="detail.confirmLevel" size="small" :options="levelOptions" />
        </div>
        <div class="form-block">
          <label>偏离理由（改级必填）</label>
          <NInput
            v-model:value="detail.reason"
            type="textarea"
            :rows="2"
            size="small"
            placeholder="确认等级与 AI 建议不一致时必填"
          />
        </div>
        <div v-if="detail.confirmLevel === 'MAJOR'" class="decision-box">
          <div class="box-title">决策机构认定（重大缺陷必填）</div>
          <div class="form-grid">
            <div class="form-block">
              <label>会议号</label>
              <NInput v-model:value="detail.meetingNo" size="small" placeholder="如 DM-2027-003" />
            </div>
            <div class="form-block">
              <label>认定时间</label>
              <NInput v-model:value="detail.meetingAt" size="small" placeholder="2027-01-22 10:00" />
            </div>
            <div class="form-block">
              <label>认定机构 / 决策人</label>
              <NInput v-model:value="detail.meetingBy" size="small" placeholder="董事会 / 审计委员会 / 经理层" />
            </div>
          </div>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail">导出本条</NButton>
            <NButton size="small" type="primary" @click="submitConfirm">确认等级</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 规则试算抽屉 -->
    <NDrawer v-model:show="ruleTrial.show" :width="520" placement="right">
      <NDrawerContent v-if="ruleTrial.rule" :title="`规则试算 · ${ruleTrial.rule.code}`" closable>
        <div class="form-block">
          <label>单据 / 事项示例</label>
          <NInput
            v-model:value="ruleTrial.bizDesc"
            type="textarea"
            :rows="3"
            size="small"
            placeholder="填写待拦截校验的单据要素与金额"
          />
        </div>
        <div class="trial-box">
          <div class="box-title">规则命中条件</div>
          <p>{{ ruleTrial.rule.condition }}</p>
          <div class="box-title">缺失材料项</div>
          <div v-for="m in ruleTrial.rule.missing" :key="m" class="missing-item">{{ m }}</div>
        </div>
        <div v-if="currentTrialRecords.length" class="trial-records">
          <div class="box-title">本次会话试算记录（{{ currentTrialRecords.length }}）</div>
          <div v-for="rec in currentTrialRecords" :key="rec.id" class="trial-record">
            <div class="tr-head">
              <NTag size="tiny" :type="rec.hit ? 'error' : 'success'" :bordered="false">
                {{ rec.hit ? '命中' : '未命中' }}
              </NTag>
              <span class="tr-time">{{ rec.at }}</span>
            </div>
            <p class="tr-desc">{{ rec.bizDesc }}</p>
            <p v-if="rec.matched.length" class="tr-match">命中要素：{{ rec.matched.join('、') }}</p>
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="ruleTrial.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="runTrial">记录试算</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- B 批：编辑 / 删除缺陷（内存态，刷新复位） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="defects"
      :fields="gapBDefectFields"
      id-prefix="ICD"
      title="内控缺陷"
      edit-title="编辑缺陷（演示）"
      @created="gapBOnDefectCreated"
    />
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.anchor) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  margin: 4px 0;
}
.dt :deep(.anchor-dim) {
  color: var(--pv-primary);
}
.dt :deep(.anchor-val) {
  color: var(--pv-muted);
  font-size: 11px;
}
.calc-grid {
  margin-bottom: 16px;
}
.calc-form {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.calc-result {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 12px;
}
.calc-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.calc-basis {
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.walk-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.walk-card {
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.walk-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.walk-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.walk-meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
}
.trail {
  display: flex;
  gap: 16px;
  margin: 12px 0;
}
.trail-node {
  display: flex;
  gap: 8px;
}
.trail-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--info-color));
  margin-top: 4px;
}
.trail-name {
  font-size: 12px;
  color: var(--pv-text);
}
.trail-meta {
  font-size: 11px;
  color: var(--pv-muted);
}
.attach-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.attach {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.attach.missing {
  color: rgb(var(--error-color));
}
.walk-foot {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.matrix-summary {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.sum-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 160px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.sum-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.sum-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.rate-card {
  flex: 1 1 220px;
}
.dt :deep(.check) {
  font-size: 14px;
  color: var(--pv-muted);
}
.dt :deep(.check.on) {
  color: rgb(var(--success-color));
  font-weight: 600;
}
.domain-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 16px;
}
.domain-card {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.domain-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text);
  margin-bottom: 8px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-desc {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.decision-box {
  margin-top: 16px;
  padding: 12px 16px;
  border: 1px solid rgb(var(--warning-color) / 0.3);
  border-radius: var(--pv-radius);
}
.box-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.decision-box p,
.trial-box p {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-2);
}
.missing-item {
  padding: 6px 10px;
  margin-top: 6px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text-2);
}
.trial-box {
  margin-top: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.trial-records {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trial-record {
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.tr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tr-time {
  font-size: 11px;
  color: var(--pv-muted);
}
.tr-desc {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.tr-match {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--pv-primary);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
:deep(.n-tabs-nav) {
  margin-bottom: 12px;
}
@media (max-width: 1280px) {
  .domain-grid {
    grid-template-columns: 1fr;
  }
}
</style>

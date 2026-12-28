<script setup lang="ts">
// 20261225-chenweihua：FE-W39-01 重大经营风险事件报告中心。
// 统计卡（报告/备案/处置中/销号/临期/超期/瞒报）+ 事件表（类型/等级/损失/倒计时/阶段）；
// 登记事件三步向导（基本信息 → 定级测算 → 系统定级卡提交）；特急即时报告；详情抽屉流转时间线与回执。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NStep,
  NSteps,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { mreCoreApi } from '../api/mre-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ClassifyHit, ClassifyInput, EventStage, MreEvent, ReqLevel, RiskType } from '../demo/ext/mre-core';
import { LEVEL_MAP, RISK_TYPE_MAP, STAGE_MAP } from '../demo/ext/mre-core';
import { DepthFormDrawer, downloadCsv } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};
// NSelect 的 value/options 仅声明 string | number，boolean 为运行时支持；
// 用字符串适配层保持 wizard.classify.intlHit 布尔语义与提交行为不变。
const boolSelectOptions = [
  { label: '是', value: 'true' },
  { label: '否', value: 'false' }
];

defineOptions({ name: 'MreCenter' });

const loading = ref(false);
const err = ref('');
const events = ref<MreEvent[]>([]);
const stats = ref<Record<string, number>>({});
const query = reactive({ keyword: '', riskType: '', level: '', stage: '' });

const riskTypeOptions = (Object.keys(RISK_TYPE_MAP) as RiskType[]).map(k => ({ label: RISK_TYPE_MAP[k], value: k }));
const levelOptions = (Object.keys(LEVEL_MAP) as ReqLevel[]).map(k => ({ label: LEVEL_MAP[k], value: k }));

const filtered = computed(() =>
  events.value.filter(e => {
    if (query.riskType && e.riskType !== query.riskType) return false;
    if (query.level && e.reqLevel !== query.level) return false;
    if (query.stage && e.stage !== query.stage) return false;
    const text = query.keyword.trim().toLowerCase();
    if (text && !`${e.name} ${e.org} ${e.no}`.toLowerCase().includes(text)) return false;
    return true;
  })
);

const TYPE_TONE_MAP: Record<RiskType, 'red' | 'info' | 'neutral' | 'green'> = {
  ASSET_LOSS: 'red',
  LEGAL: 'info',
  INTL: 'neutral',
  OPINION: 'green'
};
function typeTone(t: RiskType): 'red' | 'info' | 'neutral' | 'green' {
  return TYPE_TONE_MAP[t];
}

const LEVEL_TONE_MAP: Record<ReqLevel, 'red' | 'yellow' | 'neutral'> = {
  REPORT: 'red',
  FILING: 'yellow',
  TO_CONFIRM: 'neutral'
};
function levelTone(l: ReqLevel): 'red' | 'yellow' | 'neutral' {
  return LEVEL_TONE_MAP[l];
}

function countdown(e: MreEvent): { tone: 'info' | 'yellow' | 'red' | 'neutral'; text: string } {
  if (e.overdue) return { tone: 'red', text: `超期 ${e.hoursOverdue} 小时` };
  if (!e.dueAt) return { tone: 'neutral', text: '待排期' };
  const left = (new Date(e.dueAt).getTime() - Date.now()) / 3600000;
  if (left <= 2) return { tone: 'yellow', text: `剩余 ${Math.max(0, Math.round(left))} 小时` };
  return { tone: 'info', text: `剩余 ${Math.round(left)} 小时` };
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [p, s] = await Promise.all([mreCoreApi.event.page({ pageNum: 1, pageSize: 50 }), mreCoreApi.event.stats()]);
    events.value = p.rows;
    stats.value = s;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as MreEvent | null, rejectReason: '' });

async function openDetail(e: MreEvent): Promise<void> {
  try {
    detail.item = await mreCoreApi.event.detail(e.id);
    detail.rejectReason = '';
    detail.show = true;
  } catch (err2) {
    toastError(err2);
  }
}

function nowText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

const STAGE_ORDER: EventStage[] = ['DRAFT', 'SUBMITTED', 'HANDLING', 'CLOSED_APPLY', 'CLOSED', 'ARCHIVED'];
const PREV_STAGE: Partial<Record<EventStage, EventStage>> = {
  SUBMITTED: 'DRAFT',
  HANDLING: 'SUBMITTED',
  CLOSED_APPLY: 'HANDLING',
  CLOSED: 'CLOSED_APPLY',
  ARCHIVED: 'CLOSED'
};

/** 审核通过：本地推进阶段并向流转时间线追加记录（演示态，后端流转接口未提供） */
function approveFlow(): void {
  const e = detail.item;
  if (!e) return;
  const idx = STAGE_ORDER.indexOf(e.stage);
  if (idx >= 0 && idx < STAGE_ORDER.length - 1) {
    e.stage = STAGE_ORDER[idx + 1];
  }
  e.flow.push({
    node: '审核通过',
    role: '当前审核人',
    dueAt: '',
    actualAt: nowText(),
    opinion: '会签 / 审核 / 签发通过（前端演示态操作，已追加流转轨迹）',
    overdue: false
  });
  toastOk(`已完成审核通过，当前阶段：${STAGE_MAP[e.stage]}`);
}

function rejectFlow(): void {
  const e = detail.item;
  if (!e) return;
  if (!detail.rejectReason.trim()) {
    toastError('驳回必须填写原因');
    return;
  }
  const prev = PREV_STAGE[e.stage];
  if (prev) e.stage = prev;
  e.flow.push({
    node: '驳回退回',
    role: '当前审核人',
    dueAt: '',
    actualAt: nowText(),
    opinion: detail.rejectReason.trim(),
    overdue: false
  });
  toastOk(`已退回至「${STAGE_MAP[e.stage]}」并记录驳回原因`);
  detail.rejectReason = '';
}

/** 真实导出事件报告单（Markdown，含基本信息、处置经过与流转轨迹） */
function exportEventReport(): void {
  const e = detail.item;
  if (!e) return;
  const lines: string[] = [
    `# 重大经营风险事件报告单 · ${e.no}`,
    '',
    `- 事件名称：${e.name}`,
    `- 事件类型：${RISK_TYPE_MAP[e.riskType]}`,
    `- 报告级别：${LEVEL_MAP[e.reqLevel]}`,
    `- 当前阶段：${STAGE_MAP[e.stage]}`,
    `- 发生单位：${e.org}`,
    `- 发生时间：${e.occurTime || '-'}`,
    `- 发生地点：${e.occurPlace || '-'}`,
    `- 损失金额（万元）：${e.lossAmount10k || '-'}`,
    `- 责任单位 / 人：${e.respOrg || '-'} / ${e.respPerson || '-'}`,
    `- 报告编号 / 回执：${e.reportNo || '待签发'} / ${e.receiptNo || '-'}`,
    '',
    '## 事件影响与处置经过',
    '',
    e.impactDesc || '（未填写）',
    '',
    '## 处置过程',
    ''
  ];
  if (e.course.length) {
    e.course.forEach(c => lines.push(`- ${c.at || ''}【${c.node}】${c.note || ''}${c.by ? `（${c.by}）` : ''}`));
  } else {
    lines.push('暂无处置过程记录。');
  }
  lines.push(
    '',
    '## 流转时间线',
    '',
    '| 节点 | 角色 | 应办时间 | 实际时间 | 意见 |',
    '| --- | --- | --- | --- | --- |'
  );
  e.flow.forEach(f => {
    lines.push(
      `| ${f.node} | ${f.role} | ${f.dueAt || '-'} | ${f.actualAt || '-'} | ${(f.opinion || '').replace(/\|/g, '/')} |`
    );
  });
  lines.push('', '---', '', `由 DDSOFT-OA 重大经营风险事件模块导出：${nowText()}`);
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `MRE事件报告单-${e.no}-${Date.now()}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk('事件报告单已导出为 Markdown 文件');
}

// ---------------- 登记事件向导 ----------------

const wizard = reactive({
  show: false,
  step: 0,
  form: {
    name: '',
    riskType: 'ASSET_LOSS' as RiskType,
    org: '',
    occurTime: '',
    occurPlace: '',
    impactDesc: '',
    lossAmount10k: 0,
    respOrg: '',
    respPerson: ''
  },
  classify: {
    amount: 0,
    profitTarget: 100000,
    assetTotal: 500000,
    adminPenalty: '',
    intlHit: false,
    opinionLevel: ''
  } as ClassifyInput,
  result: null as { suggestReqLevel: ReqLevel; hits: ClassifyHit[]; leadDept: string; standardVersion: number } | null
});

function openWizard(): void {
  wizard.step = 0;
  wizard.form = {
    name: '',
    riskType: 'ASSET_LOSS',
    org: '',
    occurTime: '',
    occurPlace: '',
    impactDesc: '',
    lossAmount10k: 0,
    respOrg: '',
    respPerson: ''
  };
  wizard.classify = {
    riskType: 'ASSET_LOSS',
    amount: 0,
    profitTarget: 100000,
    assetTotal: 500000,
    adminPenalty: '',
    intlHit: false,
    opinionLevel: ''
  };
  wizard.result = null;
  wizard.show = true;
}

async function runClassify(): Promise<void> {
  wizard.classify.riskType = wizard.form.riskType;
  wizard.classify.amount = Number(wizard.form.lossAmount10k) || 0;
  try {
    wizard.result = await mreCoreApi.event.classify(wizard.classify);
  } catch (e) {
    toastError(e);
  }
}

async function nextStep(): Promise<void> {
  if (wizard.step === 0) {
    if (!wizard.form.name.trim()) {
      toastError('请填写事件名称');
      return;
    }
    if (!wizard.form.org.trim()) {
      toastError('请填写发生单位');
      return;
    }
    if (!wizard.form.occurTime) {
      toastError('请选择发生时间');
      return;
    }
    const loss = Number(wizard.form.lossAmount10k);
    if (Number.isNaN(loss) || loss < 0) {
      toastError('损失金额必须为不小于 0 的数字（万元）');
      return;
    }
    wizard.step = 1;
    return;
  }
  if (wizard.step === 1) {
    await runClassify();
    wizard.step = 2;
  }
}

async function submitWizard(): Promise<void> {
  try {
    await mreCoreApi.event.create(wizard.form);
    toastOk('事件已登记，定级结论待人工确认');
    wizard.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 特急即时报告 ----------------

const quick = reactive({ show: false, reportTime: '', receiver: '', method: '', points: '' });

function openQuick(): void {
  quick.reportTime = '';
  quick.receiver = '';
  quick.method = '';
  quick.points = '';
  quick.show = true;
}

function submitQuick(): void {
  if (!quick.reportTime || !quick.receiver) {
    toastError('请填写报告时间与接报人');
    return;
  }
  if (!quick.points.trim()) {
    toastError('请填写即时报告要点，便于后续补报书面材料');
    return;
  }
  // 演示态：即时报告作为特急事件草稿插入列表，并在流转轨迹留痕（刷新后以演示内存库为准）
  const stamp = Date.now();
  const ev: MreEvent = {
    id: `EV-QUICK-${stamp}`,
    no: `MR-Q-${String(stamp).slice(-6)}`,
    name: `【特急即时报告】${quick.points.trim().slice(0, 40)}`,
    riskType: 'OPINION',
    reqLevel: 'REPORT',
    org: quick.receiver,
    occurTime: quick.reportTime,
    occurPlace: '',
    course: [],
    impactDesc: quick.points.trim(),
    lossAmount10k: 0,
    respOrg: quick.receiver,
    respPerson: '',
    source: '特急即时报告',
    sourceRefId: '',
    stage: 'DRAFT',
    specialFlag: true,
    changeFlag: false,
    dueAt: '',
    overdue: false,
    hoursOverdue: 0,
    receiptNo: '',
    reportNo: '',
    flow: [
      {
        node: '特急即时报告',
        role: '报告人',
        dueAt: '',
        actualAt: nowText(),
        opinion: `报告方式：${quick.method || '电话'}；接报人：${quick.receiver}；要点：${quick.points.trim()}`,
        overdue: false
      }
    ]
  };
  events.value.unshift(ev);
  toastOk('特急即时报告已登记为事件草稿并留痕，书面报告须在 1 个工作日内补齐');
  quick.show = false;
}

// ---------------- 台账维护（页面演示内存态，刷新复位；流转轨迹复用 flow） ----------------

const editModal = reactive({
  show: false,
  saving: false,
  id: '',
  model: {
    name: '',
    riskType: 'ASSET_LOSS' as RiskType,
    org: '',
    occurTime: '',
    occurPlace: '',
    lossAmount10k: 0,
    respOrg: '',
    respPerson: '',
    impactDesc: ''
  }
});
const editFields = [
  { key: 'name', label: '事件名称', required: true },
  { key: 'riskType', label: '事件类型', type: 'select' as const, options: riskTypeOptions },
  { key: 'org', label: '发生单位', required: true },
  { key: 'occurTime', label: '发生时间' },
  { key: 'occurPlace', label: '发生地点' },
  { key: 'lossAmount10k', label: '损失(万元)', type: 'number' as const, min: 0 },
  { key: 'respOrg', label: '责任单位' },
  { key: 'respPerson', label: '责任人' },
  { key: 'impactDesc', label: '影响说明', type: 'textarea' as const }
];

function openEdit(e: MreEvent): void {
  editModal.id = e.id;
  editModal.model = {
    name: e.name,
    riskType: e.riskType,
    org: e.org,
    occurTime: e.occurTime,
    occurPlace: e.occurPlace,
    lossAmount10k: Number(e.lossAmount10k) || 0,
    respOrg: e.respOrg,
    respPerson: e.respPerson,
    impactDesc: e.impactDesc
  };
  editModal.show = true;
}

function submitEdit(): void {
  const m = editModal.model;
  if (!m.name.trim() || !m.org.trim()) {
    toastError('事件名称与发生单位必填');
    return;
  }
  const target = events.value.find(x => x.id === editModal.id);
  if (!target) {
    toastError('事件不存在或已被删除');
    editModal.show = false;
    return;
  }
  Object.assign(target, { ...m, name: m.name.trim(), org: m.org.trim() });
  target.flow.push({
    node: '信息编辑',
    role: '当前经办人',
    dueAt: '',
    actualAt: nowText(),
    opinion: '台账信息经编辑更新（前端演示内存态，刷新复位）',
    overdue: false
  });
  if (detail.item?.id === target.id) detail.item = target;
  toastOk('事件信息已更新并追加流转记录（演示内存态）');
  editModal.show = false;
}

function removeEvent(e: MreEvent): void {
  events.value = events.value.filter(x => x.id !== e.id);
  if (detail.item?.id === e.id) detail.show = false;
  toastOk(`事件「${e.no}」已删除（演示内存态，刷新复位）`);
}

function exportListCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出事件');
    return;
  }
  const n = downloadCsv(
    `重大经营风险事件台账-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      '编号',
      '事件名称',
      '类型',
      '报告级别',
      '阶段',
      '发生单位',
      '损失(万元)',
      '责任单位',
      '责任人',
      '发生时间',
      '是否超期'
    ],
    list.map(e => [
      e.no,
      e.name,
      RISK_TYPE_MAP[e.riskType],
      LEVEL_MAP[e.reqLevel],
      STAGE_MAP[e.stage],
      e.org,
      e.lossAmount10k ?? '',
      e.respOrg,
      e.respPerson,
      e.occurTime,
      e.overdue ? `超期${e.hoursOverdue}h` : '否'
    ])
  );
  toastOk(`已导出 ${n} 条事件台账（CSV）`);
}

const eventColumns = [
  {
    title: '事件',
    key: 'name',
    minWidth: 200,
    render: (r: MreEvent) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.name), h('div', { class: 'sub mono' }, r.no)])
  },
  {
    title: '类型',
    key: 'riskType',
    width: 110,
    render: (r: MreEvent) => h(LightTag, { tone: typeTone(r.riskType), text: RISK_TYPE_MAP[r.riskType] })
  },
  {
    title: '级别',
    key: 'reqLevel',
    width: 100,
    render: (r: MreEvent) => h(LightTag, { tone: levelTone(r.reqLevel), text: LEVEL_MAP[r.reqLevel] })
  },
  { title: '单位', key: 'org', width: 140 },
  {
    title: '损失(万元)',
    key: 'lossAmount10k',
    width: 110,
    render: (r: MreEvent) => h('span', { class: 'num' }, r.lossAmount10k || '-')
  },
  {
    title: '剩余时限',
    key: 'countdown',
    width: 120,
    render: (r: MreEvent) => {
      const c = countdown(r);
      return h(LightTag, { tone: c.tone, text: c.text });
    }
  },
  {
    title: '阶段',
    key: 'stage',
    width: 100,
    render: (r: MreEvent) => h(NTag, { size: 'tiny', bordered: false }, () => STAGE_MAP[r.stage])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (r: MreEvent) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeEvent(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除事件「${r.no}」？删除仅作用于当前演示内存态。`
          }
        )
      ])
  }
];

function flowTagType(f: MreEvent['flow'][number]): 'error' | 'success' | 'default' {
  if (f.overdue) return 'error';
  if (f.actualAt) return 'success';
  return 'default';
}

function flowStatusText(f: MreEvent['flow'][number]): string {
  if (f.overdue) return '超时';
  if (f.actualAt) return '已完成';
  return '待办';
}

const flowColumns = [
  { title: '节点', key: 'node', minWidth: 120 },
  { title: '责任角色', key: 'role', width: 120 },
  {
    title: '应完成',
    key: 'dueAt',
    width: 150,
    render: (r: MreEvent['flow'][number]) => h('span', { class: 'mono' }, r.dueAt)
  },
  {
    title: '实际完成',
    key: 'actualAt',
    width: 150,
    render: (r: MreEvent['flow'][number]) => h('span', { class: 'mono' }, r.actualAt || '—')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: MreEvent['flow'][number]) =>
      h(NTag, { size: 'tiny', bordered: false, type: flowTagType(r) }, () => flowStatusText(r))
  }
];
</script>

<template>
  <AuditPage title="重大经营风险事件报告中心" desc="事件登记、自动定级、流转时限跟踪与销号全过程管理">
    <PageAiAdvice page-key="mre/center" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 事件 / 单位"
          clearable
          style="width: 220px"
        />
        <NSelect
          v-model:value="query.riskType"
          size="small"
          placeholder="事件类型"
          clearable
          :options="riskTypeOptions"
          style="width: 130px"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="报告级别"
          clearable
          :options="levelOptions"
          style="width: 130px"
        />
      </AuditFilterBar>
      <NButton size="small" @click="openQuick">特急即时报告</NButton>
      <NButton size="small" secondary :disabled="!filtered.length" @click="exportListCsv">导出台账</NButton>
      <NButton size="small" type="primary" @click="openWizard">登记事件</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="stats">
        <div class="stat-card">
          <span class="stat-num">{{ stats.report ?? 0 }}</span>
          <span class="stat-label">报告类</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.filing ?? 0 }}</span>
          <span class="stat-label">备案类</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.handling ?? 0 }}</span>
          <span class="stat-label">处置中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.closed ?? 0 }}</span>
          <span class="stat-label">已销号</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.due ?? 0 }}</span>
          <span class="stat-label">临期</span>
        </div>
        <div class="stat-card">
          <span class="stat-num danger">{{ stats.overdue ?? 0 }}</span>
          <span class="stat-label">超期</span>
        </div>
        <div class="stat-card">
          <span class="stat-num danger">{{ stats.conceal ?? 0 }}</span>
          <span class="stat-label">瞒报线索</span>
        </div>
      </div>

      <PanelCard title="事件台账" extra="倒计时：>24h 蓝色 · ≤2h 黄色 · 超期红色">
        <NDataTable
          class="dt"
          :columns="eventColumns"
          :data="filtered"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MreEvent) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无事件记录，可点击右上角登记事件" size="small">
              <NButton size="tiny" type="primary" @click="openWizard">登记事件</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <!-- 登记事件向导 -->
    <NModal v-model:show="wizard.show" preset="card" :style="{ width: '720px' }" title="登记重大经营风险事件">
      <NSteps :current="wizard.step" size="small">
        <NStep title="基本信息" />
        <NStep title="定级测算" />
        <NStep title="确认提交" />
      </NSteps>

      <div v-if="wizard.step === 0" class="wizard-body">
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              事件名称
              <i>*</i>
            </label>
            <NInput v-model:value="wizard.form.name" size="small" />
          </div>
          <div class="f-row">
            <label>事件类型</label>
            <NSelect v-model:value="wizard.form.riskType" size="small" :options="riskTypeOptions" />
          </div>
          <div class="f-row">
            <label>
              发生单位
              <i>*</i>
            </label>
            <NInput v-model:value="wizard.form.org" size="small" />
          </div>
          <div class="f-row">
            <label>发生时间</label>
            <NInput v-model:value="wizard.form.occurTime" size="small" placeholder="2027-01-22 10:00" />
          </div>
          <div class="f-row">
            <label>发生地点</label>
            <NInput v-model:value="wizard.form.occurPlace" size="small" />
          </div>
          <div class="f-row">
            <label>损失(万元)</label>
            <NInput
              :value="inputText(wizard.form.lossAmount10k)"
              size="small"
              :type="numberInputType"
              @update:value="(v: string) => setInputValue(wizard.form, 'lossAmount10k', v)"
            />
          </div>
          <div class="f-row">
            <label>责任单位</label>
            <NInput v-model:value="wizard.form.respOrg" size="small" />
          </div>
          <div class="f-row span2">
            <label>影响说明</label>
            <NInput v-model:value="wizard.form.impactDesc" type="textarea" :rows="3" size="small" />
          </div>
        </div>
      </div>

      <div v-else-if="wizard.step === 1" class="wizard-body">
        <div class="form-grid">
          <div class="f-row">
            <label>净利润目标(万元)</label>
            <NInput
              :value="inputText(wizard.classify.profitTarget)"
              size="small"
              :type="numberInputType"
              @update:value="(v: string) => setInputValue(wizard.classify, 'profitTarget', v)"
            />
          </div>
          <div class="f-row">
            <label>资产总额(万元)</label>
            <NInput
              :value="inputText(wizard.classify.assetTotal)"
              size="small"
              :type="numberInputType"
              @update:value="(v: string) => setInputValue(wizard.classify, 'assetTotal', v)"
            />
          </div>
          <div class="f-row">
            <label>处罚级别</label>
            <NSelect
              v-model:value="wizard.classify.adminPenalty"
              size="small"
              clearable
              :options="[
                { label: '省级吊销 / 停产停业', value: 'REVOKE' },
                { label: '地市级处罚', value: 'CITY_LEVEL' }
              ]"
            />
          </div>
          <div class="f-row">
            <label>国际业务命中</label>
            <NSelect
              :value="wizard.classify.intlHit == null ? null : String(wizard.classify.intlHit)"
              size="small"
              :options="boolSelectOptions"
              @update:value="v => (wizard.classify.intlHit = v === 'true')"
            />
          </div>
          <div class="f-row">
            <label>舆情等级</label>
            <NSelect
              v-model:value="wizard.classify.opinionLevel"
              size="small"
              clearable
              :options="[
                { label: '一级', value: 'LEVEL_1' },
                { label: '二级', value: 'LEVEL_2' }
              ]"
            />
          </div>
        </div>
      </div>

      <div v-else class="wizard-body">
        <div v-if="wizard.result" class="classify-card">
          <div class="cc-head">
            <span>系统定级建议</span>
            <LightTag
              :tone="levelTone(wizard.result.suggestReqLevel)"
              :text="LEVEL_MAP[wizard.result.suggestReqLevel]"
            />
          </div>
          <div class="cc-line">牵头部门：{{ wizard.result.leadDept }}</div>
          <div class="cc-line">标准版本：V{{ wizard.result.standardVersion }}</div>
          <ul class="cc-hits">
            <li v-for="hit in wizard.result.hits" :key="hit.itemId">
              {{ hit.conditionName }}：{{ hit.thresholdText }}（{{ hit.actualText }}）— {{ hit.clauseRef }}
            </li>
            <li v-if="!wizard.result.hits.length">未命中明确阈值条款，级别待定，转人工确认。</li>
          </ul>
        </div>
        <div class="cc-line">
          时限预览：单位报告 1 个工作日 → 业务/法律审核 2 个工作日 → 签发报出；备案类不生成报送国务院国资委环节。
        </div>
      </div>

      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="wizard.show = false">取消</NButton>
          <NButton v-if="wizard.step > 0" size="small" @click="wizard.step -= 1">上一步</NButton>
          <NButton v-if="wizard.step < 2" size="small" type="primary" @click="nextStep">下一步</NButton>
          <NButton v-else size="small" type="primary" @click="submitWizard">提交登记</NButton>
        </div>
      </template>
    </NModal>

    <!-- 特急即时报告 -->
    <NModal
      v-model:show="quick.show"
      preset="card"
      :style="{ width: '520px' }"
      title="特急即时报告（先电话报告，1 个工作日内补书面）"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            报告时间
            <i>*</i>
          </label>
          <NInput v-model:value="quick.reportTime" size="small" placeholder="2027-01-22 09:30" />
        </div>
        <div class="f-row">
          <label>
            接报人
            <i>*</i>
          </label>
          <NInput v-model:value="quick.receiver" size="small" />
        </div>
        <div class="f-row">
          <label>报告方式</label>
          <NSelect
            v-model:value="quick.method"
            size="small"
            :options="[
              { label: '电话', value: '电话' },
              { label: '即时通讯', value: '即时通讯' },
              { label: '当面', value: '当面' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>事件要点</label>
          <NInput v-model:value="quick.points" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="quick.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitQuick">记录即时报告</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.no} · ${detail.item.name}`" closable>
        <div class="d-meta">
          <LightTag :tone="typeTone(detail.item.riskType)" :text="RISK_TYPE_MAP[detail.item.riskType]" />
          <LightTag :tone="levelTone(detail.item.reqLevel)" :text="LEVEL_MAP[detail.item.reqLevel]" />
          <NTag size="tiny" :bordered="false">{{ STAGE_MAP[detail.item.stage] }}</NTag>
          <span>{{ detail.item.org }}</span>
        </div>
        <p class="d-desc">{{ detail.item.impactDesc }}</p>
        <div class="d-grid">
          <div>
            <label>发生时间</label>
            {{ detail.item.occurTime }}
          </div>
          <div>
            <label>发生地点</label>
            {{ detail.item.occurPlace }}
          </div>
          <div>
            <label>损失(万元)</label>
            {{ detail.item.lossAmount10k || '-' }}
          </div>
          <div>
            <label>责任单位</label>
            {{ detail.item.respOrg }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.respPerson }}
          </div>
          <div>
            <label>报文 / 回执</label>
            {{ detail.item.reportNo || '待签发' }}
            <span v-if="detail.item.receiptNo">/ {{ detail.item.receiptNo }}</span>
          </div>
        </div>

        <div class="box-title">流转时间线</div>
        <NDataTable
          class="dt inner"
          :columns="flowColumns"
          :data="detail.item.flow"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MreEvent['flow'][number]) => `${r.node}-${r.role}`"
        >
          <template #empty>
            <NEmpty description="暂无流转记录" size="small" />
          </template>
        </NDataTable>

        <div class="form-block">
          <label>驳回原因（驳回必填）</label>
          <NInput
            v-model:value="detail.rejectReason"
            type="textarea"
            :rows="2"
            size="small"
            placeholder="退回上一节点时填写"
          />
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="exportEventReport">导出报告单（MD）</NButton>
            <NButton size="small" type="primary" ghost @click="openEdit(detail.item)">编辑</NButton>
            <NPopconfirm @positive-click="removeEvent(detail.item)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该事件？仅作用于当前演示内存态。
            </NPopconfirm>
            <NButton size="small" type="warning" @click="rejectFlow">驳回</NButton>
            <NPopconfirm @positive-click="approveFlow">
              <template #trigger>
                <NButton size="small" type="primary">审核通过</NButton>
              </template>
              确认完成会签 / 审核 / 签发并推进至下一阶段？操作将追加到流转时间线。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <DepthFormDrawer
      v-model:show="editModal.show"
      title="编辑事件信息"
      :fields="editFields"
      :model="editModal.model"
      :saving="editModal.saving"
      @submit="submitEdit"
    />
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-num.danger {
  color: rgb(var(--error-color));
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.wizard-body {
  padding: 16px 0 4px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-desc {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
  font-size: 12px;
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.box-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin: 12px 0 8px;
}
.classify-card {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  margin-bottom: 12px;
}
.cc-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
}
.cc-line {
  font-size: 12px;
  color: var(--pv-text-2);
  margin: 4px 0;
}
.cc-hits {
  margin: 8px 0 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.7;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>

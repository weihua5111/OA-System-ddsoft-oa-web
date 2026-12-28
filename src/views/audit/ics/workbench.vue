<script setup lang="ts">
// 20261225-chenweihua：FE-W37-01 内控运营工作台。
// 顶部 8 节点年度周期时间轴（完成/进行中/临期/逾期），点击节点定位对应区块；
// 年度计划任务表、风险评估两步提名与 TOP 榜单、监督共享台账（来源筛选/密级/去重/分发）、职责矩阵三道防线。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { icsCoreApi } from '../api/ics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C11FormModal,
  applyOverlay,
  exportRowsAuto,
  nextId,
  overlayCreate,
  overlayRemove,
  overlayUpdate
} from '../demo/ext/depth-C11';
import type { CycleNode, DispatchTarget, DutyMatrix, Nominee, PlanTask, SupervisionItem } from '../demo/ext/ics-core';
import { NODE_STATUS_MAP } from '../demo/ext/ics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'IcsWorkbench' });

const TASK_KEY = 'c11-ics-workbench-task';
const SUP_KEY = 'c11-ics-workbench-sup';
const C11_TITLE_MAP = {
  id: '编号',
  code: '任务编号',
  docNo: '线索编号',
  title: '任务名称',
  name: '名称',
  org: '责任单位',
  owner: '责任人',
  dueAt: '截止时间',
  progress: '进度',
  status: '状态',
  source: '来源',
  sourceType: '来源类型',
  problemDesc: '问题描述',
  problemClass: '问题分类',
  amount: '金额(万元)',
  occurDate: '发生日期',
  secretLevel: '密级',
  handler: '处理人',
  dispatched: '分发目标',
  feedback: '反馈',
  riskName: '风险事项',
  riskClass: '风险类别',
  impact: '影响值',
  likelihood: '可能性',
  score: '风险值',
  ownerLeader: '牵头领导',
  reason: '提名理由',
  layer: '防线层级',
  roleName: '角色',
  dutyCode: '职责编码',
  dutyDesc: '职责描述',
  raci: 'RACI',
  clauseRef: '制度依据'
};

const loading = ref(false);
const err = ref('');
const nodes = ref<CycleNode[]>([]);
const tasks = ref<PlanTask[]>([]);
const nominees = ref<Nominee[]>([]);
const supervision = ref<SupervisionItem[]>([]);
const duties = ref<DutyMatrix[]>([]);
const activeNode = ref<string>('QTR_TRACK');
const query = reactive({ keyword: '', sourceType: '', secretLevel: '' });

const sourceOptions = computed(() =>
  [...new Set(supervision.value.map(s => s.sourceType))].map(v => ({ label: v, value: v }))
);
const secretOptions = [
  { label: '公开', value: 'PUBLIC' },
  { label: '内部', value: 'INTERNAL' },
  { label: '秘密', value: 'SECRET' }
];

const filteredSupervision = computed(() =>
  supervision.value.filter(s => {
    if (query.sourceType && s.sourceType !== query.sourceType) return false;
    if (query.secretLevel && s.secretLevel !== query.secretLevel) return false;
    const text = query.keyword.trim().toLowerCase();
    if (text && !`${s.docNo} ${s.problemDesc} ${s.org}`.toLowerCase().includes(text)) return false;
    return true;
  })
);

const topNominees = computed(() => [...nominees.value].sort((a, b) => b.score - a.score).slice(0, 10));

const nodeSection: Record<string, string> = {
  HANDBOOK_HQ: 'plan',
  LOCALIZE: 'plan',
  QTR_TRACK: 'plan',
  RISK_ASSESS: 'risk',
  MAJOR_DEFECT: 'supervision',
  APPRAISE: 'duty',
  SELF_EVAL: 'supervision',
  WORK_REPORT: 'duty'
};

function nodeTone(status: CycleNode['status']): 'green' | 'info' | 'yellow' | 'red' {
  if (status === 'DONE') return 'green';
  if (status === 'DOING') return 'info';
  if (status === 'DUE') return 'yellow';
  return 'red';
}

function pickNode(node: CycleNode): void {
  activeNode.value = node.code;
  const section = nodeSection[node.code];
  if (section) {
    document.getElementById(`ics-section-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [n, t, nom, sup, duty] = await Promise.all([
      icsCoreApi.cycleNodes(),
      icsCoreApi.planTask.page({ pageNum: 1, pageSize: 50 }),
      icsCoreApi.nominee.list(),
      icsCoreApi.supervision.page({}),
      icsCoreApi.dutyMatrix()
    ]);
    nodes.value = n;
    tasks.value = applyOverlay(TASK_KEY, t.rows);
    nominees.value = nom;
    supervision.value = applyOverlay(SUP_KEY, sup);
    duties.value = duty;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function urge(task: PlanTask): Promise<void> {
  try {
    await icsCoreApi.planTask.urge(task.id);
    toastOk('已生成督办并推送提醒');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const dispatchOptions = [
  { label: '整改事项', value: 'RECTIFY' },
  { label: 'SoD 冲突', value: 'SOD' },
  { label: '风险事件', value: 'MRE' },
  { label: '案件线索', value: 'CASE' },
  { label: '举报草稿', value: 'WHISTLE' },
  { label: '缺陷草稿', value: 'DEFECT' }
];

const dispatchModal = reactive({
  show: false,
  saving: false,
  item: null as SupervisionItem | null,
  target: null as DispatchTarget | null
});

function openDispatch(item: SupervisionItem): void {
  dispatchModal.item = item;
  dispatchModal.target = null;
  dispatchModal.show = true;
}

async function submitDispatch(): Promise<void> {
  const item = dispatchModal.item;
  if (!item) return;
  if (!dispatchModal.target) {
    toastError('请选择分发目标域');
    return;
  }
  dispatchModal.saving = true;
  try {
    const targetLabel = dispatchOptions.find(o => o.value === dispatchModal.target)?.label || '';
    if (item.id.startsWith('C11SUP-')) {
      overlayUpdate(SUP_KEY, item.id, {
        patch: {
          status: 'DISPATCHED',
          dispatched: dispatchModal.target,
          feedback: `已分发至${targetLabel}（演示内存态）`
        },
        action: '分发监督线索',
        detail: `${item.docNo} → ${targetLabel}`
      });
    } else {
      await icsCoreApi.supervision.dispatch(item.id, dispatchModal.target);
    }
    toastOk('线索已推送目标域，分发记录已留痕');
    dispatchModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    dispatchModal.saving = false;
  }
}

// ---------------- C11 本地维护：计划任务 / 监督线索 / 导出 ----------------

const taskForm = reactive<Record<string, unknown>>({ title: '', org: '', owner: '', dueAt: '', progress: 0 });
const taskModal = reactive({ show: false, saving: false, mode: 'create' as 'create' | 'edit', id: '' });
const taskFields = [
  { key: 'title', label: '任务名称', required: true, span: true, maxlength: 80 },
  { key: 'org', label: '责任单位', required: true, maxlength: 40 },
  { key: 'owner', label: '责任人', required: true, maxlength: 20 },
  { key: 'dueAt', label: '截止日期', type: 'date' as const, required: true },
  { key: 'progress', label: '进度(%)', type: 'number' as const, min: 0, max: 100 }
];

function openTaskCreate(): void {
  taskModal.mode = 'create';
  taskModal.id = '';
  Object.assign(taskForm, { title: '', org: '', owner: '', dueAt: '', progress: 0 });
  taskModal.show = true;
}

function openTaskEdit(row: PlanTask): void {
  taskModal.mode = 'edit';
  taskModal.id = row.id;
  Object.assign(taskForm, {
    title: row.title,
    org: row.org,
    owner: row.owner,
    dueAt: row.dueAt,
    progress: row.progress
  });
  taskModal.show = true;
}

async function submitTask(): Promise<void> {
  if (
    !String(taskForm.title || '').trim() ||
    !String(taskForm.org || '').trim() ||
    !String(taskForm.owner || '').trim() ||
    !taskForm.dueAt
  ) {
    toastError('请完整填写任务名称、责任单位、责任人与截止日期');
    return;
  }
  const progress = Number(taskForm.progress ?? 0);
  if (Number.isNaN(progress) || progress < 0 || progress > 100) {
    toastError('进度需为 0-100 的数字');
    return;
  }
  taskModal.saving = true;
  try {
    if (taskModal.mode === 'create') {
      const row: PlanTask = {
        id: nextId('C11TASK'),
        code: `RW-${Date.now().toString().slice(-6)}`,
        source: 'MANUAL',
        nodeCode: 'QTR_TRACK',
        title: String(taskForm.title).trim(),
        org: String(taskForm.org).trim(),
        owner: String(taskForm.owner).trim(),
        dueAt: String(taskForm.dueAt),
        progress,
        overdue: false,
        urgeCount: 0,
        status: progress >= 100 ? 'SUBMITTED' : 'DOING'
      };
      overlayCreate(TASK_KEY, row, { action: '新增计划任务', detail: row.title });
      toastOk('计划任务已新增（演示内存态，刷新还原）');
    } else {
      overlayUpdate(TASK_KEY, taskModal.id, {
        patch: { title: taskForm.title, org: taskForm.org, owner: taskForm.owner, dueAt: taskForm.dueAt, progress },
        action: '编辑计划任务',
        detail: String(taskForm.title)
      });
      toastOk('任务已保存（演示内存态）');
    }
    taskModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    taskModal.saving = false;
  }
}

function removeTask(row: PlanTask): void {
  overlayRemove(TASK_KEY, row.id, { action: '删除计划任务', detail: row.title });
  toastOk('任务已删除（演示内存态，刷新还原）');
  load();
}

const supForm = reactive<Record<string, unknown>>({
  docNo: '',
  sourceType: '内部监督',
  org: '',
  problemDesc: '',
  amount: 0,
  secretLevel: 'INTERNAL',
  occurDate: ''
});
const supModal = reactive({ show: false, saving: false });
const supFields = [
  { key: 'docNo', label: '线索编号', required: true, maxlength: 40 },
  { key: 'sourceType', label: '来源类型', required: true, maxlength: 30 },
  { key: 'org', label: '涉及单位', required: true, maxlength: 40 },
  { key: 'secretLevel', label: '密级', type: 'select' as const, required: true, options: secretOptions },
  { key: 'occurDate', label: '发生日期', type: 'date' as const },
  { key: 'amount', label: '金额(万元)', type: 'number' as const, min: 0 },
  { key: 'problemDesc', label: '问题描述', type: 'textarea' as const, required: true, span: true, maxlength: 300 }
];

function openSupCreate(): void {
  Object.assign(supForm, {
    docNo: `JD-${Date.now().toString().slice(-8)}`,
    sourceType: '内部监督',
    org: '',
    problemDesc: '',
    amount: 0,
    secretLevel: 'INTERNAL',
    occurDate: ''
  });
  supModal.show = true;
}

async function submitSup(): Promise<void> {
  if (
    !String(supForm.docNo || '').trim() ||
    !String(supForm.org || '').trim() ||
    !String(supForm.problemDesc || '').trim()
  ) {
    toastError('请完整填写线索编号、涉及单位与问题描述');
    return;
  }
  const amount = Number(supForm.amount ?? 0);
  if (Number.isNaN(amount) || amount < 0) {
    toastError('金额需为不小于 0 的数字');
    return;
  }
  supModal.saving = true;
  try {
    const row: SupervisionItem = {
      id: nextId('C11SUP'),
      docNo: String(supForm.docNo).trim(),
      sourceType: String(supForm.sourceType).trim(),
      org: String(supForm.org).trim(),
      problemDesc: String(supForm.problemDesc).trim(),
      problemClass: '其他',
      amount,
      occurDate: String(supForm.occurDate || ''),
      secretLevel: supForm.secretLevel as SupervisionItem['secretLevel'],
      tags: [],
      status: 'NEW',
      handler: '',
      dispatched: '',
      feedback: '',
      dupGroup: ''
    };
    overlayCreate(SUP_KEY, row, { action: '登记监督线索', detail: row.docNo });
    toastOk('监督线索已登记（演示内存态，刷新还原）');
    supModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    supModal.saving = false;
  }
}

function removeSup(row: SupervisionItem): void {
  overlayRemove(SUP_KEY, row.id, { action: '删除监督线索', detail: row.docNo });
  toastOk('线索已删除（演示内存态，刷新还原）');
  load();
}

function exportTasks(): void {
  exportRowsAuto({
    fileBase: 'ICS年度计划任务',
    title: '内控年度计划任务',
    rows: tasks.value as unknown as Record<string, unknown>[],
    titleMap: C11_TITLE_MAP
  });
  toastOk(`已导出 ${tasks.value.length} 条任务（CSV）`);
}

function exportSupervision(): void {
  exportRowsAuto({
    fileBase: 'ICS监督共享台账',
    title: '监督问题信息共享台账（当前筛选）',
    rows: filteredSupervision.value as unknown as Record<string, unknown>[],
    titleMap: C11_TITLE_MAP
  });
  toastOk(`已导出 ${filteredSupervision.value.length} 条线索（CSV）`);
}

function exportNominees(): void {
  exportRowsAuto({
    fileBase: 'ICS风险提名排序',
    title: '年度风险评估提名与排序',
    rows: nominees.value as unknown as Record<string, unknown>[],
    titleMap: C11_TITLE_MAP
  });
  toastOk(`已导出 ${nominees.value.length} 条提名（CSV）`);
}

function masked(s: SupervisionItem, text: string): string {
  return s.secretLevel === 'SECRET' ? '***（涉密摘要已脱敏）' : text;
}

const dutyLayers = computed(() => [
  { layer: '治理层', items: duties.value.filter(d => d.layer === '治理层') },
  { layer: '一道防线', items: duties.value.filter(d => d.layer === '一道防线') },
  { layer: '二道防线', items: duties.value.filter(d => d.layer === '二道防线') },
  { layer: '三道防线', items: duties.value.filter(d => d.layer === '三道防线') }
]);

function taskStatusTag(r: PlanTask) {
  if (r.overdue) return h(LightTag, { tone: 'red', text: '逾期' });
  if (r.status === 'SUBMITTED') return h(LightTag, { tone: 'green', text: '已提交' });
  if (r.status === 'DUE') return h(LightTag, { tone: 'yellow', text: '临期' });
  return h(LightTag, { tone: 'info', text: '进行中' });
}

function supervisionStatusTag(r: SupervisionItem) {
  let type: 'success' | 'default' | 'info' = 'info';
  if (r.status === 'CLOSED') type = 'success';
  else if (r.status === 'NEW') type = 'default';
  let text = '已闭环';
  if (r.status === 'NEW') text = '待分发';
  else if (r.status === 'DISPATCHED') text = '已分发';
  else if (r.status === 'FEEDBACK') text = '已反馈';
  return h(NTag, { size: 'tiny', bordered: false, type }, () => text);
}

function secretTag(r: SupervisionItem) {
  let tone: 'red' | 'yellow' | 'neutral' = 'neutral';
  let text = '秘密';
  if (r.secretLevel === 'SECRET') {
    tone = 'red';
    text = '秘密';
  } else if (r.secretLevel === 'INTERNAL') {
    tone = 'yellow';
    text = '内部';
  } else if (r.secretLevel === 'PUBLIC') {
    tone = 'neutral';
    text = '公开';
  }
  return h(LightTag, { tone, text });
}

const taskColumns = [
  { title: '编号', key: 'code', width: 120, render: (r: PlanTask) => h('span', { class: 'mono' }, r.code) },
  {
    title: '任务',
    key: 'title',
    minWidth: 200,
    render: (r: PlanTask) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.title),
        h(NTag, { size: 'tiny', bordered: false, type: r.source === 'CYCLE' ? 'info' : 'default' }, () =>
          r.source === 'CYCLE' ? '周期生成' : '手工'
        )
      ])
  },
  { title: '责任单位', key: 'org', width: 140 },
  { title: '责任人', key: 'owner', width: 100 },
  {
    title: '截止时间',
    key: 'dueAt',
    width: 120,
    render: (r: PlanTask) => h('span', { class: r.overdue ? 'overdue' : '' }, r.dueAt)
  },
  {
    title: '进度',
    key: 'progress',
    width: 160,
    render: (r: PlanTask) =>
      h('span', { class: 'prog-cell' }, [
        h('span', { class: 'prog-track' }, [
          h('span', { class: ['prog-fill', r.overdue ? 'danger' : ''], style: { width: `${r.progress}%` } })
        ]),
        h('span', { class: 'prog-num' }, `${r.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: PlanTask) => taskStatusTag(r)
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (r: PlanTask) =>
      h('div', { style: 'display:flex;gap:4px;align-items:center' }, [
        h(
          NPopconfirm,
          { onPositiveClick: () => urge(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '催办'),
            default: () => `确认向 ${r.owner} 发送督办提醒？`
          }
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTaskEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTask(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除任务「${r.title}」？演示态刷新后还原。`
          }
        )
      ])
  }
];

const nomineeColumns = [
  { title: '单位', key: 'org', width: 140 },
  { title: '风险事项', key: 'riskName', minWidth: 180 },
  { title: '风险类别', key: 'riskClass', width: 120 },
  { title: '影响', key: 'impact', width: 80, render: (r: Nominee) => h('span', { class: 'num' }, String(r.impact)) },
  {
    title: '可能性',
    key: 'likelihood',
    width: 80,
    render: (r: Nominee) => h('span', { class: 'num' }, String(r.likelihood))
  },
  {
    title: '风险值',
    key: 'score',
    width: 90,
    render: (r: Nominee) => h('span', { class: 'num strong' }, String(r.score))
  },
  { title: '牵头领导', key: 'ownerLeader', width: 110 }
];

const supervisionColumns = [
  { title: '编号', key: 'docNo', width: 140, render: (r: SupervisionItem) => h('span', { class: 'mono' }, r.docNo) },
  { title: '来源', key: 'sourceType', width: 110 },
  { title: '问题描述', key: 'problemDesc', minWidth: 200, render: (r: SupervisionItem) => masked(r, r.problemDesc) },
  { title: '单位', key: 'org', width: 130 },
  {
    title: '金额(万元)',
    key: 'amount',
    width: 100,
    render: (r: SupervisionItem) => h('span', { class: 'num' }, r.amount || '-')
  },
  {
    title: '密级',
    key: 'secretLevel',
    width: 90,
    render: (r: SupervisionItem) => secretTag(r)
  },
  {
    title: '分发状态',
    key: 'status',
    width: 100,
    render: (r: SupervisionItem) => supervisionStatusTag(r)
  },
  {
    title: '分发 / 操作',
    key: 'dispatch',
    width: 230,
    render: (r: SupervisionItem) =>
      h('div', { style: 'display:flex;gap:4px;align-items:center;flex-wrap:wrap' }, [
        r.dispatched
          ? h('span', { class: 'muted' }, r.feedback || '已分发')
          : h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDispatch(r) }, () => '分发'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSup(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除线索「${r.docNo}」？演示态刷新后还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="内控运营工作台" desc="年度周期节点、计划任务、风险评估提名、监督共享线索与三道防线职责一览">
    <PageAiAdvice page-key="ics/workbench" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 问题 / 单位"
          clearable
          style="width: 220px"
        />
        <NSelect
          v-model:value="query.sourceType"
          size="small"
          placeholder="来源类型"
          clearable
          :options="sourceOptions"
          style="width: 150px"
        />
        <NSelect
          v-model:value="query.secretLevel"
          size="small"
          placeholder="密级"
          clearable
          :options="secretOptions"
          style="width: 120px"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <!-- 年度周期时间轴 -->
      <PanelCard title="年度内控运营周期" extra="2027 年度 · 点击节点定位对应区块">
        <div class="timeline">
          <button
            v-for="node in nodes"
            :key="node.code"
            type="button"
            class="tl-node"
            :class="{ active: activeNode === node.code }"
            @click="pickNode(node)"
          >
            <span class="tl-dot" :class="`tl-${node.status}`" />
            <span class="tl-date">{{ node.monthDay }}</span>
            <span class="tl-title">{{ node.title }}</span>
            <LightTag :tone="nodeTone(node.status)" :text="NODE_STATUS_MAP[node.status]" />
          </button>
        </div>
      </PanelCard>

      <!-- 年度计划任务 -->
      <PanelCard id="ics-section-plan" title="年度计划任务" extra="周期任务与手工任务，逾期标红并可催办">
        <template #extra>
          <NButton size="tiny" @click="exportTasks">导出 CSV</NButton>
          <NButton size="tiny" type="primary" @click="openTaskCreate">新增任务</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="taskColumns"
          :data="tasks"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PlanTask) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无计划任务" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <!-- 风险评估两步法 -->
      <PanelCard id="ics-section-risk" title="年度风险评估（两步法）" extra="第一步缺陷清单摘要 → 第二步单位提名与排序">
        <template #extra>
          <NButton size="tiny" @click="exportNominees">导出提名 CSV</NButton>
        </template>
        <div class="stepper">
          <div class="step done">
            <span class="step-no">1</span>
            <span>缺陷清单摘要</span>
          </div>
          <span class="step-line" />
          <div class="step active">
            <span class="step-no">2</span>
            <span>单位提名与重大风险排序</span>
          </div>
        </div>
        <div class="risk-grid">
          <NDataTable
            class="dt"
            :columns="nomineeColumns"
            :data="nominees"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: Nominee) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无风险提名" size="small" />
            </template>
          </NDataTable>
          <div class="rank-panel">
            <div class="rank-title">年度重大风险 TOP 榜单</div>
            <div v-for="(n, idx) in topNominees" :key="n.id" class="rank-row">
              <span class="rank-no" :class="{ top: idx < 3 }">{{ idx + 1 }}</span>
              <span class="rank-name">{{ n.riskName }}</span>
              <span class="rank-score">{{ n.score }} 分</span>
            </div>
            <div class="meeting-card">
              <div class="rank-title">风险评估研讨会记录</div>
              <p>
                2027-01-12 集团风险评估会，审议提名事项 7 项，确定重大风险 3
                项；各单位按评分结果落实应对策略与责任领导。
              </p>
            </div>
          </div>
        </div>
      </PanelCard>

      <!-- 监督共享台账 -->
      <PanelCard
        id="ics-section-supervision"
        title="监督问题信息共享"
        extra="多来源线索贯通，支持去重提示与分发给整改/SoD/事件/案件/举报/缺陷域"
      >
        <template #extra>
          <NButton size="tiny" @click="exportSupervision">导出当前筛选 CSV</NButton>
          <NButton size="tiny" type="primary" @click="openSupCreate">登记线索</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="supervisionColumns"
          :data="filteredSupervision"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: SupervisionItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无监督线索" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <!-- 职责矩阵 -->
      <PanelCard id="ics-section-duty" title="三道防线职责矩阵" extra="建设/执行主体与评价主体分离校验，冲突项高亮">
        <div class="duty-grid">
          <div v-for="layer in dutyLayers" :key="layer.layer" class="duty-col">
            <div class="duty-layer">{{ layer.layer }}</div>
            <div v-for="d in layer.items" :key="d.id" class="duty-item" :class="{ conflict: d.conflict }">
              <div class="duty-head">
                <span class="duty-role">{{ d.roleName }}</span>
                <NTag size="tiny" :bordered="false">{{ d.raci }}</NTag>
              </div>
              <p>{{ d.dutyDesc }}</p>
              <div class="duty-meta">
                <span class="mono">{{ d.dutyCode }}</span>
                <span>{{ d.clauseRef }}</span>
              </div>
              <NTag v-if="d.conflict" size="tiny" type="error" :bordered="false">
                分离冲突：评价主体不得兼任建设执行主体
              </NTag>
            </div>
          </div>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 监督线索分发确认 -->
    <NModal v-model:show="dispatchModal.show" preset="card" title="分发监督线索" :style="{ width: '480px' }">
      <div v-if="dispatchModal.item" class="dispatch-body">
        <div class="dispatch-head">
          <span class="mono">{{ dispatchModal.item.docNo }}</span>
          <span>{{ dispatchModal.item.org }}</span>
        </div>
        <p class="dispatch-desc">{{ dispatchModal.item.problemDesc }}</p>
        <div class="dispatch-field">
          <label>
            目标域
            <i>*</i>
          </label>
          <NSelect
            v-model:value="dispatchModal.target"
            size="small"
            placeholder="请选择分发目标域"
            :options="dispatchOptions"
          />
        </div>
        <p class="dispatch-tip">分发后线索状态变更为“已分发”，目标域处理结果将回写本台账并留痕。</p>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="dispatchModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="dispatchModal.saving" @click="submitDispatch">
            确认分发
          </NButton>
        </div>
      </template>
    </NModal>

    <C11FormModal
      v-model:show="taskModal.show"
      :title="taskModal.mode === 'create' ? '新增计划任务' : '编辑计划任务'"
      :fields="taskFields"
      :model="taskForm"
      :saving="taskModal.saving"
      note="演示内存态维护，刷新页面后还原为种子数据；催办仍走后端演示接口。"
      @save="submitTask"
    />
    <C11FormModal
      v-model:show="supModal.show"
      title="登记监督共享线索"
      :fields="supFields"
      :model="supForm"
      :saving="supModal.saving"
      note="演示内存态维护，刷新页面后还原；种子线索分发仍走后端演示接口。"
      @save="submitSup"
    />
  </AuditPage>
</template>

<style scoped>
.timeline {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 12px;
  min-width: 0;
}
.tl-node {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.tl-node:hover,
.tl-node.active {
  border-color: var(--pv-primary);
}
.tl-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.tl-DONE {
  background: rgb(var(--success-color));
}
.tl-DOING {
  background: rgb(var(--info-color));
}
.tl-DUE {
  background: rgb(var(--warning-color));
}
.tl-OVERDUE {
  background: rgb(var(--error-color));
}
.tl-date {
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  text-align: center;
  line-height: 1.4;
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
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.strong) {
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.muted) {
  color: var(--pv-muted);
  font-size: 12px;
}
.dt :deep(.overdue) {
  color: rgb(var(--error-color));
  font-weight: 600;
  white-space: nowrap;
}
.dt :deep(.prog-cell) {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.dt :deep(.prog-track) {
  display: inline-block;
  width: 100px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
  vertical-align: middle;
}
.dt :deep(.prog-fill) {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--info-color));
}
.dt :deep(.prog-fill.danger) {
  background: rgb(var(--error-color));
}
.dt :deep(.prog-num) {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.stepper {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.step {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--pv-muted);
}
.step.active {
  color: var(--pv-text);
  font-weight: 600;
}
.step.done {
  color: rgb(var(--success-color));
}
.step-no {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--pv-fill);
  font-size: 12px;
  font-weight: 600;
}
.step-line {
  flex: 1 1 auto;
  height: 1px;
  background: var(--pv-border-soft);
}
.risk-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  min-width: 0;
}
.rank-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.rank-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.rank-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.rank-no {
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rank-no.top {
  background: rgb(var(--warning-color) / 0.12);
  color: rgb(var(--warning-color));
  font-weight: 600;
}
.rank-name {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--pv-text-2);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.rank-score {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.meeting-card {
  margin-top: 4px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.meeting-card p {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.duty-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  min-width: 0;
}
.duty-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.duty-layer {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.duty-item {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
}
.duty-item.conflict {
  border-color: rgb(var(--error-color) / 0.4);
}
.duty-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.duty-role {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.duty-item p {
  margin: 6px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.duty-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.dispatch-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 12px;
}
.dispatch-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--pv-text);
  font-weight: 600;
}
.dispatch-desc {
  margin: 0;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.dispatch-field {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}
.dispatch-field label {
  color: var(--pv-text-2);
}
.dispatch-field label i {
  color: var(--pv-error);
  font-style: normal;
}
.dispatch-tip {
  margin: 0;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .timeline {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .risk-grid,
  .duty-grid {
    grid-template-columns: 1fr;
  }
}
</style>

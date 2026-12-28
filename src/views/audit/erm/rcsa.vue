<script setup lang="ts">
// 20261225-chenweihua：FE-ERM-02 RCSA 风险与控制自我评估。
// 评估任务/周期、被评估单位、固有风险→剩余风险评估（可能性×影响 5 分制）、控制有效性、
// 评估状态流转（待评估/评估中/待复核/已完成）；录入评分、缺陷一键生成并跳转关联模块。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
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
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBRowOps from '../components/gap/gapB-RowOps.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import HeatmapMatrix from '../components/HeatmapMatrix.vue';
import { ermApi } from '../api/erm-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ControlEffectiveness, RcsaDefect, RcsaTask } from '../demo/ext/erm';
import type { HeatmapCell } from '../types';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ErmRcsa' });

// B 批：行内编辑/删除宿主（列 render 先于下方逻辑定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

const router = useRouter();

const STATUS_MAP: Record<RcsaTask['status'], string> = {
  TODO: '待评估',
  ASSESSING: '评估中',
  REVIEWING: '待复核',
  DONE: '已完成'
};

const EFF_MAP: Record<ControlEffectiveness, string> = {
  EFFECTIVE: '有效',
  PARTIAL: '部分有效',
  INEFFECTIVE: '无效'
};

function statusTagType(s: RcsaTask['status']): 'default' | 'info' | 'warning' | 'success' {
  if (s === 'ASSESSING') return 'info';
  if (s === 'REVIEWING') return 'warning';
  if (s === 'DONE') return 'success';
  return 'default';
}

function effTagType(e: ControlEffectiveness): 'success' | 'warning' | 'error' {
  if (e === 'EFFECTIVE') return 'success';
  if (e === 'PARTIAL') return 'warning';
  return 'error';
}

type RcsaItem = RcsaTask['items'][number];

const taskColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: RcsaTask) => h('span', { class: 'mono' }, r.code) },
  {
    title: '周期 / 单位',
    key: 'unitName',
    minWidth: 200,
    render: (r: RcsaTask) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.unitName),
        h('div', { class: 'sub' }, `${r.period} · 负责人 ${r.ownerName}`)
      ])
  },
  { title: '风险等级', key: 'level', width: 90, render: (r: RcsaTask) => residualLevel(r) },
  {
    title: '评估项',
    key: 'itemCount',
    width: 90,
    render: (r: RcsaTask) => h('span', { class: 'num' }, String(r.items.length))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: RcsaTask) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 282,
    render: (r: RcsaTask) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status === 'ASSESSING') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => submitTask(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => '提交复核'),
              default: () => `确认将「${r.code}」评估结果提交复核？提交后评估项将锁定待复核。`
            }
          )
        );
      }
      if (r.status === 'REVIEWING') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => reviewPass(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '复核通过'),
              default: () => `确认「${r.code}」复核通过并完成评估？通过后任务转入已完成台账。`
            }
          )
        );
      }
      btns.push(
        h(GapBRowOps, {
          row: r,
          editText: '编辑',
          deleteText: '删除',
          confirmTitle: `确认删除 RCSA 评估任务「${r.code}」？删除仅作用于当前页面内存态，刷新后复位。`,
          onEdit: (x: RcsaTask) => gapBHost.value?.openEdit(x),
          onDelete: (x: RcsaTask) => gapBHost.value?.remove(x)
        })
      );
      return h('div', { class: 'ops gapb-ops-cell' }, btns);
    }
  }
];

function residualLevel(task: RcsaTask): string {
  let max = 0;
  task.items.forEach(i => {
    max = Math.max(max, i.residualLikelihood * i.residualImpact);
  });
  if (max >= 16) return '高';
  if (max >= 9) return '中';
  if (max > 0) return '低';
  return '-';
}

const loading = ref(false);
const err = ref('');
const rows = ref<RcsaTask[]>([]);
const total = ref(0);
const units = ref<string[]>([]);
const defects = ref<RcsaDefect[]>([]);

const query = reactive({
  keyword: '',
  status: null as string | null,
  unitName: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const stats = ref({ todo: 0, assessing: 0, reviewing: 0, done: 0 });

async function loadStats(): Promise<void> {
  try {
    const page = await ermApi.rcsa.page({ pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    const list = page.rows || [];
    stats.value = {
      todo: list.filter(r => r.status === 'TODO').length,
      assessing: list.filter(r => r.status === 'ASSESSING').length,
      reviewing: list.filter(r => r.status === 'REVIEWING').length,
      done: list.filter(r => r.status === 'DONE').length
    };
  } catch {
    // 统计加载失败不阻断台账，保持零值
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await ermApi.rcsa.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      unitName: query.unitName || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
    await Promise.all([loadDefects(), loadStats()]);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadUnits(): Promise<void> {
  try {
    units.value = await ermApi.rcsa.units();
  } catch {
    units.value = [];
  }
}

async function loadDefects(): Promise<void> {
  try {
    defects.value = await ermApi.rcsa.defects();
  } catch {
    defects.value = [];
  }
}

onMounted(async () => {
  await loadUnits();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.unitName = null;
  query.pageNum = 1;
  load();
}

/** 导出 RCSA 任务台账 CSV（当前筛选全量） */
async function exportLedger(): Promise<void> {
  try {
    const page = await ermApi.rcsa.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      unitName: query.unitName || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下暂无评估任务可导出');
      return;
    }
    const header = ['任务编号', '评估周期', '被评估单位', '负责人', '复核人', '评估项数', '最高风险等级', '状态'];
    const lines = list.map(r =>
      [
        r.code,
        r.period,
        r.unitName,
        r.ownerName,
        r.reviewer || '',
        r.items.length,
        residualLevel(r),
        STATUS_MAP[r.status]
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `RCSA评估任务台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${list.length} 个评估任务（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

/** 导出单个任务 RCSA 评估报告 Word */
function exportTaskWord(task: RcsaTask): void {
  const itemRows = task.items
    .map(
      i => `<tr>
<td>${escapeHtml(i.riskName)}</td><td>${escapeHtml(i.category)}</td>
<td style="text-align:center">${i.inherentLikelihood}×${i.inherentImpact}=${i.inherentLikelihood * i.inherentImpact}</td>
<td style="text-align:center">${i.residualLikelihood}×${i.residualImpact}=${i.residualLikelihood * i.residualImpact}</td>
<td>${escapeHtml(EFF_MAP[i.controlEffectiveness])}</td>
<td>${escapeHtml(i.defectNote || '')}</td>
</tr>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>RCSA 评估报告 ${escapeHtml(task.code)}</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:5px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>风险与控制自我评估报告</h1>
<table>
<tr><th>任务编号</th><td>${escapeHtml(task.code)}</td><th>状态</th><td>${escapeHtml(STATUS_MAP[task.status])}</td></tr>
<tr><th>评估周期</th><td>${escapeHtml(task.period)}</td><th>被评估单位</th><td>${escapeHtml(task.unitName)}</td></tr>
<tr><th>负责人</th><td>${escapeHtml(task.ownerName)}</td><th>复核人</th><td>${escapeHtml(task.reviewer || '—')}</td></tr>
<tr><th>评估项数</th><td>${task.items.length}</td><th>最高剩余风险等级</th><td>${escapeHtml(residualLevel(task))}</td></tr>
</table>
<h2>评估项明细</h2>
<table><thead><tr><th>风险事项</th><th>类别</th><th>固有分</th><th>剩余分</th><th>控制有效性</th><th>缺陷说明</th></tr></thead>
<tbody>${itemRows || '<tr><td colspan="6">暂无评估项</td></tr>'}</tbody></table>
<p style="margin-top:24px;">评估人：____________&emsp;复核人：____________&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(
    `RCSA评估报告-${task.code}-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('RCSA 评估报告 Word 已开始下载');
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, task: null as RcsaTask | null });

const itemColumns = [
  {
    title: '风险事项',
    key: 'riskName',
    minWidth: 200,
    render: (r: RcsaItem) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.riskName),
        r.defectNote ? h('div', { class: 'sub' }, r.defectNote) : null
      ])
  },
  { title: '类别', key: 'category', width: 110, render: (r: RcsaItem) => h('span', { class: 'sub' }, r.category) },
  {
    title: '固有分',
    key: 'inherent',
    width: 110,
    render: (r: RcsaItem) =>
      h(
        'span',
        { class: 'num' },
        `${r.inherentLikelihood}×${r.inherentImpact} = ${r.inherentLikelihood * r.inherentImpact}`
      )
  },
  {
    title: '剩余分',
    key: 'residual',
    width: 110,
    render: (r: RcsaItem) =>
      h(
        'span',
        { class: 'num' },
        `${r.residualLikelihood}×${r.residualImpact} = ${r.residualLikelihood * r.residualImpact}`
      )
  },
  {
    title: '控制有效性',
    key: 'controlEffectiveness',
    width: 100,
    render: (r: RcsaItem) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: effTagType(r.controlEffectiveness) },
        () => EFF_MAP[r.controlEffectiveness]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: RcsaItem) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => openScore(detail.task!, r.id) },
          () => '评分'
        ),
        h(
          NButton,
          { text: true, type: 'warning', size: 'tiny', onClick: () => openDefect(detail.task!, r.id) },
          () => '缺陷'
        )
      ])
  }
];

function heatCells(task: RcsaTask): HeatmapCell[] {
  const map = new Map<string, number>();
  task.items.forEach(i => {
    const key = `${i.residualLikelihood}-${i.residualImpact}`;
    map.set(key, (map.get(key) || 0) + 1);
  });
  return [...map.entries()].map(([key, cnt]) => {
    const [l, i] = key.split('-').map(Number);
    return { likelihood: l, impact: i, cnt };
  });
}

async function openDetail(task: RcsaTask): Promise<void> {
  try {
    detail.task = await ermApi.rcsa.detail(task.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitTask(task: RcsaTask): Promise<void> {
  try {
    await ermApi.rcsa.submit(task.id);
    toastOk('已提交复核');
    await load();
    if (detail.task?.id === task.id) detail.task = await ermApi.rcsa.detail(task.id);
  } catch (e) {
    toastError(e);
  }
}

async function reviewPass(task: RcsaTask): Promise<void> {
  try {
    await ermApi.rcsa.reviewPass(task.id);
    toastOk('复核通过，评估已完成');
    await load();
    if (detail.task?.id === task.id) detail.task = await ermApi.rcsa.detail(task.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 评分录入 ----------------

const scoreModal = reactive({
  show: false,
  taskId: '',
  itemId: '',
  riskName: '',
  form: {
    inherentLikelihood: 3,
    inherentImpact: 3,
    residualLikelihood: 3,
    residualImpact: 3,
    controlEffectiveness: 'PARTIAL' as ControlEffectiveness
  }
});

function openScore(task: RcsaTask, itemId: string): void {
  const item = task.items.find(i => i.id === itemId);
  if (!item) return;
  scoreModal.show = true;
  scoreModal.taskId = task.id;
  scoreModal.itemId = itemId;
  scoreModal.riskName = item.riskName;
  scoreModal.form = {
    inherentLikelihood: item.inherentLikelihood,
    inherentImpact: item.inherentImpact,
    residualLikelihood: item.residualLikelihood,
    residualImpact: item.residualImpact,
    controlEffectiveness: item.controlEffectiveness
  };
}

async function submitScore(): Promise<void> {
  try {
    await ermApi.rcsa.recordScore(scoreModal.taskId, scoreModal.itemId, scoreModal.form);
    toastOk('评分已录入');
    scoreModal.show = false;
    await load();
    if (detail.task) detail.task = await ermApi.rcsa.detail(detail.task.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 缺陷生成 ----------------

const defectModal = reactive({
  show: false,
  taskId: '',
  itemId: '',
  riskName: '',
  desc: ''
});

function openDefect(task: RcsaTask, itemId: string): void {
  const item = task.items.find(i => i.id === itemId);
  if (!item) return;
  defectModal.show = true;
  defectModal.taskId = task.id;
  defectModal.itemId = itemId;
  defectModal.riskName = item.riskName;
  defectModal.desc = item.defectNote || '';
}

async function submitDefect(): Promise<void> {
  if (!defectModal.desc.trim()) {
    toastError('请填写缺陷描述（控制设计或运行缺陷、成因与影响）');
    return;
  }
  try {
    await ermApi.rcsa.generateDefect(defectModal.taskId, defectModal.itemId, defectModal.desc.trim());
    toastOk('缺陷已生成');
    defectModal.show = false;
    await load();
    if (detail.task) detail.task = await ermApi.rcsa.detail(detail.task.id);
  } catch (e) {
    toastError(e);
  }
}

function jumpTo(path: string): void {
  router.push(path);
}

// ---------------- 新增任务 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { period: '', unitName: '', ownerName: '' }
});

// B 批：RCSA 任务内存态编辑字段（删除/新增由 GapBCrudHost 承载，刷新复位）
const gapBFields: GapBField[] = [
  { key: 'code', label: '任务编号', required: true },
  { key: 'period', label: '评估周期', required: true, placeholder: '如：2026 年下半年' },
  { key: 'unitName', label: '被评估单位', required: true, span: 2 },
  { key: 'ownerName', label: '评估负责人', required: true }
];

function openCreate(): void {
  createModal.form = { period: '', unitName: '', ownerName: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.period.trim()) {
    toastError('请填写评估周期（如：2026 年下半年）');
    return;
  }
  if (!createModal.form.unitName.trim()) {
    toastError('请选择被评估单位');
    return;
  }
  if (!createModal.form.ownerName.trim()) {
    toastError('请填写评估负责人');
    return;
  }
  createModal.saving = true;
  try {
    await ermApi.rcsa.create(createModal.form);
    toastOk('评估任务已创建');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}
</script>

<template>
  <AuditPage title="风险与控制自我评估（RCSA）" desc="固有风险与剩余风险评分、控制有效性评估、缺陷生成与跨模块联动">
    <PageAiAdvice page-key="erm/rcsa" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.unitName"
          size="small"
          placeholder="被评估单位"
          clearable
          :options="units.map(u => ({ label: u, value: u }))"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="评估状态"
          clearable
          :options="Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }))"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 单位 / 负责人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLedger">任务台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增评估任务</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ total }}</span>
        <span class="stat-label">任务总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.todo }}</span>
        <span class="stat-label">待评估</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.assessing }}</span>
        <span class="stat-label">评估中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.reviewing }}</span>
        <span class="stat-label">待复核</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.done }}</span>
        <span class="stat-label">已完成</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="taskColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: RcsaTask) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无评估任务" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">本次评估生成缺陷（{{ defects.length }}）</span>
        <span class="panel-extra">
          <NButton text type="primary" size="tiny" @click="jumpTo('/audit/deficiency/list')">缺陷清单</NButton>
          <NButton text type="primary" size="tiny" @click="jumpTo('/audit/control/list')">控制库</NButton>
          <NButton text type="primary" size="tiny" @click="jumpTo('/audit/risk/list')">风险库</NButton>
        </span>
      </div>
      <div v-if="defects.length" class="defect-list">
        <div v-for="d in defects" :key="d.id" class="defect-row">
          <div class="defect-main">
            <div class="defect-head">
              <span class="mono">{{ d.code }}</span>
              <NTag size="tiny" :bordered="false" type="warning">{{ d.level }}</NTag>
              <span>{{ d.riskName }}</span>
            </div>
            <p class="defect-desc">{{ d.desc }}</p>
          </div>
          <span class="defect-time">{{ d.createdAt }}</span>
        </div>
      </div>
      <NEmpty v-else description="本次评估尚未生成缺陷" size="small" />
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="760" placement="right">
      <NDrawerContent v-if="detail.task" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.task.unitName }} · {{ detail.task.period }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.task.status)">
              {{ STATUS_MAP[detail.task.status] }}
            </NTag>
            <span class="mono">{{ detail.task.code }}</span>
            <span>复核人：{{ detail.task.reviewer }}</span>
          </div>
        </div>

        <div class="block">
          <label>剩余风险热力分布（可能性 × 影响）</label>
          <HeatmapMatrix :cells="heatCells(detail.task)" />
        </div>

        <div class="block">
          <label>评估项明细（{{ detail.task.items.length }}）</label>
          <NDataTable
            class="dt"
            :columns="itemColumns"
            :data="detail.task.items"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: RcsaItem) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无评估项明细" size="small" />
            </template>
          </NDataTable>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="exportTaskWord(detail.task)">导出评估报告（Word）</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 评分录入 -->
    <NDrawer v-model:show="scoreModal.show" :width="520" placement="right">
      <NDrawerContent title="录入风险评分" closable>
        <div class="d-block">
          <label>风险事项</label>
          <p>{{ scoreModal.riskName }}</p>
        </div>
        <div class="form-grid">
          <div class="f-row">
            <label>固有可能性</label>
            <NSelect
              v-model:value="scoreModal.form.inherentLikelihood"
              size="small"
              :options="[1, 2, 3, 4, 5].map(n => ({ label: `${n} 分`, value: n }))"
            />
          </div>
          <div class="f-row">
            <label>固有影响</label>
            <NSelect
              v-model:value="scoreModal.form.inherentImpact"
              size="small"
              :options="[1, 2, 3, 4, 5].map(n => ({ label: `${n} 分`, value: n }))"
            />
          </div>
          <div class="f-row">
            <label>剩余可能性</label>
            <NSelect
              v-model:value="scoreModal.form.residualLikelihood"
              size="small"
              :options="[1, 2, 3, 4, 5].map(n => ({ label: `${n} 分`, value: n }))"
            />
          </div>
          <div class="f-row">
            <label>剩余影响</label>
            <NSelect
              v-model:value="scoreModal.form.residualImpact"
              size="small"
              :options="[1, 2, 3, 4, 5].map(n => ({ label: `${n} 分`, value: n }))"
            />
          </div>
          <div class="f-row span2">
            <label>控制有效性</label>
            <NSelect
              v-model:value="scoreModal.form.controlEffectiveness"
              size="small"
              :options="[
                { label: '有效', value: 'EFFECTIVE' },
                { label: '部分有效', value: 'PARTIAL' },
                { label: '无效', value: 'INEFFECTIVE' }
              ]"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="scoreModal.show = false">取消</NButton>
            <NPopconfirm @positive-click="submitScore">
              <template #trigger>
                <NButton size="small" type="primary">保存评分</NButton>
              </template>
              确认保存该风险事项的固有 / 剩余评分与控制有效性评价？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 缺陷生成 -->
    <NDrawer v-model:show="defectModal.show" :width="520" placement="right">
      <NDrawerContent title="生成评估缺陷" closable>
        <div class="d-block">
          <label>风险事项</label>
          <p>{{ defectModal.riskName }}</p>
        </div>
        <div class="d-block">
          <label>缺陷描述</label>
          <NInput
            v-model:value="defectModal.desc"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="描述控制设计或运行中存在的缺陷、成因与影响"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="defectModal.show = false">取消</NButton>
            <NPopconfirm @positive-click="submitDefect">
              <template #trigger>
                <NButton size="small" type="primary">生成缺陷</NButton>
              </template>
              确认生成评估缺陷？缺陷将同步至缺陷清单并保留来源任务编号。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增任务 -->
    <NDrawer v-model:show="createModal.show" :width="520" placement="right">
      <NDrawerContent title="新增评估任务" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>评估周期</label>
            <NInput v-model:value="createModal.form.period" size="small" placeholder="如：2026 年下半年" />
          </div>
          <div class="f-row span2">
            <label>被评估单位</label>
            <NSelect
              v-model:value="createModal.form.unitName"
              size="small"
              :options="units.map(u => ({ label: u, value: u }))"
            />
          </div>
          <div class="f-row span2">
            <label>负责人</label>
            <NInput v-model:value="createModal.form.ownerName" size="small" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="createModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">创建</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <!-- B 批：编辑 / 删除 RCSA 任务（内存态） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      v-model:total="total"
      :fields="gapBFields"
      id-prefix="RCSA"
      title="RCSA评估任务"
      edit-title="编辑RCSA评估任务（演示）"
    />
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  display: flex;
  gap: 8px;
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.defect-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.defect-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.defect-main {
  min-width: 0;
}
.defect-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text);
}
.defect-desc {
  margin: 6px 0 0;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.defect-time {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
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
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.block {
  margin-bottom: 16px;
}
.block label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.gapb-ops-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>

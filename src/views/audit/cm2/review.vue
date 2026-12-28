<script setup lang="ts">
// 20261225-chenweihua：FE-W40-03 合规审查与强制咨询。
// 四类审查 Tab + SLA 倒计时；详情抽屉材料清单缺件红、承办意见表单（非通过必填理由）、出具意见与回执登记；
// 强制咨询范围配置；拦截演示卡（输入事项类型/金额 → 阻断并列出缺失项）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { cm2CoreApi } from '../api/cm2-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { cm2State } from '../demo/ext/cm2-core';
import type { CompReview, OpinionType, ReviewMaterial, ReviewType, ScopeRule } from '../demo/ext/cm2-core';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  genId,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';

defineOptions({ name: 'Cm2Review' });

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

const loading = ref(false);
const err = ref('');
const reviews = ref<CompReview[]>([]);
const scopeRules = ref<ScopeRule[]>([]);
const activeTab = ref('重大决策');

/** 审查台账 CSV（全量当前数据，含意见与回执） */
function exportLedger(): void {
  const header = [
    '编号',
    '标题',
    '类型',
    '单位',
    '强制咨询',
    '提交时间',
    '状态',
    '意见类型',
    '意见正文',
    '引用条款',
    '风险点',
    '回执编号'
  ];
  const rows = reviews.value.map(r =>
    [
      r.no,
      r.title,
      r.type,
      r.unit,
      r.mandatory ? '是' : '否',
      r.submitAt,
      r.status,
      r.opinion || '',
      r.opinionText || '',
      r.clauseRef || '',
      r.riskPoint || '',
      r.receiptNo || ''
    ]
      .map(csvCell)
      .join(',')
  );
  downloadBlob(
    `合规审查台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    `\uFEFF${header.join(',')}\n${rows.join('\n')}`,
    'text/csv;charset=utf-8'
  );
  toastOk('审查台账 CSV 已开始下载');
}

const reviewTypes: ReviewType[] = ['重大决策', '规章制度', '重大合同', '境外项目'];

const stats = computed(() => ({
  pending: reviews.value.filter(r => r.status === '待受理').length,
  reviewing: reviews.value.filter(r => r.status === '审查中').length,
  done: reviews.value.filter(r => r.status === '已出意见').length,
  overdue: reviews.value.filter(r => r.status === '超时').length
}));

const filtered = computed(() => reviews.value.filter(r => r.type === activeTab.value));

function sla(r: CompReview): { tone: 'info' | 'yellow' | 'red'; text: string } {
  if (r.overdue) return { tone: 'red', text: '已超时' };
  const left = (new Date(r.dueAt).getTime() - Date.now()) / 3600000;
  if (left <= 2) return { tone: 'yellow', text: `剩余 ${Math.max(0, Math.round(left))} 小时` };
  return { tone: 'info', text: `剩余 ${Math.round(left)} 小时` };
}

const opinionTone = (o: OpinionType | ''): 'green' | 'yellow' | 'red' | 'neutral' => {
  if (o === '通过') return 'green';
  if (o === '附条件') return 'yellow';
  if (o === '不通过') return 'red';
  return 'neutral';
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [rv, sr] = await Promise.all([cm2CoreApi.review.list({}), cm2CoreApi.review.scopeRules()]);
    reviews.value = rv;
    scopeRules.value = sr;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detail = reactive({
  show: false,
  item: null as CompReview | null,
  opinion: '' as OpinionType | '',
  opinionText: '',
  clauseRef: '',
  riskPoint: ''
});

async function openDetail(r: CompReview): Promise<void> {
  try {
    detail.item = await cm2CoreApi.review.detail(r.id);
    detail.opinion = detail.item.opinion;
    detail.opinionText = detail.item.opinionText;
    detail.clauseRef = detail.item.clauseRef;
    detail.riskPoint = detail.item.riskPoint;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitOpinion(): Promise<void> {
  if (!detail.item) return;
  if (!detail.opinion) {
    toastError('请选择意见类型（通过 / 附条件 / 不通过）');
    return;
  }
  if (!detail.opinionText.trim()) {
    toastError(detail.opinion === '通过' ? '请填写意见正文后再出具' : '附条件 / 不通过必须填写理由与整改要求');
    return;
  }
  if ((detail.opinion === '附条件' || detail.opinion === '不通过') && !detail.clauseRef.trim()) {
    toastError('附条件 / 不通过意见必须填写引用条款，便于被审查单位整改');
    return;
  }
  try {
    await cm2CoreApi.review.saveOpinion(detail.item.id, {
      // 抽屉初始态允许为空字符串，提交前已做前端必填校验；此处仅做编译期收窄，运行时传参不变。
      opinion: detail.opinion as OpinionType,
      opinionText: detail.opinionText.trim(),
      clauseRef: detail.clauseRef.trim(),
      riskPoint: detail.riskPoint.trim()
    });
    addTrace(
      traceKey('cm2-review', detail.item.id),
      '出具合规意见',
      `${detail.opinion}：${detail.opinionText.trim().slice(0, 80)}`
    );
    toastOk('合规意见已出具并留痕');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 意见书预览与导出 ----------------

const previewShow = ref(false);

/** 预览内容优先取已出具意见，其次取抽屉中未提交草稿 */
const previewData = computed(() => {
  const it = detail.item;
  if (!it) return null;
  return {
    no: it.no,
    title: it.title,
    type: it.type,
    unit: it.unit,
    submitAt: it.submitAt,
    opinion: (it.opinion || detail.opinion || '') as OpinionType | '',
    opinionText: it.opinionText || detail.opinionText,
    clauseRef: it.clauseRef || detail.clauseRef,
    riskPoint: it.riskPoint || detail.riskPoint,
    receiptNo: it.receiptNo || ''
  };
});

function openPreview(): void {
  if (!detail.item) return;
  if (!previewData.value?.opinion) {
    toastError('尚未选择意见类型并出具意见，无法预览正式意见书');
    return;
  }
  previewShow.value = true;
}

function exportOpinionWord(): void {
  const d = previewData.value;
  if (!d) return;
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>合规审查意见书 ${escapeHtml(d.no)}</title>
<style>body{font-family:"SimSun",serif;font-size:12pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}table{border-collapse:collapse;width:100%;}td{border:1px solid #333;padding:6px;} .lbl{background:#f5f5f5;width:110px;}</style></head>
<body>
<h1>合规审查意见书</h1>
<table>
<tr><td class="lbl">意见书编号</td><td>${escapeHtml(d.no)}</td><td class="lbl">审查类型</td><td>${escapeHtml(d.type)}</td></tr>
<tr><td class="lbl">审查事项</td><td colspan="3">${escapeHtml(d.title)}</td></tr>
<tr><td class="lbl">报送单位</td><td>${escapeHtml(d.unit)}</td><td class="lbl">提交时间</td><td>${escapeHtml(d.submitAt)}</td></tr>
<tr><td class="lbl">审查结论</td><td colspan="3"><b>${escapeHtml(d.opinion)}</b></td></tr>
<tr><td class="lbl">引用条款</td><td colspan="3">${escapeHtml(d.clauseRef || '—')}</td></tr>
<tr><td class="lbl">风险点</td><td colspan="3">${escapeHtml(d.riskPoint || '—')}</td></tr>
<tr><td class="lbl">意见正文</td><td colspan="3">${escapeHtml(d.opinionText).replace(/\n/g, '<br/>')}</td></tr>
<tr><td class="lbl">回执编号</td><td colspan="3">${escapeHtml(d.receiptNo || '未登记')}</td></tr>
</table>
<p style="margin-top:24px;">合规管理部（盖章）：____________&emsp;&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(`合规审查意见书-${d.no}.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('意见书 Word 文档已开始下载');
}

async function registerReceipt(): Promise<void> {
  if (!detail.item) return;
  try {
    const no = await cm2CoreApi.review.receipt(detail.item.id);
    addTrace(traceKey('cm2-review', detail.item.id), '登记回执', `回执编号 ${no}`);
    toastOk(`回执已登记：${no}`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function acceptReview(): Promise<void> {
  if (!detail.item) return;
  try {
    await cm2CoreApi.review.accept(detail.item.id);
    addTrace(traceKey('cm2-review', detail.item.id), '受理审查', '状态变更为审查中，SLA 开始计算');
    toastOk('已受理，进入审查');
    detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 强制咨询范围 ----------------

async function toggleRule(id: string): Promise<void> {
  try {
    await cm2CoreApi.review.scopeToggle(id);
    const rule = cm2State.scopeRules.find(x => x.id === id);
    addTrace(traceKey('cm2-scope', id), rule?.enabled ? '停用咨询规则' : '启用咨询规则', rule?.name || id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 拦截演示 ----------------

const block = reactive({
  type: '重大合同' as ReviewType,
  amount: 6000,
  result: null as { blocked: boolean; missing: string[]; message: string } | null
});

async function runCheck(): Promise<void> {
  try {
    block.result = await cm2CoreApi.review.checkBlock({ type: block.type, amount: Number(block.amount) || 0 });
  } catch (e) {
    toastError(e);
  }
}

const opinionOptions: Array<{ label: string; value: OpinionType }> = [
  { label: '通过', value: '通过' },
  { label: '附条件', value: '附条件' },
  { label: '不通过', value: '不通过' }
];

// ---------------- C02 深度：审查事项 / 范围规则维护、轨迹 ----------------

const REVIEW_EXPORT_COLUMNS = [
  { title: '编号', key: 'no' },
  { title: '标题', key: 'title' },
  { title: '类型', key: 'type' },
  { title: '单位', key: 'unit' },
  { title: '强制咨询', format: (r: CompReview) => (r.mandatory ? '是' : '否') },
  { title: '提交时间', key: 'submitAt' },
  { title: '状态', key: 'status' },
  { title: '意见类型', key: 'opinion' },
  { title: '回执编号', key: 'receiptNo' }
];

const reviewDepth = useC02Depth<CompReview>({
  entity: 'cm2-review',
  label: '合规审查事项',
  stateList: cm2State.reviews,
  baseName: '合规审查台账',
  wordTitle: '合规审查台账（全量）',
  columns: REVIEW_EXPORT_COLUMNS,
  fetchAll: () => cm2CoreApi.review.list({}),
  reload: load
});

const scopeDepth = useC02Depth<ScopeRule>({
  entity: 'cm2-scope',
  label: '强制咨询规则',
  stateList: cm2State.scopeRules,
  baseName: '强制咨询范围规则',
  wordTitle: '强制咨询范围规则',
  columns: [
    { title: '规则', key: 'name' },
    { title: '类型', key: 'type' },
    { title: '触发阈值', key: 'threshold' },
    { title: '说明', key: 'note' },
    { title: '启用', format: (s: ScopeRule) => (s.enabled ? '是' : '否') }
  ],
  reload: load
});

const reviewFields: DepthField[] = [
  { key: 'no', label: '审查编号', required: true },
  { key: 'title', label: '审查事项', required: true, full: true },
  { key: 'unit', label: '报送单位', required: true },
  { key: 'type', label: '审查类型', type: 'select', options: reviewTypes.map(t => ({ label: t, value: t })) },
  { key: 'submitAt', label: '提交日期', type: 'date', required: true },
  { key: 'dueAt', label: 'SLA 截止', type: 'date', required: true },
  { key: 'mandatory', label: '强制咨询', type: 'switch' }
];

const scopeFields: DepthField[] = [
  { key: 'name', label: '规则名称', required: true, full: true },
  { key: 'type', label: '适用类型', type: 'select', options: reviewTypes.map(t => ({ label: t, value: t })) },
  { key: 'threshold', label: '触发阈值', required: true, placeholder: '如：金额 ≥ 5000 万元' },
  { key: 'enabled', label: '立即启用', type: 'switch' },
  { key: 'note', label: '规则说明', type: 'textarea', full: true }
];

function saveReview(form: Record<string, unknown>): void {
  const isEdit = Boolean(reviewDepth.editing.value);
  const id = reviewDepth.editing.value?.id || genId('CM2-RV');
  const base: CompReview = reviewDepth.editing.value || {
    id,
    no: '',
    title: '',
    unit: '',
    type: '重大决策',
    mandatory: false,
    submitAt: '',
    dueAt: '',
    overdue: false,
    status: '待受理',
    opinion: '',
    materials: [],
    opinionText: '',
    clauseRef: '',
    riskPoint: '',
    receiptNo: ''
  };
  const row: CompReview = {
    ...base,
    id,
    no: String(form.no || base.no || id),
    title: String(form.title || ''),
    unit: String(form.unit || ''),
    type: (form.type as ReviewType) || base.type,
    mandatory: Boolean(form.mandatory),
    submitAt: String(form.submitAt || dayjs().format('YYYY-MM-DD')),
    dueAt: String(form.dueAt || dayjs().add(5, 'day').format('YYYY-MM-DD'))
  };
  const idx = cm2State.reviews.findIndex(x => x.id === id);
  if (idx >= 0) cm2State.reviews[idx] = row;
  else cm2State.reviews.unshift(row);
  addTrace(traceKey('cm2-review', id), isEdit ? '编辑审查事项' : '新增审查事项', `${row.no}「${row.title}」`);
  toastOk(isEdit ? '审查事项已更新（演示内存态）' : '审查事项已登记（演示内存态）');
  reviewDepth.modalShow.value = false;
  load();
}

function saveScope(form: Record<string, unknown>): void {
  const isEdit = Boolean(scopeDepth.editing.value);
  const id = scopeDepth.editing.value?.id || genId('CM2-SC');
  const row: ScopeRule = {
    id,
    name: String(form.name || ''),
    type: (form.type as ReviewType) || '重大决策',
    enabled: Boolean(form.enabled),
    threshold: String(form.threshold || ''),
    note: String(form.note || '')
  };
  const idx = cm2State.scopeRules.findIndex(x => x.id === id);
  if (idx >= 0) cm2State.scopeRules[idx] = row;
  else cm2State.scopeRules.unshift(row);
  addTrace(traceKey('cm2-scope', id), isEdit ? '编辑咨询规则' : '新增咨询规则', row.name);
  toastOk(isEdit ? '规则已更新（演示内存态）' : '规则已新增（演示内存态）');
  scopeDepth.modalShow.value = false;
  load();
}

// 材料清单子表维护
const newMaterial = ref('');

function syncMaterials(item: CompReview): void {
  const stored = cm2State.reviews.find(x => x.id === item.id);
  if (stored) stored.materials = item.materials.map(m => ({ ...m }));
}

function addMaterial(): void {
  const item = detail.item;
  if (!item) return;
  const name = newMaterial.value.trim();
  if (!name) {
    toastError('请输入材料名称');
    return;
  }
  const material: ReviewMaterial = { name, ready: false };
  item.materials.push(material);
  syncMaterials(item);
  addTrace(traceKey('cm2-review', item.id), '新增审查材料', name);
  newMaterial.value = '';
}

function toggleMaterial(index: number): void {
  const item = detail.item;
  if (!item) return;
  const m = item.materials[index];
  m.ready = !m.ready;
  syncMaterials(item);
  addTrace(traceKey('cm2-review', item.id), m.ready ? '标记材料齐备' : '标记材料缺件', m.name);
}

function removeMaterial(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.materials.splice(index, 1);
  syncMaterials(item);
  addTrace(traceKey('cm2-review', item.id), '移除审查材料', removed.name);
}

function reviewStatusTone(status: CompReview['status']): 'red' | 'green' | 'info' | 'neutral' {
  if (status === '超时') return 'red';
  if (status === '已出意见') return 'green';
  if (status === '审查中') return 'info';
  return 'neutral';
}

const reviewColumns = [
  { title: '编号', key: 'no', width: 120, render: (r: CompReview) => h('span', { class: 'mono' }, r.no) },
  { title: '标题', key: 'title', minWidth: 200 },
  { title: '单位', key: 'unit', width: 130 },
  {
    title: '强制咨询',
    key: 'mandatory',
    width: 100,
    render: (r: CompReview) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.mandatory ? 'warning' : 'default' }, () =>
        r.mandatory ? '强制咨询' : '常规'
      )
  },
  {
    title: '提交时间',
    key: 'submitAt',
    width: 150,
    render: (r: CompReview) => h('span', { class: 'mono' }, r.submitAt)
  },
  {
    title: 'SLA 时限',
    key: 'sla',
    width: 120,
    render: (r: CompReview) => {
      const s = sla(r);
      return h(LightTag, { tone: s.tone, text: s.text });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: CompReview) => h(LightTag, { tone: reviewStatusTone(r.status), text: r.status })
  },
  {
    title: '意见类型',
    key: 'opinion',
    width: 100,
    render: (r: CompReview) => h(LightTag, { tone: opinionTone(r.opinion), text: r.opinion || '—' })
  },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    fixed: 'right' as const,
    render: (r: CompReview) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => reviewDepth.openEdit(r) }, () => '编辑'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => reviewDepth.openTraces(r.id) },
          () => '轨迹'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => reviewDepth.remove(r.id, r.no) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除审查事项「${r.title}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

const scopeColumns = [
  { title: '规则', key: 'name', minWidth: 200 },
  { title: '类型', key: 'type', width: 110 },
  { title: '触发阈值', key: 'threshold', width: 140 },
  { title: '说明', key: 'note', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '启用',
    key: 'enabled',
    width: 80,
    render: (s: ScopeRule) => h(NSwitch, { value: s.enabled, size: 'small', 'onUpdate:value': () => toggleRule(s.id) })
  },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    fixed: 'right' as const,
    render: (s: ScopeRule) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => scopeDepth.openEdit(s) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => scopeDepth.remove(s.id, s.name) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除规则「${s.name}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="合规审查与强制咨询" desc="重大决策、规章制度、重大合同与境外项目合规审查及强制咨询范围管理">
    <PageAiAdvice page-key="cm2/review" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLedger">导出 CSV</NButton>
      <NButton size="small" @click="reviewDepth.exportWordAll">导出 Word 台账</NButton>
      <NButton size="small" type="primary" @click="reviewDepth.openCreate">新增审查事项</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="stats">
        <div class="stat-card">
          <span class="stat-num">{{ stats.pending }}</span>
          <span class="stat-label">待受理</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.reviewing }}</span>
          <span class="stat-label">审查中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.done }}</span>
          <span class="stat-label">已出意见</span>
        </div>
        <div class="stat-card">
          <span class="stat-num danger">{{ stats.overdue }}</span>
          <span class="stat-label">超时</span>
        </div>
      </div>

      <NTabs v-model:value="activeTab" type="line">
        <NTabPane v-for="t in reviewTypes" :key="t" :name="t" :tab="t">
          <PanelCard :title="`${t}审查`">
            <template #extra>
              <span class="panel-count">{{ filtered.length }} 件</span>
              <NButton size="tiny" type="primary" @click="reviewDepth.openCreate">新增</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="reviewColumns"
              :data="filtered"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: CompReview) => r.id"
              :row-class-name="(r: CompReview) => (r.overdue ? 'overdue-row' : '')"
            >
              <template #empty>
                <NEmpty description="暂无该类审查事项，可登记新的审查申请" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="reviewDepth.openCreate">新增审查事项</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <NTabPane name="scope" tab="强制咨询范围">
          <PanelCard title="强制咨询规则">
            <template #extra>
              <span class="panel-count">启用后对应事项签约 / 上会前必经合规审查</span>
              <NButton size="tiny" type="primary" @click="scopeDepth.openCreate">新增规则</NButton>
            </template>
            <NDataTable
              class="dt"
              :columns="scopeColumns"
              :data="scopeRules"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(s: ScopeRule) => s.id"
            >
              <template #empty>
                <NEmpty description="暂无强制咨询规则，可按事项类型与金额阈值配置" size="small">
                  <template #extra>
                    <NButton size="small" type="primary" @click="scopeDepth.openCreate">新增规则</NButton>
                  </template>
                </NEmpty>
              </template>
            </NDataTable>
          </PanelCard>

          <PanelCard title="拦截演示" extra="输入事项类型与金额，演示前置合规校验是否阻断">
            <div class="block-form">
              <NSelect
                v-model:value="block.type"
                size="small"
                :options="reviewTypes.map(t => ({ label: t, value: t }))"
                style="width: 160px"
              />
              <NInputNumber
                v-model:value="block.amount"
                size="small"
                :min="0"
                :step="100"
                placeholder="金额（万元）"
                style="width: 160px"
              />
              <NButton size="small" type="primary" @click="runCheck">校验</NButton>
            </div>
            <div v-if="block.result" class="block-result" :class="{ blocked: block.result.blocked }">
              <LightTag :tone="block.result.blocked ? 'red' : 'green'" :text="block.result.message" />
              <ul v-if="block.result.missing.length" class="missing">
                <li v-for="m in block.result.missing" :key="m">{{ m }}</li>
              </ul>
            </div>
          </PanelCard>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.no} · ${detail.item.title}`" closable>
        <div class="d-meta">
          <NTag size="tiny" :bordered="false">{{ detail.item.type }}</NTag>
          <NTag v-if="detail.item.mandatory" size="tiny" :bordered="false" type="warning">强制咨询</NTag>
          <span>{{ detail.item.unit }}</span>
          <span class="mono">提交 {{ detail.item.submitAt }}</span>
        </div>

        <div class="box-title">材料清单（{{ detail.item.materials.length }}）</div>
        <ul class="material-list">
          <li v-for="(m, idx) in detail.item.materials" :key="`${m.name}-${idx}`" :class="{ missing: !m.ready }">
            <span class="material-name">{{ m.name }}</span>
            <span class="material-ops">
              <NButton size="tiny" text :type="m.ready ? 'warning' : 'success'" @click="toggleMaterial(idx)">
                {{ m.ready ? '标记缺件' : '标记齐备' }}
              </NButton>
              <NButton size="tiny" text type="error" @click="removeMaterial(idx)">移除</NButton>
              <LightTag :tone="m.ready ? 'green' : 'red'" :text="m.ready ? '齐备' : '缺件'" />
            </span>
          </li>
        </ul>
        <NEmpty v-if="!detail.item.materials.length" description="暂无材料，可在下方补充审查材料清单" size="small" />
        <div class="material-add">
          <NInput
            v-model:value="newMaterial"
            size="small"
            placeholder="新增材料名称，如：法律意见书 / 风险评估报告"
            @keyup.enter="addMaterial"
          />
          <NButton size="small" type="primary" @click="addMaterial">添加材料</NButton>
        </div>

        <div class="box-title">承办意见</div>
        <div class="form-grid">
          <div class="f-row">
            <label>意见类型</label>
            <NSelect v-model:value="detail.opinion" size="small" :options="opinionOptions" />
          </div>
          <div class="f-row">
            <label>引用条款</label>
            <NInput v-model:value="detail.clauseRef" size="small" />
          </div>
          <div class="f-row span2">
            <label>风险点</label>
            <NInput v-model:value="detail.riskPoint" size="small" />
          </div>
          <div class="f-row span2">
            <label>
              意见正文
              <i>*</i>
            </label>
            <NInput
              v-model:value="detail.opinionText"
              type="textarea"
              :rows="3"
              size="small"
              placeholder="附条件 / 不通过必须填写理由"
            />
          </div>
        </div>

        <div v-if="detail.item.opinion" class="opinion-box">
          <div class="ob-head">
            <LightTag :tone="opinionTone(detail.item.opinion)" :text="detail.item.opinion" />
            <span class="mono">回执 {{ detail.item.receiptNo || '未登记' }}</span>
          </div>
          <p class="ob-body">{{ detail.item.opinionText }}</p>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="reviewDepth.openEdit(detail.item)">编辑事项</NButton>
            <NButton size="small" @click="reviewDepth.openTraces(detail.item.id)">操作轨迹</NButton>
            <NPopconfirm
              @positive-click="
                reviewDepth.remove(detail.item.id, detail.item.no);
                detail.show = false;
              "
            >
              <template #trigger>
                <NButton size="small" type="error">删除</NButton>
              </template>
              确认删除该审查事项？仅影响演示内存数据。
            </NPopconfirm>
            <NPopconfirm v-if="detail.item.status === '待受理'" @positive-click="acceptReview">
              <template #trigger>
                <NButton size="small">受理</NButton>
              </template>
              确认受理该审查事项？受理后状态变更为「审查中」并开始计算 SLA。
            </NPopconfirm>
            <NButton size="small" @click="openPreview">预览意见书</NButton>
            <NPopconfirm @positive-click="registerReceipt">
              <template #trigger>
                <NButton size="small" :disabled="!detail.item.opinion">回执登记</NButton>
              </template>
              确认登记被审查单位回执？未出具意见的事项不能登记回执。
            </NPopconfirm>
            <NPopconfirm @positive-click="submitOpinion">
              <template #trigger>
                <NButton size="small" type="primary">出具意见书</NButton>
              </template>
              确认提交合规意见？出具后将留痕并同步审查台账。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 意见书预览 -->
    <NModal v-model:show="previewShow" preset="card" :style="{ width: '680px' }" title="合规审查意见书（预览）">
      <div v-if="previewData" class="opinion-preview">
        <h3 class="op-title">合规审查意见书</h3>
        <table class="op-table">
          <tbody>
            <tr>
              <td class="lbl">意见书编号</td>
              <td>{{ previewData.no }}</td>
              <td class="lbl">审查类型</td>
              <td>{{ previewData.type }}</td>
            </tr>
            <tr>
              <td class="lbl">审查事项</td>
              <td colspan="3">{{ previewData.title }}</td>
            </tr>
            <tr>
              <td class="lbl">报送单位</td>
              <td>{{ previewData.unit }}</td>
              <td class="lbl">提交时间</td>
              <td>{{ previewData.submitAt }}</td>
            </tr>
            <tr>
              <td class="lbl">审查结论</td>
              <td colspan="3">
                <LightTag :tone="opinionTone(previewData.opinion)" :text="previewData.opinion || '—'" />
              </td>
            </tr>
            <tr>
              <td class="lbl">引用条款</td>
              <td colspan="3">{{ previewData.clauseRef || '—' }}</td>
            </tr>
            <tr>
              <td class="lbl">风险点</td>
              <td colspan="3">{{ previewData.riskPoint || '—' }}</td>
            </tr>
            <tr>
              <td class="lbl">意见正文</td>
              <td colspan="3" class="pre-wrap">{{ previewData.opinionText || '—' }}</td>
            </tr>
            <tr>
              <td class="lbl">回执编号</td>
              <td colspan="3">{{ previewData.receiptNo || '未登记' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="previewShow = false">关闭</NButton>
          <NButton size="small" type="primary" @click="exportOpinionWord">下载 Word 意见书</NButton>
        </div>
      </template>
    </NModal>

    <DepthEditModal
      v-model:show="reviewDepth.modalShow.value"
      :title="reviewDepth.editing.value ? '编辑审查事项' : '新增审查事项'"
      :fields="reviewFields"
      :row="reviewDepth.editing.value"
      @save="saveReview"
    />
    <DepthEditModal
      v-model:show="scopeDepth.modalShow.value"
      :title="scopeDepth.editing.value ? '编辑咨询规则' : '新增咨询规则'"
      :fields="scopeFields"
      :row="scopeDepth.editing.value"
      @save="saveScope"
    />
    <TraceDrawer
      v-model:show="reviewDepth.traceShow.value"
      :traces="reviewDepth.traceRows.value"
      title="合规审查操作轨迹"
    />
    <TraceDrawer
      v-model:show="scopeDepth.traceShow.value"
      :traces="scopeDepth.traceRows.value"
      title="咨询规则操作轨迹"
    />
  </AuditPage>
</template>

<style scoped>
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.panel-count {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.material-name {
  flex: 1;
  min-width: 0;
}
.material-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}
.material-add {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.overdue-row .n-data-table-td) {
  color: rgb(var(--error-color));
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}
.block-form {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
}
.block-result {
  margin-top: 8px;
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.block-result.blocked {
  border-color: rgb(var(--error-color) / 0.4);
}
.missing {
  margin: 8px 0 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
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
.box-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin: 12px 0 8px;
}
.material-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.material-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-text-2);
}
.material-list li.missing {
  border-color: rgb(var(--error-color) / 0.4);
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
.f-row i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.opinion-box {
  margin-top: 12px;
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.ob-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.ob-body {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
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
.opinion-preview .op-title {
  text-align: center;
  font-size: 16px;
  margin: 0 0 12px;
  color: var(--pv-text);
}
.op-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.op-table td {
  border: 1px solid var(--pv-border-soft);
  padding: 8px 10px;
  color: var(--pv-text-2);
  vertical-align: top;
}
.op-table .lbl {
  width: 96px;
  background: var(--pv-fill);
  color: var(--pv-muted);
  white-space: nowrap;
}
.pre-wrap {
  white-space: pre-wrap;
  line-height: 1.7;
}
</style>

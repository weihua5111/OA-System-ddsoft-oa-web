<script setup lang="ts">
// 20261226：需求追溯 FE-W14-03（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-ERM-03 关键风险指标 KRI。
// 指标口径、数据来源部门、三级阈值（正常/关注/预警）、当期值与趋势、超阈值状态；
// 支持新增指标、录入当期值并触发超限提示，与预警指标、限额监测模块互链。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import { ermApi } from '../api/erm-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ErmKri, KriStatus } from '../demo/ext/erm';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ErmKri' });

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

const STATUS_MAP: Record<KriStatus, string> = {
  NORMAL: '正常',
  WATCH: '关注',
  WARN: '预警'
};

function statusTagType(s: KriStatus): 'success' | 'warning' | 'error' {
  if (s === 'WARN') return 'error';
  if (s === 'WATCH') return 'warning';
  return 'success';
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (r: ErmKri) => h('span', { class: 'mono' }, r.code) },
  {
    title: '指标名称 / 口径',
    key: 'name',
    minWidth: 200,
    render: (r: ErmKri) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.name),
        h('div', { class: 'sub ellipsis', title: r.caliber }, r.caliber)
      ])
  },
  { title: '来源部门', key: 'sourceDept', width: 150 },
  {
    title: '阈值（正常/关注/预警）',
    key: 'threshold',
    minWidth: 210,
    render: (r: ErmKri) =>
      h('span', { class: 'num' }, `${r.thresholdNormal} / ${r.thresholdWatch} / ${r.thresholdWarn} ${r.unit}`)
  },
  {
    title: '趋势',
    key: 'trend',
    width: 130,
    render: (r: ErmKri) =>
      h('svg', { viewBox: '0 0 120 36', class: 'trend' }, [
        h('polyline', { points: trendPoints(r.trend), fill: 'none', class: 'trend-line' })
      ])
  },
  {
    title: '当期值',
    key: 'currentValue',
    width: 100,
    render: (r: ErmKri) => h('span', { class: 'num' }, `${r.currentValue}${r.unit}`)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: ErmKri) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: ErmKri) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openValue(r) }, () => '录入值')
      ])
  }
];

const loading = ref(false);
const err = ref('');
const rows = ref<ErmKri[]>([]);
const total = ref(0);
const depts = ref<string[]>([]);

// 20261227 L2-A：KRI 编辑/删除演示内存态收口（新增指标与录入当期值沿用既有逻辑）
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA,
  removeSelected: removeGapA
} = useGapAForm<ErmKri>(rows, {
  label: '关键风险指标',
  idPrefix: 'ERM-KRI',
  fields: [
    { key: 'name', label: '指标名称', required: true, span: true },
    { key: 'sourceDept', label: '来源部门' },
    { key: 'unit', label: '计量单位' },
    { key: 'ownerName', label: '责任人' },
    { key: 'thresholdNormal', label: '正常线', type: 'number', min: 0 },
    { key: 'thresholdWatch', label: '关注线', type: 'number', min: 0 },
    { key: 'thresholdWarn', label: '预警线', type: 'number', min: 0 },
    { key: 'caliber', label: '指标口径', type: 'textarea', span: true }
  ],
  optionLabel: row => `${row.code} ${row.name}`,
  toForm: row => ({
    name: row.name,
    sourceDept: row.sourceDept,
    unit: row.unit,
    ownerName: row.ownerName,
    thresholdNormal: row.thresholdNormal,
    thresholdWatch: row.thresholdWatch,
    thresholdWarn: row.thresholdWarn,
    caliber: row.caliber
  }),
  toPatch: values => ({
    name: String(values.name ?? ''),
    sourceDept: String(values.sourceDept ?? ''),
    unit: String(values.unit ?? ''),
    ownerName: String(values.ownerName ?? ''),
    thresholdNormal: Number(values.thresholdNormal) || 0,
    thresholdWatch: Number(values.thresholdWatch) || 0,
    thresholdWarn: Number(values.thresholdWarn) || 0,
    caliber: String(values.caliber ?? '')
  })
});
const stats = ref({ normal: 0, watch: 0, warn: 0 });

const query = reactive({
  keyword: '',
  status: null as string | null,
  sourceDept: null as string | null,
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

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await ermApi.kri.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      sourceDept: query.sourceDept || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
    await loadStats();
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadStats(): Promise<void> {
  const page = await ermApi.kri.page({ pageNum: 1, pageSize: 500 });
  const list = page.rows || [];
  stats.value = {
    normal: list.filter(k => k.status === 'NORMAL').length,
    watch: list.filter(k => k.status === 'WATCH').length,
    warn: list.filter(k => k.status === 'WARN').length
  };
}

async function loadDepts(): Promise<void> {
  try {
    depts.value = await ermApi.kri.depts();
  } catch {
    depts.value = [];
  }
}

onMounted(async () => {
  await loadDepts();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.sourceDept = null;
  query.pageNum = 1;
  load();
}

// 迷你折线：值数组 → SVG 折线点串
function trendPoints(trend: number[], width = 120, height = 36): string {
  if (!trend.length) return '';
  const min = Math.min(...trend);
  const max = Math.max(...trend);
  const span = max - min || 1;
  const stepX = trend.length > 1 ? width / (trend.length - 1) : 0;
  return trend
    .map((v, i) => {
      const x = i * stepX;
      const y = height - ((v - min) / span) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** 导出 KRI 台账 CSV（当前筛选全量） */
async function exportLedger(): Promise<void> {
  try {
    const page = await ermApi.kri.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      sourceDept: query.sourceDept || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下暂无指标可导出');
      return;
    }
    const header = [
      '编号',
      '指标名称',
      '口径',
      '来源部门',
      '单位',
      '正常线',
      '关注线',
      '预警线',
      '当期值',
      '状态',
      '责任人',
      '更新时间'
    ];
    const lines = list.map(k =>
      [
        k.code,
        k.name,
        k.caliber,
        k.sourceDept,
        k.unit,
        k.thresholdNormal,
        k.thresholdWatch,
        k.thresholdWarn,
        k.currentValue,
        STATUS_MAP[k.status],
        k.ownerName,
        k.updatedAt
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `关键风险指标台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${list.length} 项 KRI（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

/** 导出单项 KRI 监测卡 Word */
function exportKriWord(k: ErmKri): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>KRI 监测卡 ${escapeHtml(k.code)}</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:5px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>关键风险指标监测卡</h1>
<table>
<tr><th>编号</th><td>${escapeHtml(k.code)}</td><th>状态</th><td>${escapeHtml(STATUS_MAP[k.status])}</td></tr>
<tr><th>指标名称</th><td colspan="3">${escapeHtml(k.name)}</td></tr>
<tr><th>指标口径</th><td colspan="3">${escapeHtml(k.caliber || '—').replace(/\n/g, '<br/>')}</td></tr>
<tr><th>来源部门</th><td>${escapeHtml(k.sourceDept)}</td><th>责任人</th><td>${escapeHtml(k.ownerName || '—')}</td></tr>
<tr><th>阈值（正常/关注/预警）</th><td>${k.thresholdNormal} / ${k.thresholdWatch} / ${k.thresholdWarn} ${escapeHtml(k.unit)}</td><th>当期值</th><td>${k.currentValue} ${escapeHtml(k.unit)}</td></tr>
<tr><th>近期趋势</th><td colspan="3">${(k.trend || []).join(' → ') || '暂无趋势数据'}</td></tr>
<tr><th>更新时间</th><td colspan="3">${escapeHtml(k.updatedAt)}</td></tr>
</table>
<p style="margin-top:24px;">监测人：____________&emsp;审核人：____________&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(
    `KRI监测卡-${k.code}-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('KRI 监测卡 Word 已开始下载');
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ErmKri | null });

async function openDetail(item: ErmKri): Promise<void> {
  try {
    detail.item = await ermApi.kri.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 录入当期值 ----------------

const valueModal = reactive({ show: false, id: '', name: '', value: 0 });

function openValue(item: ErmKri): void {
  valueModal.show = true;
  valueModal.id = item.id;
  valueModal.name = item.name;
  valueModal.value = item.currentValue;
}

async function submitValue(): Promise<void> {
  if (valueModal.value === null || valueModal.value === undefined || Number.isNaN(Number(valueModal.value))) {
    toastError('请输入有效的当期数值');
    return;
  }
  try {
    await ermApi.kri.recordValue(valueModal.id, Number(valueModal.value));
    toastOk('当期值已录入');
    valueModal.show = false;
    await load();
    if (detail.item) detail.item = await ermApi.kri.detail(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增指标 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: {
    name: '',
    caliber: '',
    sourceDept: '',
    thresholdNormal: 0,
    thresholdWatch: 0,
    thresholdWarn: 0,
    unit: '',
    ownerName: ''
  }
});

function openCreate(): void {
  createModal.form = {
    name: '',
    caliber: '',
    sourceDept: '',
    thresholdNormal: 0,
    thresholdWatch: 0,
    thresholdWarn: 0,
    unit: '',
    ownerName: ''
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.name.trim()) {
    toastError('请填写指标名称');
    return;
  }
  if (!createModal.form.sourceDept) {
    toastError('请选择数据来源部门');
    return;
  }
  if (!createModal.form.unit.trim()) {
    toastError('请填写计量单位（如 % / 次 / 亿元）');
    return;
  }
  if (!createModal.form.ownerName.trim()) {
    toastError('请填写指标责任人');
    return;
  }
  if (!createModal.form.caliber.trim()) {
    toastError('请填写指标口径与数据来源说明');
    return;
  }
  const t = createModal.form;
  if (
    [t.thresholdNormal, t.thresholdWatch, t.thresholdWarn].some(
      v => v === null || v === undefined || Number.isNaN(Number(v)) || Number(v) < 0
    )
  ) {
    toastError('三级阈值须为不小于 0 的数字');
    return;
  }
  createModal.saving = true;
  try {
    await ermApi.kri.create(createModal.form);
    toastOk('指标已创建，可录入当期值');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

function jumpTo(path: string): void {
  router.push(path);
}
</script>

<template>
  <AuditPage title="关键风险指标（KRI）" desc="指标口径、三级阈值、当期值趋势与超阈值预警，联动预警指标与限额监测">
    <PageAiAdvice page-key="erm/kri" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.sourceDept"
          size="small"
          placeholder="来源部门"
          clearable
          :options="depts.map(d => ({ label: d, value: d }))"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="指标状态"
          clearable
          :options="Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }))"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="指标名称 / 口径 / 编号"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLedger">KRI 台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ total }}</span>
        <span class="stat-label">指标总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.normal }}</span>
        <span class="stat-label">正常</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.watch }}</span>
        <span class="stat-label">关注</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.warn }}</span>
        <span class="stat-label">预警</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ErmKri) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无关键风险指标" size="small" />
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>指标口径</label>
          <p>{{ detail.item.caliber || '-' }}</p>
        </div>

        <div class="d-grid">
          <div>
            <label>来源部门</label>
            {{ detail.item.sourceDept }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.ownerName || '-' }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>正常线</label>
            {{ detail.item.thresholdNormal }} {{ detail.item.unit }}
          </div>
          <div>
            <label>关注线</label>
            {{ detail.item.thresholdWatch }} {{ detail.item.unit }}
          </div>
          <div>
            <label>预警线</label>
            {{ detail.item.thresholdWarn }} {{ detail.item.unit }}
          </div>
        </div>

        <div class="block">
          <label>近期趋势</label>
          <svg v-if="detail.item.trend && detail.item.trend.length" viewBox="0 0 240 60" class="trend-lg">
            <polyline :points="trendPoints(detail.item.trend, 240, 60)" fill="none" class="trend-line" />
          </svg>
          <NEmpty v-else description="暂无趋势数据" size="small" />
        </div>

        <div class="rel-links">
          <NButton text type="primary" size="small" @click="jumpTo('/audit/warn/indicator')">查看预警指标字典</NButton>
          <NButton text type="primary" size="small" @click="jumpTo('/audit/erm/limit-monitor')">查看限额监测</NButton>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="exportKriWord(detail.item)">导出监测卡（Word）</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 录入当期值 -->
    <NDrawer v-model:show="valueModal.show" :width="480" placement="right">
      <NDrawerContent title="录入当期值" closable>
        <div class="d-block">
          <label>指标</label>
          <p>{{ valueModal.name }}</p>
        </div>
        <div class="f-row">
          <label>当期值</label>
          <NInputNumber v-model:value="valueModal.value" :step="1" size="small" class="full-input" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="valueModal.show = false">取消</NButton>
            <NPopconfirm @positive-click="submitValue">
              <template #trigger>
                <NButton size="small" type="primary">保存并判定状态</NButton>
              </template>
              确认录入当期值？系统将按三级阈值自动判定正常 / 关注 / 预警状态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增指标 -->
    <NDrawer v-model:show="createModal.show" :width="600" placement="right">
      <NDrawerContent title="新增关键风险指标" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>指标名称</label>
            <NInput v-model:value="createModal.form.name" size="small" />
          </div>
          <div class="f-row">
            <label>来源部门</label>
            <NSelect
              v-model:value="createModal.form.sourceDept"
              size="small"
              :options="depts.map(d => ({ label: d, value: d }))"
            />
          </div>
          <div class="f-row">
            <label>单位</label>
            <NInput v-model:value="createModal.form.unit" size="small" placeholder="如：% / 次" />
          </div>
          <div class="f-row">
            <label>正常线</label>
            <NInputNumber
              v-model:value="createModal.form.thresholdNormal"
              :min="0"
              :step="1"
              size="small"
              class="full-input"
            />
          </div>
          <div class="f-row">
            <label>关注线</label>
            <NInputNumber
              v-model:value="createModal.form.thresholdWatch"
              :min="0"
              :step="1"
              size="small"
              class="full-input"
            />
          </div>
          <div class="f-row">
            <label>预警线</label>
            <NInputNumber
              v-model:value="createModal.form.thresholdWarn"
              :min="0"
              :step="1"
              size="small"
              class="full-input"
            />
          </div>
          <div class="f-row">
            <label>责任人</label>
            <NInput v-model:value="createModal.form.ownerName" size="small" />
          </div>
          <div class="f-row span2">
            <label>指标口径</label>
            <NInput v-model:value="createModal.form.caliber" type="textarea" size="small" :rows="3" />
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

    <!-- 20261227 L2-A：KRI 编辑/删除（演示内存态，刷新复位） -->
    <GapAToolbar
      label="关键风险指标"
      :options="gapAOptions"
      v-model:selected-id="gapASelectedId"
      :show-create="false"
      edit-text="编辑指标"
      delete-text="删除指标"
      confirm-text="确认删除选中的关键风险指标？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据与预警联动配置。"
      @edit="openGapAEdit"
      @delete="removeGapA"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑关键风险指标"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存修改"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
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
.dt :deep(.ellipsis) {
  max-width: 240px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.trend) {
  width: 120px;
  height: 36px;
}
.dt :deep(.trend-line) {
  stroke: rgb(var(--primary-color));
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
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
.trend {
  width: 120px;
  height: 36px;
}
.trend-lg {
  width: 240px;
  height: 60px;
}
.trend-line {
  stroke: rgb(var(--primary-color));
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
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
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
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
.rel-links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
}
.full-input {
  width: 100%;
}
</style>

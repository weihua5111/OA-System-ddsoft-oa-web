<script setup lang="ts">
// 20261225-chenweihua：FE-ERM-04 风险事件管理。
// 事件编号、发生时间、发生单位、风险类别、损失金额、事件描述、状态与定级；
// 支持登记、定级、关闭、详情抽屉与筛选分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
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
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBRowOps from '../components/gap/gapB-RowOps.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import { ermApi } from '../api/erm-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ErmEvent, EventGrade, EventStatus } from '../demo/ext/erm';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ErmEvent' });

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

const STATUS_MAP: Record<EventStatus, string> = {
  REGISTER: '已登记',
  INVESTIGATING: '调查中',
  GRADED: '已定级',
  CLOSED: '已关闭'
};

const GRADE_MAP: Record<EventGrade, string> = {
  GENERAL: '一般',
  MAJOR: '较大',
  CRITICAL: '重大',
  EXTREME: '特别重大'
};

function statusTagType(s: EventStatus): 'default' | 'info' | 'warning' | 'success' {
  if (s === 'INVESTIGATING') return 'info';
  if (s === 'GRADED') return 'warning';
  if (s === 'CLOSED') return 'success';
  return 'default';
}

function gradeTagType(g: EventGrade | null): 'info' | 'warning' | 'error' | 'default' {
  if (g === 'EXTREME' || g === 'CRITICAL') return 'error';
  if (g === 'MAJOR') return 'warning';
  if (g === 'GENERAL') return 'info';
  return 'default';
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (r: ErmEvent) => h('span', { class: 'mono' }, r.code) },
  {
    title: '发生时间',
    key: 'occurTime',
    width: 130,
    render: (r: ErmEvent) => h('span', { class: 'num' }, r.occurTime)
  },
  {
    title: '单位 / 类别',
    key: 'unitName',
    minWidth: 160,
    render: (r: ErmEvent) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.unitName), h('div', { class: 'sub' }, r.category)])
  },
  {
    title: '损失（万元）',
    key: 'lossAmount',
    width: 110,
    render: (r: ErmEvent) => h('span', { class: 'num' }, String(r.lossAmount))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ErmEvent) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '定级',
    key: 'grade',
    width: 100,
    render: (r: ErmEvent) =>
      r.grade
        ? h(
            NTag,
            { size: 'small', bordered: false, type: gradeTagType(r.grade) },
            () => GRADE_MAP[r.grade as EventGrade]
          )
        : h('span', { class: 'sub' }, '未定级')
  },
  {
    title: '操作',
    key: 'ops',
    width: 276,
    render: (r: ErmEvent) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status !== 'CLOSED') {
        btns.push(h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openGrade(r) }, () => '定级'));
        btns.push(h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openClose(r) }, () => '关闭'));
      }
      btns.push(
        h(GapBRowOps, {
          row: r,
          editText: '编辑',
          deleteText: '删除',
          confirmTitle: `确认删除风险事件「${r.code || r.id}」？删除仅作用于当前页面内存态，刷新后复位。`,
          onEdit: (x: ErmEvent) => gapBHost.value?.openEdit(x),
          onDelete: (x: ErmEvent) => gapBHost.value?.remove(x)
        })
      );
      return h('div', { class: 'ops gapb-ops-cell' }, btns);
    }
  }
];

const loading = ref(false);
const err = ref('');
const rows = ref<ErmEvent[]>([]);
const total = ref(0);
const categories = ref<string[]>([]);
const stats = ref({ investigating: 0, graded: 0, closed: 0, loss: 0 });

const query = reactive({
  keyword: '',
  status: null as string | null,
  grade: null as string | null,
  category: null as string | null,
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
    const page = await ermApi.event.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      grade: query.grade || undefined,
      category: query.category || undefined,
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
  const page = await ermApi.event.page({ pageNum: 1, pageSize: 500 });
  const list = page.rows || [];
  stats.value = {
    investigating: list.filter(e => e.status === 'INVESTIGATING' || e.status === 'REGISTER').length,
    graded: list.filter(e => e.status === 'GRADED').length,
    closed: list.filter(e => e.status === 'CLOSED').length,
    loss: Math.round(list.reduce((acc, e) => acc + e.lossAmount, 0) * 10) / 10
  };
}

async function loadCategories(): Promise<void> {
  try {
    categories.value = await ermApi.event.categories();
  } catch {
    categories.value = [];
  }
}

onMounted(async () => {
  await loadCategories();
  await load();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.grade = null;
  query.category = null;
  query.pageNum = 1;
  load();
}

/** 导出事件台账 CSV（当前筛选全量） */
async function exportLedger(): Promise<void> {
  try {
    const page = await ermApi.event.page({
      keyword: query.keyword.trim() || undefined,
      status: query.status || undefined,
      grade: query.grade || undefined,
      category: query.category || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下暂无事件可导出');
      return;
    }
    const header = [
      '编号',
      '发生时间',
      '发生单位',
      '风险类别',
      '损失(万元)',
      '状态',
      '定级',
      '责任人',
      '事件描述',
      '处置意见',
      '登记时间'
    ];
    const lines = list.map(e =>
      [
        e.code,
        e.occurTime,
        e.unitName,
        e.category,
        e.lossAmount,
        STATUS_MAP[e.status],
        e.grade ? GRADE_MAP[e.grade] : '',
        e.ownerName,
        e.desc,
        e.opinion || '',
        e.createdAt
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `风险事件台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${list.length} 条事件（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

/** 导出单起事件报告单 Word */
function exportEventWord(e: ErmEvent): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>风险事件报告单 ${escapeHtml(e.code)}</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:5px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>风险事件报告单</h1>
<table>
<tr><th>事件编号</th><td>${escapeHtml(e.code)}</td><th>状态</th><td>${escapeHtml(STATUS_MAP[e.status])}</td></tr>
<tr><th>发生时间</th><td>${escapeHtml(e.occurTime)}</td><th>定级</th><td>${e.grade ? escapeHtml(GRADE_MAP[e.grade]) : '未定级'}</td></tr>
<tr><th>发生单位</th><td>${escapeHtml(e.unitName)}</td><th>风险类别</th><td>${escapeHtml(e.category)}</td></tr>
<tr><th>损失金额</th><td>${e.lossAmount} 万元</td><th>责任人</th><td>${escapeHtml(e.ownerName || '—')}</td></tr>
<tr><th>事件描述</th><td colspan="3">${escapeHtml(e.desc).replace(/\n/g, '<br/>')}</td></tr>
<tr><th>定级 / 处置意见</th><td colspan="3">${escapeHtml(e.opinion || '暂无').replace(/\n/g, '<br/>')}</td></tr>
<tr><th>登记时间</th><td colspan="3">${escapeHtml(e.createdAt)}</td></tr>
</table>
<p style="margin-top:24px;">报告人：____________&emsp;审核人：____________&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(
    `风险事件报告单-${e.code}-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('事件报告单 Word 已开始下载');
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ErmEvent | null });

async function openDetail(item: ErmEvent): Promise<void> {
  try {
    detail.item = await ermApi.event.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 定级 ----------------

const gradeModal = reactive({
  show: false,
  id: '',
  item: null as ErmEvent | null,
  grade: 'GENERAL' as EventGrade,
  opinion: ''
});

function openGrade(item: ErmEvent): void {
  gradeModal.show = true;
  gradeModal.id = item.id;
  gradeModal.item = item;
  gradeModal.grade = item.grade || 'GENERAL';
  gradeModal.opinion = item.opinion || '';
}

async function submitGrade(): Promise<void> {
  if (!gradeModal.opinion.trim()) {
    toastError('请填写定级依据（损失规模、影响范围与定级理由）');
    return;
  }
  try {
    await ermApi.event.grade(gradeModal.id, gradeModal.grade, gradeModal.opinion.trim());
    toastOk('事件已定级');
    gradeModal.show = false;
    await load();
    if (detail.item) detail.item = await ermApi.event.detail(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 关闭 ----------------

const closeModal = reactive({ show: false, id: '', opinion: '' });

function openClose(item: ErmEvent): void {
  closeModal.show = true;
  closeModal.id = item.id;
  closeModal.opinion = '';
}

async function submitClose(): Promise<void> {
  if (!closeModal.opinion.trim()) {
    toastError('请填写关闭意见（处置闭环情况与遗留事项）');
    return;
  }
  try {
    await ermApi.event.close(closeModal.id, closeModal.opinion.trim());
    toastOk('事件已关闭');
    closeModal.show = false;
    await load();
    if (detail.item) detail.item = await ermApi.event.detail(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 登记 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { occurTime: '', unitName: '', category: '', lossAmount: 0, desc: '', ownerName: '' }
});

// B 批：风险事件内存态编辑字段（删除/新增由 GapBCrudHost 承载，刷新复位）
const gapBFields: GapBField[] = [
  { key: 'code', label: '事件编号', placeholder: '留空则沿用原编号' },
  { key: 'occurTime', label: '发生时间', required: true, placeholder: 'YYYY-MM-DD HH:mm' },
  { key: 'unitName', label: '发生单位', required: true },
  { key: 'category', label: '风险类别', type: 'select', options: categories.value.map(c => ({ label: c, value: c })) },
  { key: 'lossAmount', label: '损失金额(元)', type: 'number', min: 0 },
  { key: 'ownerName', label: '责任人', required: true },
  { key: 'desc', label: '事件描述', type: 'textarea', span: 2, required: true }
];

function openCreate(): void {
  createModal.form = { occurTime: '', unitName: '', category: '', lossAmount: 0, desc: '', ownerName: '' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.occurTime) {
    toastError('请选择发生时间');
    return;
  }
  if (!createModal.form.unitName.trim()) {
    toastError('请填写发生单位');
    return;
  }
  if (!createModal.form.category) {
    toastError('请选择风险类别');
    return;
  }
  if (
    createModal.form.lossAmount === null ||
    createModal.form.lossAmount === undefined ||
    Number(createModal.form.lossAmount) < 0
  ) {
    toastError('请填写正确的损失金额（无损失可填 0）');
    return;
  }
  if (!createModal.form.ownerName.trim()) {
    toastError('请填写责任人');
    return;
  }
  if (!createModal.form.desc.trim()) {
    toastError('请填写事件描述');
    return;
  }
  createModal.saving = true;
  try {
    await ermApi.event.create(createModal.form);
    toastOk('事件已登记');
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
  <AuditPage title="风险事件管理" desc="风险事件登记、调查定级、损失计量与关闭闭环跟踪">
    <PageAiAdvice page-key="erm/event" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="风险类别"
          clearable
          :options="categories.map(c => ({ label: c, value: c }))"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="事件状态"
          clearable
          :options="Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }))"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.grade"
          size="small"
          placeholder="事件定级"
          clearable
          :options="Object.entries(GRADE_MAP).map(([value, label]) => ({ label, value }))"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 单位 / 描述"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLedger">事件台账（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记事件</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ total }}</span>
        <span class="stat-label">事件总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.investigating }}</span>
        <span class="stat-label">调查 / 登记中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.graded }}</span>
        <span class="stat-label">已定级</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.closed }}</span>
        <span class="stat-label">已关闭</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.loss }}</span>
        <span class="stat-label">损失合计（万元）</span>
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
          :row-key="(r: ErmEvent) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无风险事件记录" size="small" />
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
          <div class="d-name">{{ detail.item.unitName }} · {{ detail.item.category }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <NTag v-if="detail.item.grade" size="small" :bordered="false" :type="gradeTagType(detail.item.grade)">
              {{ GRADE_MAP[detail.item.grade] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>发生时间</label>
            {{ detail.item.occurTime }}
          </div>
          <div>
            <label>损失金额</label>
            {{ detail.item.lossAmount }} 万元
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.ownerName || '-' }}
          </div>
        </div>

        <div class="d-block">
          <label>事件描述</label>
          <p>{{ detail.item.desc }}</p>
        </div>
        <div class="d-block">
          <label>定级 / 处置意见</label>
          <p>{{ detail.item.opinion || '暂无' }}</p>
        </div>
        <div class="d-block">
          <label>登记时间</label>
          <p>{{ detail.item.createdAt }}</p>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="exportEventWord(detail.item)">导出事件报告单（Word）</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 定级 -->
    <NDrawer v-model:show="gradeModal.show" :width="480" placement="right">
      <NDrawerContent title="事件定级" closable>
        <div class="d-block">
          <label>事件</label>
          <p>{{ gradeModal.item?.code }} · {{ gradeModal.item?.desc }}</p>
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect
            v-model:value="gradeModal.grade"
            size="small"
            :options="Object.entries(GRADE_MAP).map(([value, label]) => ({ label, value: value as EventGrade }))"
          />
        </div>
        <div class="f-row span2">
          <label>定级依据</label>
          <NInput
            v-model:value="gradeModal.opinion"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="说明损失规模、影响范围与定级依据"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="gradeModal.show = false">取消</NButton>
            <NPopconfirm @positive-click="submitGrade">
              <template #trigger>
                <NButton size="small" type="primary">确认定级</NButton>
              </template>
              确认提交事件定级结果？定级后将同步更新风险事件台账。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 关闭 -->
    <NDrawer v-model:show="closeModal.show" :width="480" placement="right">
      <NDrawerContent title="关闭风险事件" closable>
        <div class="f-row span2">
          <label>关闭意见</label>
          <NInput
            v-model:value="closeModal.opinion"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="说明处置闭环情况与遗留事项"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="closeModal.show = false">取消</NButton>
            <NPopconfirm @positive-click="submitClose">
              <template #trigger>
                <NButton size="small" type="primary">确认关闭</NButton>
              </template>
              确认关闭该风险事件？关闭后事件转入只读台账，遗留事项需在处置意见中说明。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记事件 -->
    <NDrawer v-model:show="createModal.show" :width="600" placement="right">
      <NDrawerContent title="登记风险事件" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>发生时间</label>
            <NDatePicker
              v-model:formatted-value="createModal.form.occurTime"
              type="datetime"
              value-format="yyyy-MM-dd HH:mm"
              size="small"
              clearable
              style="width: 100%"
              placeholder="选择发生时间"
            />
          </div>
          <div class="f-row">
            <label>发生单位</label>
            <NInput v-model:value="createModal.form.unitName" size="small" />
          </div>
          <div class="f-row">
            <label>风险类别</label>
            <NSelect
              v-model:value="createModal.form.category"
              size="small"
              :options="categories.map(c => ({ label: c, value: c }))"
            />
          </div>
          <div class="f-row">
            <label>损失金额（万元）</label>
            <NInputNumber
              v-model:value="createModal.form.lossAmount"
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
            <label>事件描述</label>
            <NInput v-model:value="createModal.form.desc" type="textarea" size="small" :rows="4" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="createModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">登记</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <!-- B 批：编辑 / 删除风险事件（内存态） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      v-model:total="total"
      :fields="gapBFields"
      id-prefix="EVT"
      title="风险事件"
      edit-title="编辑风险事件（演示）"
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
.full-input {
  width: 100%;
}
.gapb-ops-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-H02 底稿库（项目底稿索引）。
// 底稿编号 / 名称 / 所属项目 / 业务循环与程序 / 索引号 / 编制人与日期 / 复核人与状态 / 结论 / 状态；
// 筛选（项目 / 复核状态 / 结论 / 关键词）+ 分页 + 详情抽屉；新建底稿、送审、打开编辑器、按项目查看。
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
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  CYCLE_OPTIONS,
  REVIEW_STATUS_MAP,
  REVIEW_STATUS_OPTIONS,
  WP_CONCLUSION_MAP,
  WP_CONCLUSION_OPTIONS,
  WP_STATUS_MAP
} from '../demo/ext/workpaper-ext';
import type { ReviewStatus, Workpaper, WpConclusion } from '../demo/ext/workpaper-ext';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import { downloadMarkdown } from '../demo/ext/depth-C04';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWorkpaperLibrary' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<Workpaper[]>([]);
const total = ref(0);

const query = reactive({
  projectId: null as string | null,
  reviewStatus: null as string | null,
  conclusion: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const allRows = ref<Workpaper[]>([]);

const projectOptions = computed(() => {
  const map = new Map<string, string>();
  allRows.value.forEach(w => map.set(w.projectId, w.projectName));
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

const stats = reactive({ total: 0, inProgress: 0, completed: 0, archived: 0 });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await workpaperApi.workpaper.page({ ...query, projectId: query.projectId ?? undefined });
    rows.value = page.rows;
    total.value = page.total;
    const all = await workpaperApi.workpaper.page({ pageNum: 1, pageSize: 500 });
    allRows.value = all.rows;
    stats.total = all.total;
    stats.inProgress = all.rows.filter(w => w.status === 'IN_PROGRESS').length;
    stats.completed = all.rows.filter(w => w.status === 'COMPLETED').length;
    stats.archived = all.rows.filter(w => w.status === 'ARCHIVED').length;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.projectId = null;
  query.reviewStatus = null;
  query.conclusion = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 导出当前筛选结果 CSV ----------------

const exporting = ref(false);

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function exportCsv(): Promise<void> {
  exporting.value = true;
  try {
    const page = await workpaperApi.workpaper.page({
      ...query,
      projectId: query.projectId ?? undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的底稿');
      return;
    }
    const header = [
      '底稿编号',
      '名称',
      '所属项目',
      '业务循环',
      '审计程序',
      '索引号',
      '编制人',
      '编制日期',
      '复核状态',
      '结论',
      '底稿状态'
    ];
    const lines = [
      header.join(','),
      ...list.map(w =>
        [
          w.code,
          w.name,
          w.projectName,
          w.cycle,
          w.procedure,
          w.indexNo,
          w.preparer,
          w.prepareDate,
          REVIEW_STATUS_MAP[w.reviewStatus],
          WP_CONCLUSION_MAP[w.conclusion],
          WP_STATUS_MAP[w.status]
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `审计底稿清单-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 份底稿（CSV）`);
  } catch (e) {
    toastError(e);
  } finally {
    exporting.value = false;
  }
}

// ---------------- 新建底稿 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', projectId: 'PRJ-2026-01', cycle: CYCLE_OPTIONS[0], procedure: '', indexNo: '' }
});

function openCreate(): void {
  modal.form = {
    name: '',
    projectId: projectOptions.value[0]?.value || '',
    cycle: CYCLE_OPTIONS[0],
    procedure: '',
    indexNo: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写底稿名称');
    return;
  }
  if (!modal.form.projectId) {
    toastError('请选择所属项目');
    return;
  }
  if (!modal.form.procedure.trim()) {
    toastError('请填写审计程序');
    return;
  }
  if (!modal.form.indexNo.trim()) {
    toastError('请填写索引号');
    return;
  }
  modal.saving = true;
  try {
    const id = await workpaperApi.workpaper.create(modal.form);
    toastOk('底稿已创建');
    modal.show = false;
    await load();
    router.push(`/audit/workpaper/editor/${id}`);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 送审 / 详情 ----------------

const detail = reactive({ show: false, item: null as Workpaper | null });

async function openDetail(w: Workpaper): Promise<void> {
  try {
    detail.item = await workpaperApi.workpaper.get(w.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitReview(w: Workpaper): Promise<void> {
  try {
    await workpaperApi.workpaper.submitReview(w.id);
    toastOk('已提交复核');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function goEditor(w: Workpaper): void {
  router.push(`/audit/workpaper/editor/${w.id}`);
}

function goProject(w: Workpaper): void {
  router.push(`/audit/workpaper/${w.projectId}/index`);
}

function exportDetail(w: Workpaper): void {
  const md = [
    `# 审计工作底稿 · ${w.name}`,
    '',
    `- 底稿编号：${w.code || w.id}`,
    `- 索引编号：${w.indexNo || '-'}`,
    `- 所属项目：${w.projectName || w.projectId}`,
    `- 编制人：${w.preparer || '-'}`,
    `- 复核状态：${REVIEW_STATUS_MAP[w.reviewStatus] || w.reviewStatus}`,
    `- 审计结论：${WP_CONCLUSION_MAP[w.conclusion] || w.conclusion || '-'}`,
    `- 审计程序：${w.procedure || '-'}`,
    '',
    '## 审计目标',
    w.objective || '-',
    '',
    '## 程序执行记录',
    w.procedureRecord || '-',
    '',
    '## 审计发现',
    w.findings || '-',
    '',
    '## 审计结论说明',
    w.conclusionText || '-',
    '',
    '## 复核轨迹',
    ...(w.timeline?.length
      ? w.timeline.map(t => `- ${t.time || ''} ${t.actor || ''} ${t.action || ''} ${t.opinion || ''}`)
      : ['- 暂无'])
  ].join('\n');
  downloadMarkdown(`审计底稿_${w.code || w.id}.md`, md);
  toastOk('底稿已导出（Markdown）');
}

function reviewTagType(s: ReviewStatus): 'default' | 'info' | 'success' | 'warning' {
  if (s === 'REVIEWED') return 'success';
  if (s === 'REVIEWING') return 'info';
  if (s === 'RETURNED') return 'warning';
  return 'default';
}

function conclusionTagType(c: WpConclusion): 'success' | 'info' | 'error' | 'default' {
  if (c === 'SATISFIED') return 'success';
  if (c === 'BASIC') return 'info';
  if (c === 'UNSATISFIED') return 'error';
  return 'default';
}

const columns = [
  { title: '底稿编号', key: 'code', width: 100, render: (r: Workpaper) => h('span', { class: 'mono' }, r.code) },
  {
    title: '底稿名称',
    key: 'name',
    minWidth: 180,
    render: (r: Workpaper) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  { title: '所属项目', key: 'projectName', minWidth: 140, ellipsis: { tooltip: true } },
  {
    title: '循环 / 程序',
    key: 'cycle',
    width: 130,
    render: (r: Workpaper) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.cycle), h('div', { class: 'sub' }, r.procedure)])
  },
  { title: '索引号', key: 'indexNo', width: 80, render: (r: Workpaper) => h('span', { class: 'mono' }, r.indexNo) },
  {
    title: '编制人 / 日期',
    key: 'preparer',
    width: 120,
    render: (r: Workpaper) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.preparer), h('div', { class: 'sub' }, r.prepareDate)])
  },
  {
    title: '复核状态',
    key: 'reviewStatus',
    width: 110,
    render: (r: Workpaper) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: reviewTagType(r.reviewStatus) },
        () => REVIEW_STATUS_MAP[r.reviewStatus]
      )
  },
  {
    title: '结论',
    key: 'conclusion',
    width: 90,
    render: (r: Workpaper) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: conclusionTagType(r.conclusion) },
        () => WP_CONCLUSION_MAP[r.conclusion]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 260,
    render: (r: Workpaper) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goEditor(r) }, () => '打开编辑器'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goProject(r) }, () => '按项目查看')
      ];
      if (r.reviewStatus === 'PENDING' || r.reviewStatus === 'RETURNED') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => submitReview(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '送审'),
              default: () => `确认将底稿「${r.name}」提交复核？`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
// 20261227 L2-A：底稿删除入口（演示内存态；新增/复核流程沿用既有逻辑）
const {
  selectedId: gapASelectedId,
  rowOptions: gapAOptions,
  removeSelected: removeGapA
} = useGapAForm<Workpaper>(rows, {
  label: '审计底稿',
  idPrefix: 'WP-LIB',
  fields: [],
  optionLabel: row => `${row.code} ${row.name}`
});
</script>

<template>
  <AuditPage title="底稿检索库" desc="各项目审计底稿索引：编制进度、复核状态、审计结论与归档情况">
    <PageAiAdvice page-key="workpaper/library" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.projectId"
          size="small"
          placeholder="所属项目"
          clearable
          :options="projectOptions"
          style="width: 260px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.reviewStatus"
          size="small"
          placeholder="复核状态"
          clearable
          :options="REVIEW_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.conclusion"
          size="small"
          placeholder="结论"
          clearable
          :options="WP_CONCLUSION_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 索引号 / 编制人"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :loading="exporting" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建底稿</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">底稿总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.inProgress }}</span>
        <span class="stat-label">编制中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.completed }}</span>
        <span class="stat-label">已完成</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.archived }}</span>
        <span class="stat-label">已归档</span>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <PanelCard title="底稿清单" :extra="`共 ${total} 份底稿`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: Workpaper) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无审计底稿" size="small" />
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
    </PanelCard>

    <!-- 新建底稿 -->
    <NDrawer v-model:show="modal.show" :width="620" placement="right">
      <NDrawerContent title="新建底稿" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              底稿名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" placeholder="如：货币资金实质性程序底稿" />
          </div>
          <div class="f-row">
            <label>
              所属项目
              <i>*</i>
            </label>
            <NSelect
              v-model:value="modal.form.projectId"
              size="small"
              :options="projectOptions"
              placeholder="请选择项目"
            />
          </div>
          <div class="f-row">
            <label>业务循环</label>
            <NSelect
              v-model:value="modal.form.cycle"
              size="small"
              :options="CYCLE_OPTIONS.map(v => ({ label: v, value: v }))"
            />
          </div>
          <div class="f-row">
            <label>
              审计程序
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.procedure" size="small" placeholder="如：货币资金实质性程序" />
          </div>
          <div class="f-row">
            <label>
              索引号
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.indexNo" size="small" placeholder="如：C1-01" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存并打开</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 底稿详情 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="reviewTagType(detail.item.reviewStatus)">
              {{ REVIEW_STATUS_MAP[detail.item.reviewStatus] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="conclusionTagType(detail.item.conclusion)">
              {{ WP_CONCLUSION_MAP[detail.item.conclusion] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>所属项目</label>
            {{ detail.item.projectName }}
          </div>
          <div>
            <label>业务循环</label>
            {{ detail.item.cycle }}
          </div>
          <div>
            <label>索引号</label>
            {{ detail.item.indexNo }}
          </div>
          <div>
            <label>编制人</label>
            {{ detail.item.preparer }}
          </div>
          <div>
            <label>复核人</label>
            {{ detail.item.reviewer }}
          </div>
          <div>
            <label>底稿状态</label>
            {{ WP_STATUS_MAP[detail.item.status] }}
          </div>
        </div>
        <div class="d-block">
          <label>审计程序</label>
          <p>{{ detail.item.procedure }}</p>
        </div>
        <div class="d-block">
          <label>审计发现</label>
          <p>{{ detail.item.findings || '-' }}</p>
        </div>
        <div class="d-block">
          <label>审计结论</label>
          <p>{{ detail.item.conclusionText || '-' }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail(detail.item)">导出本底稿</NButton>
            <NButton size="small" type="primary" @click="goEditor(detail.item)">进入编辑器</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <!-- 20261227 L2-A：底稿删除（演示内存态，刷新复位） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="审计底稿"
      :options="gapAOptions"
      :show-create="false"
      :show-edit="false"
      delete-text="删除底稿"
      confirm-text="确认删除选中的审计底稿？删除后仅在当前页面内存移除，刷新页面后复位，不影响既有演示数据与复核轨迹。"
      @delete="removeGapA"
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub),
.sub {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
  white-space: pre-wrap;
}
</style>

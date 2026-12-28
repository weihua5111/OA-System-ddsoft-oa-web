<script setup lang="ts">
// 20261226：需求追溯 FE-W26-04（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-W26-13 内控手册版本管理。
// 版本列表（草稿 / 审批中 / 已发布 / 已归档）；创建下一版、提交审批、审批发布、双栏版本 diff（字段级新增/修改/删除）；
// 版本条目数统计 KPI；版本号 / 状态筛选 + 分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C03';
import PanelCard from '../components/PanelCard.vue';
import { stdExtraApi } from '../api/std-extra-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { DIFF_TYPE_MAP, VERSION_STATUS_MAP, VERSION_STATUS_OPTIONS } from '../demo/ext/std-extra';
import type { DiffItem, StdVersion, VersionStatus } from '../demo/ext/std-extra';
import { c03Csv } from '../demo/ext/depth-C03';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'StdHandbookVersion' });

const loading = ref(false);
const err = ref('');
const rows = ref<StdVersion[]>([]);
const total = ref(0);
const stats = reactive({ versionCount: 0, publishedCount: 0, reviewingCount: 0, totalItems: 0 });

const query = reactive({
  status: null as VersionStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageSize * query.pageNum);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function statusTagType(status: VersionStatus): 'warning' | 'info' | 'success' | 'default' {
  if (status === 'DRAFT') return 'warning';
  if (status === 'REVIEWING') return 'info';
  if (status === 'PUBLISHED') return 'success';
  return 'default';
}

function diffTagType(type: DiffItem['changeType']): 'success' | 'info' | 'error' {
  if (type === 'ADD') return 'success';
  if (type === 'DELETE') return 'error';
  return 'info';
}

async function loadStats(): Promise<void> {
  const s = await stdExtraApi.version.stats();
  stats.versionCount = s.versionCount;
  stats.publishedCount = s.publishedCount;
  stats.reviewingCount = s.reviewingCount;
  stats.totalItems = s.totalItems;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await stdExtraApi.version.page({
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadAll(): Promise<void> {
  await Promise.all([loadStats(), load()]);
}

/** 按当前筛选导出手册版本全量 CSV */
async function exportVersions(): Promise<void> {
  try {
    const page = await stdExtraApi.version.page({
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 1000
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的版本');
      return;
    }
    c03Csv(
      '内控手册版本台账',
      ['版本编号', '版本名称', '状态', '发布日期', '编制人', '审批人', '条目数', '变更摘要'],
      list.map(v => [
        v.code,
        v.name,
        VERSION_STATUS_MAP[v.status] || v.status,
        v.publishDate,
        v.authorName,
        v.approverName,
        v.itemCount,
        v.changeSummary
      ])
    );
    toastOk(`已导出 ${list.length} 个手册版本（当前筛选全量）`);
  } catch (e) {
    toastError(e);
  }
}

onMounted(loadAll);

function search(): void {
  query.pageNum = 1;
  load();
}

async function submitVersion(row: StdVersion): Promise<void> {
  try {
    await stdExtraApi.version.submit(row.id);
    toastOk('已提交审批');
    await loadAll();
  } catch (e) {
    toastError(e);
  }
}

async function approveVersion(row: StdVersion): Promise<void> {
  try {
    await stdExtraApi.version.approve(row.id);
    toastOk('版本已审批发布');
    await loadAll();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 创建版本 ----------------

const createModal = reactive({ show: false, saving: false, code: '', name: '', changeSummary: '' });

function openCreate(): void {
  createModal.code = '';
  createModal.name = '';
  createModal.changeSummary = '';
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.code.trim()) {
    toastError('请填写版本号');
    return;
  }
  if (!createModal.name.trim()) {
    toastError('请填写版本名称');
    return;
  }
  createModal.saving = true;
  try {
    await stdExtraApi.version.create({
      code: createModal.code.trim(),
      name: createModal.name.trim(),
      changeSummary: createModal.changeSummary.trim()
    });
    toastOk('草稿版本已创建');
    createModal.show = false;
    await loadAll();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 版本 diff ----------------

const diffModal = reactive({
  show: false,
  oldId: '',
  newId: '',
  items: [] as DiffItem[]
});

const versionOptions = computed(() => rows.value.map(v => ({ label: `${v.code} ${v.name}`, value: v.id })));

function openDiff(row: StdVersion): void {
  diffModal.newId = row.id;
  const old = rows.value.find(v => v.id !== row.id);
  diffModal.oldId = old ? old.id : row.id;
  loadDiff();
}

async function loadDiff(): Promise<void> {
  if (!diffModal.oldId || !diffModal.newId) return;
  try {
    diffModal.items = await stdExtraApi.version.diff(diffModal.oldId, diffModal.newId);
    diffModal.show = true;
  } catch (e) {
    toastError(e);
  }
}

function versionName(id: string): string {
  const v = rows.value.find(x => x.id === id);
  return v ? `${v.code} ${v.name}` : '';
}

const versionColumns = [
  { title: '版本号', key: 'code', width: 100, render: (r: StdVersion) => h('span', { class: 'mono' }, r.code) },
  { title: '版本名称', key: 'name', minWidth: 160 },
  { title: '发布日期', key: 'publishDate', width: 110, render: (r: StdVersion) => r.publishDate || '—' },
  { title: '编制人', key: 'authorName', width: 90 },
  { title: '审批人', key: 'approverName', width: 90, render: (r: StdVersion) => r.approverName || '—' },
  {
    title: '条目数',
    key: 'itemCount',
    width: 80,
    align: 'right' as const,
    render: (r: StdVersion) => h('span', { class: 'num' }, String(r.itemCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: StdVersion) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => VERSION_STATUS_MAP[r.status])
  },
  {
    title: '变更说明',
    key: 'changeSummary',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: (r: StdVersion) => r.changeSummary || '—'
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: StdVersion) => {
      const btns = [];
      if (r.status === 'DRAFT') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => submitVersion(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '提交审批'),
              default: () => `确认提交版本「${r.name}」进入审批？提交后草稿将锁定。`
            }
          )
        );
      }
      if (r.status === 'REVIEWING') {
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => approveVersion(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '审批发布'),
              default: () => '确认审批通过并发布该版本？发布后将生成版本快照。'
            }
          )
        );
      }
      btns.push(
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDiff(r) }, () => '版本对比')
      );
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage title="内控手册版本管理" desc="手册版本编制、审批发布与版本间字段级差异对比">
    <PageAiAdvice page-key="std/handbook-version" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="VERSION_STATUS_OPTIONS"
          class="w-130"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="版本号 / 名称 / 编制人"
          clearable
          class="w-220"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
      <NButton size="small" @click="exportVersions">导出</NButton>
      <NButton size="small" type="primary" @click="openCreate">创建下一版</NButton>
    </template>

    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">版本总数</span>
        <span class="kpi-num">{{ stats.versionCount }}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">已发布版本</span>
        <span class="kpi-num">{{ stats.publishedCount }}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">审批中版本</span>
        <span class="kpi-num">{{ stats.reviewingCount }}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">条目累计数</span>
        <span class="kpi-num">{{ stats.totalItems }}</span>
      </div>
    </div>

    <PanelCard title="版本列表">
      <div v-if="err" class="err">加载失败：{{ err }}</div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="versionColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: StdVersion) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无手册版本" size="small">
              <template #extra>
                <NButton size="tiny" type="primary" @click="openCreate">创建下一版</NButton>
              </template>
            </NEmpty>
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

    <!-- 创建版本 -->
    <NModal v-model:show="createModal.show" preset="card" title="创建下一版" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row">
          <label>
            版本号
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.code" size="small" placeholder="如 V2026.2" />
        </div>
        <div class="f-row">
          <label>
            版本名称
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.name" size="small" placeholder="如 2026 版内控手册（修订稿）" />
        </div>
        <div class="f-row span2">
          <label>变更说明</label>
          <NInput v-model:value="createModal.changeSummary" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">保存草稿</NButton>
        </div>
      </template>
    </NModal>

    <!-- 版本 diff 双栏对比 -->
    <NModal v-model:show="diffModal.show" preset="card" title="版本差异对比" :style="{ width: '860px' }">
      <div class="diff-filters">
        <div class="diff-pick">
          <label>旧版</label>
          <NSelect v-model:value="diffModal.oldId" size="small" :options="versionOptions" @update:value="loadDiff" />
        </div>
        <div class="diff-pick">
          <label>新版</label>
          <NSelect v-model:value="diffModal.newId" size="small" :options="versionOptions" @update:value="loadDiff" />
        </div>
      </div>

      <div class="diff-cols">
        <div class="diff-col">
          <div class="diff-col-head">旧版：{{ versionName(diffModal.oldId) }}</div>
          <div v-for="item in diffModal.items" :key="item.id" class="diff-row old">
            <div class="diff-field">{{ item.field }}</div>
            <div class="diff-value">{{ item.oldValue || '—' }}</div>
          </div>
        </div>
        <div class="diff-col">
          <div class="diff-col-head">新版：{{ versionName(diffModal.newId) }}</div>
          <div v-for="item in diffModal.items" :key="item.id" class="diff-row new">
            <div class="diff-field">
              <NTag size="tiny" :bordered="false" :type="diffTagType(item.changeType)">
                {{ DIFF_TYPE_MAP[item.changeType] }}
              </NTag>
              <span class="field-name">{{ item.field }}</span>
            </div>
            <div class="diff-value">{{ item.newValue || '—' }}</div>
          </div>
        </div>
      </div>
      <NEmpty v-if="!diffModal.items.length" description="暂无字段级变更" size="small" />
      <div class="diff-summary">共 {{ diffModal.items.length }} 条字段级变更（新增 / 修改 / 删除）</div>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.w-130 {
  width: 130px;
}
.w-220 {
  width: 220px;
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
.diff-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}
.diff-pick {
  display: grid;
  grid-template-columns: 56px minmax(0, 220px);
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.diff-cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.diff-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.diff-col-head {
  padding-bottom: 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.diff-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.diff-field {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.field-name {
  color: var(--pv-text-2);
}
.diff-value {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.diff-summary {
  margin-top: 16px;
  font-size: 12px;
  color: var(--pv-muted);
}
</style>

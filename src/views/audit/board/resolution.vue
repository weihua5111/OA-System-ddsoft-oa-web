<script setup lang="ts">
// 20261225-chenweihua：FE-W23-04 决议跟踪。
// 决议列表（编号/事项/责任部门/完成期限/进度/状态，状态与责任部门筛选 + 关键词 + 分页）；详情抽屉含进度更新记录；
// 更新进度弹窗。数据出口：boardCoreApi.resolution。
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
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { RESOLUTION_STATUS_MAP, RESOLUTION_STATUS_OPTIONS } from '../demo/ext/board-core';
import type { Resolution, ResolutionStatus } from '../demo/ext/board-core';

defineOptions({ name: 'AuditBoardResolution' });

const DEPT_OPTIONS = [
  { label: '审计与风控部', value: '审计与风控部' },
  { label: '采购中心', value: '采购中心' },
  { label: '供应链中心', value: '供应链中心' },
  { label: '法务合规部', value: '法务合规部' },
  { label: '工程管理部', value: '工程管理部' },
  { label: '财务共享中心', value: '财务共享中心' },
  { label: '财务部', value: '财务部' },
  { label: '信息技术中心', value: '信息技术中心' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<Resolution[]>([]);
const total = ref(0);

const query = reactive({
  status: null as ResolutionStatus | null,
  ownerDept: null as string | null,
  keyword: '',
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

function statusTagType(status: ResolutionStatus): 'default' | 'info' | 'success' | 'error' {
  if (status === 'DONE') return 'success';
  if (status === 'DOING') return 'info';
  if (status === 'OVERDUE') return 'error';
  return 'default';
}

function barColor(status: ResolutionStatus): string {
  if (status === 'OVERDUE') return 'var(--pv-error)';
  if (status === 'DONE') return 'var(--pv-success)';
  return 'var(--pv-primary)';
}

const columns = [
  { title: '编号', key: 'no', width: 120, render: (r: Resolution) => h('span', { class: 'mono' }, r.no) },
  {
    title: '决议事项',
    key: 'matter',
    minWidth: 200,
    render: (r: Resolution) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.matter)
  },
  { title: '责任部门', key: 'ownerDept', width: 130 },
  {
    title: '完成期限',
    key: 'deadline',
    width: 110,
    render: (r: Resolution) => h('span', { class: 'num' }, r.deadline)
  },
  {
    title: '进度',
    key: 'progress',
    width: 160,
    render: (r: Resolution) =>
      h('div', { class: 'bar' }, [
        h('div', { class: 'bar-track' }, [
          h('div', {
            class: 'bar-fill',
            style: { width: `${r.progress}%`, background: barColor(r.status) }
          })
        ]),
        h('span', { class: 'bar-num' }, `${r.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: Resolution) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => RESOLUTION_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    render: (r: Resolution) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          {
            text: true,
            type: 'success',
            size: 'tiny',
            disabled: r.status === 'DONE',
            onClick: () => openProgress(r)
          },
          () => '更新进度'
        )
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await boardCoreApi.resolution.page({
      status: query.status,
      ownerDept: query.ownerDept,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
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
  query.status = null;
  query.ownerDept = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Resolution | null });

async function openDetail(item: Resolution): Promise<void> {
  try {
    detail.item = await boardCoreApi.resolution.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 更新进度 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { progress: 0, note: '' }
});

function openProgress(item: Resolution): void {
  modal.id = item.id;
  modal.form = { progress: item.progress, note: '' };
  modal.show = true;
}

async function submitProgress(): Promise<void> {
  modal.saving = true;
  try {
    await boardCoreApi.resolution.updateProgress(modal.id, modal.form);
    toastOk('进度已更新');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}
</script>

<template>
  <AuditPage title="决议跟踪" desc="董事会审议通过决议事项的责任分解、完成期限、进度与闭环状态跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="RESOLUTION_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.ownerDept"
          size="small"
          placeholder="责任部门"
          clearable
          :options="DEPT_OPTIONS"
          style="width: 160px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="决议编号 / 事项 / 部门"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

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
          :row-key="(r: Resolution) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无决议事项" size="small" />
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
          <div class="d-name">{{ detail.item.matter }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ RESOLUTION_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.no }}</span>
            <span>来源：{{ detail.item.sourceMeeting }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>责任部门</label>
            {{ detail.item.ownerDept }}
          </div>
          <div>
            <label>完成期限</label>
            {{ detail.item.deadline }}
          </div>
          <div>
            <label>当前进度</label>
            {{ detail.item.progress }}%
          </div>
        </div>

        <div class="d-block">
          <label>决议说明</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>

        <div class="d-block">
          <label>进度更新记录（{{ detail.item.updates.length }}）</label>
          <div v-if="detail.item.updates.length" class="timeline">
            <div v-for="u in detail.item.updates" :key="u.date + u.note" class="tl-row">
              <div class="tl-date">{{ u.date }}</div>
              <div class="tl-body">
                <div class="tl-note">{{ u.note }}</div>
                <div class="tl-progress">进度 {{ u.progress }}%</div>
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无进度更新记录" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 更新进度弹窗 -->
    <NModal v-model:show="modal.show" preset="card" title="更新决议进度" :style="{ width: '520px' }">
      <div class="form-grid">
        <div class="f-row">
          <label>完成进度</label>
          <NInputNumber v-model:value="modal.form.progress" :min="0" :max="100" :step="5" size="small" />
        </div>
        <div class="f-row span2">
          <label>进展说明</label>
          <NInput
            v-model:value="modal.form.note"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="本次进展、卡点与下一步安排"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitProgress">保存进度</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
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
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
.dt :deep(.bar) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1 1 auto;
  min-width: 60px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.dt :deep(.bar-num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
  flex-wrap: wrap;
  align-items: center;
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
.timeline {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tl-row {
  display: flex;
  gap: 12px;
  min-width: 0;
}
.tl-date {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-body {
  min-width: 0;
}
.tl-note {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.tl-progress {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
</style>

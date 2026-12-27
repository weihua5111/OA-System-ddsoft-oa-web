<script setup lang="ts">
// 20261225-chenweihua：FE-W31-06 管理评审。
// 评审会议列表（年度 / 状态 + 分页）+ 详情抽屉（评审输入 / 输出 / 决议跟踪）+ 新建评审弹窗 + 决议闭环操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { grcArchMainApi } from '../api/grc-arch-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { DecisionStatus, MgmtReview, ReviewStatus } from '../demo/ext/grc-arch-main';
import { DECISION_STATUS_MAP, REVIEW_STATUS_MAP, REVIEW_STATUS_OPTIONS } from '../demo/ext/grc-arch-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcMgmtReview' });

const loading = ref(false);
const err = ref('');
const rows = ref<MgmtReview[]>([]);
const total = ref(0);

const query = reactive({ year: '', status: null as ReviewStatus | null, pageNum: 1, pageSize: 10 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const reviewTag: Record<ReviewStatus, 'warning' | 'info' | 'success'> = {
  PLANNED: 'warning',
  HELD: 'info',
  CLOSED: 'success'
};
const decisionTag: Record<DecisionStatus, 'warning' | 'info' | 'success'> = {
  OPEN: 'warning',
  DOING: 'info',
  CLOSED: 'success'
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchMainApi.review.page({
      year: query.year.trim() || undefined,
      status: query.status || undefined,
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

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.year = '';
  query.status = null;
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<MgmtReview | null>(null);

async function openDetail(item: MgmtReview): Promise<void> {
  try {
    detail.value = await grcArchMainApi.review.detail(item.id);
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

async function closeDecision(decisionId: string): Promise<void> {
  try {
    await grcArchMainApi.review.closeDecision(decisionId);
    toastOk('决议已闭环');
    if (detail.value) detail.value = await grcArchMainApi.review.detail(detail.value.id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新建评审 ----------------

const modal = reactive({ show: false, saving: false, form: { period: '', host: '', date: '' } });

function openCreate(): void {
  modal.form = { period: '', host: '', date: dayjs().format('YYYY-MM-DD') };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.period.trim()) {
    toastError('请填写评审期次');
    return;
  }
  if (!modal.form.date) {
    toastError('请选择评审日期');
    return;
  }
  modal.saving = true;
  try {
    await grcArchMainApi.review.create({
      period: modal.form.period.trim(),
      host: modal.form.host.trim(),
      date: modal.form.date
    });
    toastOk('管理评审已创建');
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 80, render: (item: MgmtReview) => h('span', { class: 'mono' }, item.code) },
  {
    title: '评审期次',
    key: 'period',
    minWidth: 180,
    render: (item: MgmtReview) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.period)
  },
  { title: '日期', key: 'date', width: 110 },
  { title: '主持人', key: 'host', width: 150 },
  {
    title: '输入材料',
    key: 'inputCount',
    width: 90,
    render: (item: MgmtReview) => h('span', { class: 'num' }, String(item.inputCount))
  },
  {
    title: '决议事项',
    key: 'decisionCount',
    width: 90,
    render: (item: MgmtReview) => h('span', { class: 'num' }, String(item.decisionCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: MgmtReview) =>
      h(NTag, { size: 'small', bordered: false, type: reviewTag[item.status] }, () => REVIEW_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (item: MgmtReview) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="管理评审" desc="管理评审会议输入材料、输出决议与决议事项闭环跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.year"
          size="small"
          placeholder="年度 / 期次关键词"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="REVIEW_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建评审</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="940"
          :row-key="(r: MgmtReview) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无管理评审记录" size="small" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </div>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="640" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.period }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="reviewTag[detail.status]">
              {{ REVIEW_STATUS_MAP[detail.status] }}
            </NTag>
            <span>主持人 {{ detail.host }}</span>
            <span>{{ detail.date }}</span>
            <span>编号 {{ detail.code }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>评审输入材料（{{ detail.inputs.length }}）</label>
          <div v-if="detail.inputs.length" class="mat-list">
            <div v-for="m in detail.inputs" :key="m.label" class="mat-row">
              <div class="mat-label">{{ m.label }}</div>
              <div class="mat-content">{{ m.content }}</div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无输入材料" size="small" /></div>
        </div>

        <div class="d-block">
          <label>评审输出（{{ detail.outputs.length }}）</label>
          <div v-if="detail.outputs.length" class="mat-list">
            <div v-for="m in detail.outputs" :key="m.label" class="mat-row">
              <div class="mat-label">{{ m.label }}</div>
              <div class="mat-content">{{ m.content }}</div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无输出结论" size="small" /></div>
        </div>

        <div class="d-block">
          <label>决议跟踪（{{ detail.decisions.length }}）</label>
          <div v-if="detail.decisions.length" class="dec-list">
            <div v-for="d in detail.decisions" :key="d.id" class="dec-row">
              <div class="dec-main">
                <div class="dec-title">{{ d.title }}</div>
                <div class="dec-meta">
                  <span>责任 {{ d.owner }}</span>
                  <span>期限 {{ d.dueDate }}</span>
                  <NTag size="tiny" :bordered="false" :type="decisionTag[d.status]">
                    {{ DECISION_STATUS_MAP[d.status] }}
                  </NTag>
                </div>
              </div>
              <NPopconfirm v-if="d.status !== 'CLOSED'" @positive-click="closeDecision(d.id)">
                <template #trigger>
                  <NButton size="tiny" type="success" text>闭环</NButton>
                </template>
                确认决议「{{ d.title }}」已落实闭环？
              </NPopconfirm>
            </div>
          </div>
          <div v-else><NEmpty description="暂无决议事项" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '480px' }" title="新建管理评审">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            评审期次
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.period" size="small" placeholder="如：2027 年上半年" />
        </div>
        <div class="f-row">
          <label>主持人</label>
          <NInput v-model:value="modal.form.host" size="small" placeholder="如：集团分管领导" />
        </div>
        <div class="f-row">
          <label>评审日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.date"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            placeholder="请选择评审日期"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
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
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.tbl .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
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
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.mat-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mat-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.mat-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.mat-content {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.dec-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dec-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.dec-row:last-child {
  border-bottom: 0;
}
.dec-main {
  min-width: 0;
}
.dec-title {
  font-size: 12px;
  color: var(--pv-text);
}
.dec-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
  font-size: 11px;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>

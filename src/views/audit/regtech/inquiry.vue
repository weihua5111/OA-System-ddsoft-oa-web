<script setup lang="ts">
// 20261225-chenweihua：FE-W24-03 监管问询。
// 问询件列表（编号/问询机构/事项/收到日期/答复期限倒计时/状态，机构与状态筛选 + 分页）；详情抽屉含问题清单与答复草稿；
// 提交答复操作。数据出口：regCoreApi.inquiry。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { regCoreApi } from '../api/reg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { REG_INQUIRY_STATUS_MAP } from '../demo/ext/reg-core';
import type { InquiryRegStatus, RegInquiry } from '../demo/ext/reg-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRegInquiry' });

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
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

const AGENCY_OPTIONS = [
  { label: '国务院国资委', value: '国务院国资委' },
  { label: '中国证监会', value: '中国证监会' },
  { label: '上交所', value: '上交所' },
  { label: '深交所', value: '深交所' },
  { label: '财政部', value: '财政部' },
  { label: '审计署', value: '审计署' },
  { label: '行业主管部门', value: '行业主管部门' }
];

const STATUS_OPTIONS = [
  { label: '待答复', value: 'PENDING' },
  { label: '答复中', value: 'DRAFT' },
  { label: '已答复', value: 'SUBMITTED' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<RegInquiry[]>([]);
const total = ref(0);

const query = reactive({
  agency: null as string | null,
  status: null as InquiryRegStatus | null,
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

function statusTagType(status: InquiryRegStatus): 'warning' | 'info' | 'success' {
  if (status === 'SUBMITTED') return 'success';
  if (status === 'DRAFT') return 'info';
  return 'warning';
}

function daysRemaining(deadline: string): number {
  // 倒计时以真实当前日期为基准，避免写死演示日期
  const today = dayjs().startOf('day');
  const target = dayjs(`${deadline}T00:00:00`).startOf('day');
  return target.diff(today, 'day');
}

function deadlineText(item: RegInquiry): string {
  const days = daysRemaining(item.replyDeadline);
  if (item.status === 'SUBMITTED') return '已答复';
  if (days < 0) return `已逾期 ${-days} 天`;
  if (days === 0) return '今日到期';
  return `剩 ${days} 天`;
}

function deadlineType(item: RegInquiry): 'default' | 'error' | 'warning' {
  if (item.status === 'SUBMITTED') return 'default';
  const days = daysRemaining(item.replyDeadline);
  if (days < 0) return 'error';
  if (days <= 3) return 'warning';
  return 'default';
}

const columns = [
  { title: '编号', key: 'no', width: 110, render: (r: RegInquiry) => h('span', { class: 'mono' }, r.no) },
  { title: '问询机构', key: 'agency', width: 150 },
  {
    title: '问询事项',
    key: 'matter',
    minWidth: 200,
    render: (r: RegInquiry) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.matter)
  },
  {
    title: '收到日期',
    key: 'receivedAt',
    width: 110,
    render: (r: RegInquiry) => h('span', { class: 'num' }, r.receivedAt)
  },
  {
    title: '答复期限',
    key: 'deadline',
    width: 110,
    render: (r: RegInquiry) => h(NTag, { size: 'tiny', bordered: false, type: deadlineType(r) }, () => deadlineText(r))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: RegInquiry) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => REG_INQUIRY_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    render: (r: RegInquiry) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status !== 'SUBMITTED') {
        btns.push(
          h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openReply(r) }, () => '提交答复')
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await regCoreApi.inquiry.page({
      agency: query.agency,
      status: query.status,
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
  query.agency = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

/** 按当前筛选导出监管问询台账 CSV */
async function exportCsv(): Promise<void> {
  try {
    const p = await regCoreApi.inquiry.page({
      agency: query.agency,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 9999
    });
    if (!p.rows.length) {
      toastError('当前筛选无问询记录可导出');
      return;
    }
    const header = ['问询编号', '问询机构', '问询事项', '收到日期', '答复期限', '状态', '答复内容', '答复时间'];
    const lines = p.rows.map(i =>
      [
        i.no,
        i.agency,
        i.matter,
        i.receivedAt,
        i.replyDeadline,
        REG_INQUIRY_STATUS_MAP[i.status],
        i.draftReply,
        i.repliedAt || ''
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `监管问询台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条问询记录`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as RegInquiry | null });

async function openDetail(item: RegInquiry): Promise<void> {
  try {
    detail.item = await regCoreApi.inquiry.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 提交答复 ----------------

const replyModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { draftReply: '' }
});

function openReply(item: RegInquiry): void {
  replyModal.id = item.id;
  replyModal.form.draftReply = item.draftReply;
  replyModal.show = true;
}

const replyConfirm = reactive({ show: false, saving: false });

function submitReply(): void {
  if (!replyModal.form.draftReply.trim()) {
    toastError('请填写答复内容');
    return;
  }
  replyConfirm.show = true;
}

async function confirmSubmitReply(): Promise<void> {
  replyModal.saving = true;
  replyConfirm.saving = true;
  try {
    await regCoreApi.inquiry.submitReply(replyModal.id, { draftReply: replyModal.form.draftReply.trim() });
    toastOk('答复已提交并记录答复时间');
    replyConfirm.show = false;
    replyModal.show = false;
    if (detail.item?.id === replyModal.id) await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    replyModal.saving = false;
    replyConfirm.saving = false;
  }
}
</script>

<template>
  <AuditPage title="监管问询" desc="监管机构问询、关注函与问题清单的答复跟踪，按期反馈并留存答复底稿">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.agency"
          size="small"
          placeholder="问询机构"
          clearable
          :options="AGENCY_OPTIONS"
          style="width: 180px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 事项"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出问询台账（CSV）</NButton>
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
          :row-key="(r: RegInquiry) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无监管问询" size="small" />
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
              {{ REG_INQUIRY_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.no }}</span>
            <span>{{ detail.item.agency }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>收到日期</label>
            {{ detail.item.receivedAt }}
          </div>
          <div>
            <label>答复期限</label>
            {{ detail.item.replyDeadline }}
          </div>
          <div>
            <label>关联报送</label>
            {{ detail.item.relatedReport }}
          </div>
        </div>

        <div class="d-block">
          <label>问题清单（{{ detail.item.questions.length }}）</label>
          <ol class="bullet">
            <li v-for="q in detail.item.questions" :key="q">{{ q }}</li>
          </ol>
        </div>

        <div class="d-block">
          <label>答复草稿</label>
          <p>{{ detail.item.draftReply || '尚未形成答复草稿' }}</p>
          <div v-if="detail.item.repliedAt" class="reply-time">答复时间：{{ detail.item.repliedAt }}</div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 提交答复 -->
    <NModal v-model:show="replyModal.show" preset="card" title="提交监管答复" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            答复内容
            <i>*</i>
          </label>
          <NInput v-model:value="replyModal.form.draftReply" type="textarea" size="small" :rows="5" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="replyModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="replyModal.saving" @click="submitReply">提交答复</NButton>
        </div>
      </template>
    </NModal>

    <!-- 答复提交二次确认 -->
    <NModal
      :show="replyConfirm.show"
      preset="card"
      title="确认提交监管答复"
      :style="{ width: '440px' }"
      @update:show="(v: boolean) => !v && (replyConfirm.show = false)"
    >
      <div class="c-body">答复提交后将标记为“已答复”并记录答复时间，演示态不可撤回，确认提交？</div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="replyConfirm.show = false">返回修改</NButton>
          <NButton size="small" type="primary" :loading="replyConfirm.saving" @click="confirmSubmitReply">
            确认提交
          </NButton>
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
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  display: block;
  max-width: 300px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
.bullet {
  margin: 0;
  padding-left: 16px;
  color: var(--pv-text);
  line-height: 1.7;
}
.reply-time {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.c-body {
  font-size: 13px;
  color: var(--pv-text);
  line-height: 1.6;
}
</style>

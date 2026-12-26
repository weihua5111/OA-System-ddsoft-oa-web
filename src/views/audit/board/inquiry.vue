<script setup lang="ts">
// 20261225-chenweihua：FE-W23-07 质询与问询。
// 问询件列表（编号/提问董事/对象部门/问题摘要/提交时间/答复期限/状态，状态与对象筛选 + 关键词 + 分页）；
// 答复抽屉；发起问询弹窗、提交答复与催办操作。数据出口：boardCoreApi.inquiry。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { INQUIRY_STATUS_MAP } from '../demo/ext/board-core';
import type { BoardInquiry, InquiryStatus } from '../demo/ext/board-core';

defineOptions({ name: 'AuditBoardInquiry' });

const DEPT_OPTIONS = [
  { label: '采购中心', value: '采购中心' },
  { label: '供应链中心', value: '供应链中心' },
  { label: '法务合规部', value: '法务合规部' },
  { label: '工程管理部', value: '工程管理部' },
  { label: '财务共享中心', value: '财务共享中心' },
  { label: '财务部', value: '财务部' },
  { label: '信息技术中心', value: '信息技术中心' },
  { label: '审计与风控部', value: '审计与风控部' }
];

const STATUS_OPTIONS = [
  { label: '待答复', value: 'PENDING' },
  { label: '已答复', value: 'REPLIED' },
  { label: '已催办', value: 'URGENT' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<BoardInquiry[]>([]);
const total = ref(0);

const query = reactive({
  status: null as InquiryStatus | null,
  targetDept: null as string | null,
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

function statusTagType(status: InquiryStatus): 'warning' | 'success' | 'error' {
  if (status === 'REPLIED') return 'success';
  if (status === 'URGENT') return 'error';
  return 'warning';
}

const columns = [
  { title: '编号', key: 'no', width: 130, render: (r: BoardInquiry) => h('span', { class: 'mono' }, r.no) },
  { title: '提问董事', key: 'asker', width: 100 },
  { title: '对象部门', key: 'targetDept', width: 120 },
  {
    title: '问题摘要',
    key: 'question',
    minWidth: 240,
    render: (r: BoardInquiry) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.question)
  },
  {
    title: '提交时间',
    key: 'submittedAt',
    width: 140,
    render: (r: BoardInquiry) => h('span', { class: 'num' }, r.submittedAt)
  },
  {
    title: '答复期限',
    key: 'replyDeadline',
    width: 120,
    render: (r: BoardInquiry) => h('span', { class: 'num' }, r.replyDeadline)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: BoardInquiry) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => INQUIRY_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (r: BoardInquiry) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status !== 'REPLIED') {
        btns.push(h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openReply(r) }, () => '答复'));
        btns.push(h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => urge(r) }, () => '催办'));
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await boardCoreApi.inquiry.page({
      status: query.status,
      targetDept: query.targetDept,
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
  query.targetDept = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as BoardInquiry | null });

async function openDetail(item: BoardInquiry): Promise<void> {
  try {
    detail.item = await boardCoreApi.inquiry.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发起问询 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: { asker: '', targetDept: '采购中心', question: '', replyDeadline: '2027-01-10' }
});

function openCreate(): void {
  createModal.form = { asker: '', targetDept: '采购中心', question: '', replyDeadline: '2027-01-10' };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.question.trim()) {
    toastError('请填写问询问题');
    return;
  }
  createModal.saving = true;
  try {
    await boardCoreApi.inquiry.create(createModal.form);
    toastOk('问询已发起');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 提交答复 ----------------

const replyModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { reply: '' }
});

function openReply(item: BoardInquiry): void {
  replyModal.id = item.id;
  replyModal.form.reply = item.reply;
  replyModal.show = true;
}

async function submitReply(): Promise<void> {
  if (!replyModal.form.reply.trim()) {
    toastError('请填写答复内容');
    return;
  }
  replyModal.saving = true;
  try {
    await boardCoreApi.inquiry.reply(replyModal.id, replyModal.form);
    toastOk('答复已提交');
    replyModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    replyModal.saving = false;
  }
}

async function urge(item: BoardInquiry): Promise<void> {
  try {
    await boardCoreApi.inquiry.urge(item.id);
    toastOk('已发出催办提醒');
    await load();
  } catch (e) {
    toastError(e);
  }
}
</script>

<template>
  <AuditPage title="质询与问询" desc="董事在董事会会议前后对管理层及相关部门提出问询，跟踪答复与闭环情况">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.targetDept"
          size="small"
          placeholder="对象部门"
          clearable
          :options="DEPT_OPTIONS"
          style="width: 160px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 提问人 / 问题"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">发起问询</NButton>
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
          :row-key="(r: BoardInquiry) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无问询记录" size="small" />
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
          <div class="d-name">{{ detail.item.no }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ INQUIRY_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>提问董事：{{ detail.item.asker }}</span>
            <span>对象部门：{{ detail.item.targetDept }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>提交时间</label>
            {{ detail.item.submittedAt }}
          </div>
          <div>
            <label>答复期限</label>
            {{ detail.item.replyDeadline }}
          </div>
          <div>
            <label>关联会议</label>
            {{ detail.item.meetingNo }}
          </div>
        </div>

        <div class="d-block">
          <label>问询问题</label>
          <p>{{ detail.item.question }}</p>
        </div>

        <div class="d-block">
          <label>部门答复</label>
          <p v-if="detail.item.reply">{{ detail.item.reply }}</p>
          <p v-else class="muted">尚未答复</p>
          <div v-if="detail.item.repliedAt" class="reply-time">答复时间：{{ detail.item.repliedAt }}</div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起问询 -->
    <NModal v-model:show="createModal.show" preset="card" title="发起问询" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row">
          <label>提问董事</label>
          <NInput v-model:value="createModal.form.asker" size="small" placeholder="董事姓名" />
        </div>
        <div class="f-row">
          <label>对象部门</label>
          <NSelect v-model:value="createModal.form.targetDept" size="small" :options="DEPT_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            问询问题
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.question" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row">
          <label>答复期限</label>
          <NInput v-model:value="createModal.form.replyDeadline" size="small" placeholder="2027-01-10" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">发起</NButton>
        </div>
      </template>
    </NModal>

    <!-- 提交答复 -->
    <NModal v-model:show="replyModal.show" preset="card" title="提交答复" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            答复内容
            <i>*</i>
          </label>
          <NInput v-model:value="replyModal.form.reply" type="textarea" size="small" :rows="4" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="replyModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="replyModal.saving" @click="submitReply">提交答复</NButton>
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
  max-width: 320px;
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
.reply-time {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.muted {
  color: var(--pv-muted);
  font-size: 12px;
}
</style>

<script setup lang="ts">
// 20261225-chenweihua：FE-W23-07 质询与问询。
// 问询件列表（编号/提问董事/对象部门/问题摘要/提交时间/答复期限/状态，状态与对象筛选 + 关键词 + 分页）；
// 答复抽屉；发起问询弹窗、提交答复与催办操作。数据出口：boardCoreApi.inquiry。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { INQUIRY_STATUS_MAP } from '../demo/ext/board-core';
import type { BoardInquiry, InquiryStatus } from '../demo/ext/board-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditBoardInquiry' });

// B 批：问询台账内存态编辑/删除宿主（列 render 先于下方逻辑定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

const query = reactive({
  status: null as InquiryStatus | null,
  targetDept: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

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

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

/** 导出问询台账 CSV */
async function exportCsv(): Promise<void> {
  try {
    const p = await boardCoreApi.inquiry.page({
      status: query.status,
      targetDept: query.targetDept,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选无问询记录可导出');
      return;
    }
    const header = ['问询编号', '提问董事', '对象部门', '问题', '提交时间', '答复期限', '状态', '答复内容', '答复时间'];
    const lines = p.rows.map(i =>
      [
        i.no,
        i.asker,
        i.targetDept,
        i.question,
        i.submittedAt,
        i.replyDeadline,
        INQUIRY_STATUS_MAP[i.status],
        i.reply,
        i.repliedAt || ''
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `董事会问询台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条问询记录`);
  } catch (e) {
    toastError(e);
  }
}

/** 导出问询单（Word） */
function exportInquiryWord(i: BoardInquiry): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(i.no)} 问询单</title>
<style>body{font-family:"SimSun",serif;font-size:12pt;}h1{font-size:18pt;text-align:center;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:6px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>董事会问询单</h1>
<p>编号：${escapeHtml(i.no)}&emsp;状态：${escapeHtml(INQUIRY_STATUS_MAP[i.status])}&emsp;关联会议：${escapeHtml(i.meetingNo)}</p>
<p>提问董事：${escapeHtml(i.asker)}&emsp;对象部门：${escapeHtml(i.targetDept)}</p>
<p>提交时间：${escapeHtml(i.submittedAt)}&emsp;答复期限：${escapeHtml(i.replyDeadline)}</p>
<h3>一、问询问题</h3><p>${escapeHtml(i.question)}</p>
<h3>二、部门答复</h3><p>${escapeHtml(i.reply || '尚未答复')}</p>
<p>答复时间：${escapeHtml(i.repliedAt || '-')}</p>
<p style="margin-top:24px;">导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</p>
</body></html>`;
  downloadBlob(`${i.no}-问询单.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('问询单 Word 文档已开始下载');
}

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
    width: 252,
    render: (r: BoardInquiry) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => gapBHost.value?.openEdit(r) },
          () => '编辑'
        ),
        h(GapBConfirmButton, {
          text: '删除',
          type: 'error',
          size: 'tiny',
          title: `确认删除问询单「${r.no}」？仅删除当前页面内存态记录，刷新后复位。`,
          onConfirm: () => gapBHost.value?.remove(r)
        })
      ];
      if (r.status !== 'REPLIED') {
        btns.push(h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openReply(r) }, () => '答复'));
        btns.push(h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => askUrge(r) }, () => '催办'));
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

// B 批：内存态编辑字段（新增仍走既有「发起问询」接口弹窗，删除走二次确认）
const gapBFields: GapBField[] = [
  { key: 'no', label: '问询编号', required: true },
  { key: 'asker', label: '提问董事', required: true },
  { key: 'targetDept', label: '对象部门', type: 'select', required: true, options: DEPT_OPTIONS },
  { key: 'replyDeadline', label: '答复期限', required: true, placeholder: 'YYYY-MM-DD' },
  { key: 'status', label: '状态', type: 'select', options: STATUS_OPTIONS },
  { key: 'question', label: '问题摘要', type: 'textarea', span: 2, required: true }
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
  form: {
    asker: '',
    targetDept: '采购中心',
    question: '',
    replyDeadline: dayjs().add(15, 'day').format('YYYY-MM-DD')
  }
});

function openCreate(): void {
  createModal.form = {
    asker: '',
    targetDept: '采购中心',
    question: '',
    replyDeadline: dayjs().add(15, 'day').format('YYYY-MM-DD')
  };
  createModal.show = true;
}

function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && dayjs(s, 'YYYY-MM-DD', true).isValid();
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.asker.trim()) {
    toastError('请填写提问董事');
    return;
  }
  if (!createModal.form.targetDept) {
    toastError('请选择对象部门');
    return;
  }
  if (!createModal.form.question.trim()) {
    toastError('请填写问询问题');
    return;
  }
  if (!isValidDate(createModal.form.replyDeadline.trim())) {
    toastError('请填写正确的答复期限（YYYY-MM-DD）');
    return;
  }
  if (dayjs(createModal.form.replyDeadline).isBefore(dayjs().startOf('day'))) {
    toastError('答复期限不能早于今天');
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
    toastOk('答复已提交并记录答复时间');
    replyModal.show = false;
    if (detail.item?.id === replyModal.id) await openDetail(detail.item);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    replyModal.saving = false;
  }
}

// ---------------- 催办二次确认 ----------------

const urgeConfirm = reactive({ show: false, saving: false, item: null as BoardInquiry | null });

function askUrge(item: BoardInquiry): void {
  urgeConfirm.item = item;
  urgeConfirm.show = true;
}

async function confirmUrge(): Promise<void> {
  const item = urgeConfirm.item;
  if (!item) return;
  urgeConfirm.saving = true;
  try {
    await boardCoreApi.inquiry.urge(item.id);
    toastOk('催办提醒已发出，状态更新为已催办');
    urgeConfirm.show = false;
    if (detail.item?.id === item.id) await openDetail(item);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    urgeConfirm.saving = false;
  }
}
</script>

<template>
  <AuditPage title="质询与问询" desc="董事在董事会会议前后对管理层及相关部门提出问询，跟踪答复与闭环情况">
    <PageAiAdvice page-key="board/inquiry" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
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
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出台账（CSV）</NButton>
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

        <div class="d-actions">
          <NButton size="tiny" @click="exportInquiryWord(detail.item)">导出问询单（Word）</NButton>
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
        <template #footer>
          <div class="drawer-foot">
            <template v-if="detail.item">
              <NButton size="small" secondary @click="exportInquiryWord(detail.item)">导出问询单（Word）</NButton>
              <NButton
                v-if="detail.item.status !== 'REPLIED'"
                size="small"
                type="primary"
                @click="openReply(detail.item)"
              >
                部门答复
              </NButton>
              <NButton
                v-if="detail.item.status === 'PENDING'"
                size="small"
                type="warning"
                ghost
                @click="askUrge(detail.item)"
              >
                催办
              </NButton>
              <NButton v-else-if="detail.item.status === 'REPLIED'" size="small" disabled>已答复闭环</NButton>
            </template>
            <NButton size="small" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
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
          <NInput v-model:value="createModal.form.replyDeadline" size="small" placeholder="YYYY-MM-DD，须晚于今天" />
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

    <!-- 催办二次确认 -->
    <NModal
      :show="urgeConfirm.show"
      preset="card"
      title="确认催办"
      :style="{ width: '420px' }"
      @update:show="(v: boolean) => !v && (urgeConfirm.show = false)"
    >
      <div class="c-body">
        确认向「{{ urgeConfirm.item?.targetDept }}」发出问询「{{
          urgeConfirm.item?.no
        }}」的催办提醒？催办后状态变更为“已催办”并留痕。
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="urgeConfirm.show = false">取消</NButton>
          <NButton size="small" type="warning" :loading="urgeConfirm.saving" @click="confirmUrge">确认催办</NButton>
        </div>
      </template>
    </NModal>

    <!-- B 批：编辑 / 删除问询（内存态，刷新复位） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      v-model:total="total"
      :fields="gapBFields"
      id-prefix="INQ"
      title="问询单"
      edit-title="编辑问询单（演示）"
    />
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
.d-actions {
  margin: 10px 0 0;
}
.c-body {
  font-size: 13px;
  color: var(--pv-text);
  line-height: 1.6;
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
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

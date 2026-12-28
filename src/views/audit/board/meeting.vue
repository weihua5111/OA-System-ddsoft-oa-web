<script setup lang="ts">
// 20261225-chenweihua：FE-W23-02 董事会会议管理。
// 会议列表（届次/日期/地点形式/议题数/状态，年度与状态筛选 + 分页）；详情抽屉展示议题、参会人员与纪要；
// 登记会议弹窗。数据出口：boardCoreApi.meeting。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { MEETING_STATUS_MAP, MEETING_STATUS_OPTIONS } from '../demo/ext/board-core';
import type { BoardMeeting, MeetingStatus } from '../demo/ext/board-core';
import { type DepthField, type DepthRow, DepthRowsEditor } from '../demo/ext/depth-C06';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditBoardMeeting' });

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

/** 导出会议纪要（Word 兼容 HTML） */
function exportMinutes(m: BoardMeeting): void {
  const topics = m.topics
    .map(
      (t, i) =>
        `<tr><td>${i + 1}</td><td>${escapeHtml(t.title)}</td><td>${escapeHtml(t.proposer)}</td>` +
        `<td>${escapeHtml(t.dept)}</td><td>${escapeHtml(t.result)}</td></tr>`
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(m.no)} 会议纪要</title>
<style>body{font-family:"SimSun",serif;font-size:12pt;}h1{font-size:18pt;text-align:center;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:6px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>董事会会议纪要</h1>
<p>会议届次：${escapeHtml(m.no)}&emsp;会议日期：${escapeHtml(m.date)}&emsp;形式：${escapeHtml(m.form)}&emsp;状态：${escapeHtml(MEETING_STATUS_MAP[m.status])}</p>
<p>会议地点：${escapeHtml(m.place)}&emsp;组织部门：${escapeHtml(m.organizer)}</p>
<p>参会人员：${escapeHtml(m.attendees.length ? m.attendees.join('、') : '待确认')}</p>
<h3>一、议题审议情况（${m.topics.length}）</h3>
<table><thead><tr><th>序号</th><th>议题</th><th>提案人</th><th>提案部门</th><th>审议结果</th></tr></thead><tbody>${topics || '<tr><td colspan="5">暂无议题记录</td></tr>'}</tbody></table>
<h3>二、会议纪要</h3><p>${escapeHtml(m.minutes || '暂无纪要正文')}</p>
<p style="margin-top:24px;">导出时间：${dayjs().format('YYYY-MM-DD HH:mm:ss')}</p>
</body></html>`;
  downloadBlob(`${m.no}-董事会会议纪要.doc`, `\uFEFF${html}`, 'application/msword;charset=utf-8');
  toastOk('会议纪要 Word 文档已开始下载');
}

const loading = ref(false);
const err = ref('');
const rows = ref<BoardMeeting[]>([]);
const total = ref(0);

const query = reactive({
  year: null as number | null,
  status: null as MeetingStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const currentYear = dayjs().year();
const yearOptions = computed(() =>
  [currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map(y => ({ label: `${y} 年度`, value: y }))
);

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function meetingTagType(status: MeetingStatus): 'default' | 'info' | 'success' {
  if (status === 'HELD') return 'success';
  if (status === 'UPCOMING') return 'info';
  return 'default';
}

const columns = [
  {
    title: '会议届次',
    key: 'no',
    minWidth: 140,
    render: (r: BoardMeeting) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.no)
  },
  { title: '会议日期', key: 'date', width: 130, render: (r: BoardMeeting) => h('span', { class: 'num' }, r.date) },
  {
    title: '地点 / 形式',
    key: 'place',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (r: BoardMeeting) => `${r.place} · ${r.form}`
  },
  {
    title: '议题数',
    key: 'topicCount',
    width: 90,
    render: (r: BoardMeeting) => h('span', { class: 'num' }, String(r.topics.length))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: BoardMeeting) =>
      h(NTag, { size: 'tiny', bordered: false, type: meetingTagType(r.status) }, () => MEETING_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: BoardMeeting) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await boardCoreApi.meeting.page({
      year: query.year,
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
  query.year = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as BoardMeeting | null });

async function openDetail(item: BoardMeeting): Promise<void> {
  try {
    detail.item = await boardCoreApi.meeting.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 登记会议 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    no: '',
    date: dayjs().add(14, 'day').format('YYYY-MM-DD'),
    place: '',
    form: '现场会议',
    organizer: '证券事务部',
    minutes: ''
  }
});

function openCreate(): void {
  modal.form = {
    no: '',
    date: dayjs().add(14, 'day').format('YYYY-MM-DD'),
    place: '',
    form: '现场会议',
    organizer: '证券事务部',
    minutes: ''
  };
  modal.show = true;
}

function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && dayjs(s, 'YYYY-MM-DD', true).isValid();
}

async function submit(): Promise<void> {
  if (!modal.form.no.trim()) {
    toastError('请填写会议届次');
    return;
  }
  if (!isValidDate(modal.form.date.trim())) {
    toastError('请填写正确的会议日期（YYYY-MM-DD）');
    return;
  }
  if (!modal.form.place.trim()) {
    toastError('请填写会议地点');
    return;
  }
  if (!modal.form.organizer.trim()) {
    toastError('请填写组织部门');
    return;
  }
  modal.saving = true;
  try {
    await boardCoreApi.meeting.create(modal.form);
    toastOk('会议已登记');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- C06：议题子表新增 / 编辑 / 删除 ----------------

const topicFields: DepthField[] = [
  { key: 'title', label: '议题名称', type: 'text', required: true, placeholder: '审议议题' },
  { key: 'proposer', label: '提案人', type: 'text' },
  { key: 'dept', label: '提案部门', type: 'text' },
  {
    key: 'result',
    label: '审议结果',
    type: 'select',
    options: [
      { label: '待审议', value: '待审议' },
      { label: '审议通过', value: '审议通过' },
      { label: '附条件通过', value: '附条件通过' },
      { label: '未通过', value: '未通过' },
      { label: '暂缓审议', value: '暂缓审议' }
    ]
  }
];

async function refreshDetail(): Promise<void> {
  if (!detail.item) return;
  detail.item = await boardCoreApi.meeting.detail(detail.item.id);
}

async function saveTopic(payload: DepthRow, index: number | null): Promise<void> {
  const item = detail.item;
  if (!item) return;
  await boardCoreApi.meeting.saveTopic(item.id, index, {
    title: String(payload.title ?? ''),
    proposer: String(payload.proposer ?? ''),
    dept: String(payload.dept ?? ''),
    result: String(payload.result ?? '待审议')
  });
  toastOk(index === null ? '议题已加入会议清单（演示内存态）' : '议题已更新（演示内存态）');
  await Promise.all([refreshDetail(), load()]);
}

async function removeTopic(index: number): Promise<void> {
  const item = detail.item;
  if (!item) return;
  await boardCoreApi.meeting.removeTopic(item.id, index);
  toastOk('议题已删除（演示内存态）');
  await Promise.all([refreshDetail(), load()]);
}
</script>

<template>
  <AuditPage title="董事会会议管理" desc="董事会及专门委员会会议登记、议题审议、参会人员与会议纪要归集">
    <PageAiAdvice page-key="board/meeting" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="MEETING_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="届次 / 地点 / 议题"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记会议</NButton>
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
          :row-key="(r: BoardMeeting) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无会议记录" size="small" />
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
            <NTag size="small" :bordered="false" :type="meetingTagType(detail.item.status)">
              {{ MEETING_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>{{ detail.item.date }}</span>
            <span>{{ detail.item.form }}</span>
          </div>
          <div class="d-actions">
            <NButton size="tiny" @click="exportMinutes(detail.item)">导出会议纪要（Word）</NButton>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>地点</label>
            {{ detail.item.place }}
          </div>
          <div>
            <label>组织部门</label>
            {{ detail.item.organizer }}
          </div>
          <div>
            <label>参会人员</label>
            {{ detail.item.attendees.length ? detail.item.attendees.join('、') : '待确认' }}
          </div>
        </div>

        <div class="d-block">
          <label>议题清单（{{ detail.item.topics.length }}，可维护）</label>
          <DepthRowsEditor
            :rows="detail.item.topics"
            :fields="topicFields"
            title="会议议题"
            add-label="新增议题"
            empty-text="暂无议题，点击「新增议题」维护会议议程"
            :on-save="saveTopic"
            :on-remove="removeTopic"
          />
        </div>

        <div class="d-block">
          <label>会议纪要</label>
          <p>{{ detail.item.minutes || '-' }}</p>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton v-if="detail.item" size="small" secondary @click="exportMinutes(detail.item)">
              导出会议纪要（Word）
            </NButton>
            <NButton size="small" type="primary" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记会议 -->
    <NModal v-model:show="modal.show" preset="card" title="登记会议" :style="{ width: '560px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            会议届次
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.no" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>会议日期</label>
          <NInput v-model:value="modal.form.date" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>会议形式</label>
          <NSelect
            v-model:value="modal.form.form"
            size="small"
            :options="[
              { label: '现场会议', value: '现场会议' },
              { label: '视频会议', value: '视频会议' },
              { label: '现场 + 视频', value: '现场 + 视频' }
            ]"
          />
        </div>
        <div class="f-row span2">
          <label>会议地点</label>
          <NInput v-model:value="modal.form.place" size="small" />
        </div>
        <div class="f-row">
          <label>组织部门</label>
          <NInput v-model:value="modal.form.organizer" size="small" />
        </div>
        <div class="f-row span2">
          <label>会议说明</label>
          <NInput v-model:value="modal.form.minutes" type="textarea" size="small" :rows="3" />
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
  white-space: nowrap;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
  margin-top: 10px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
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
.topic-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.topic-row:last-child {
  border-bottom: 0;
}
.topic-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
}
.topic-meta {
  margin: 4px 0 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>

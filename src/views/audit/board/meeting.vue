<script setup lang="ts">
// 20261225-chenweihua：FE-W23-02 董事会会议管理。
// 会议列表（届次/日期/地点形式/议题数/状态，年度与状态筛选 + 分页）；详情抽屉展示议题、参会人员与纪要；
// 登记会议弹窗。数据出口：boardCoreApi.meeting。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { MEETING_STATUS_MAP, MEETING_STATUS_OPTIONS } from '../demo/ext/board-core';
import type { BoardMeeting, MeetingStatus } from '../demo/ext/board-core';

defineOptions({ name: 'AuditBoardMeeting' });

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

const yearOptions = [
  { label: '2026 年度', value: 2026 },
  { label: '2025 年度', value: 2025 },
  { label: '2024 年度', value: 2024 }
];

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
  form: { no: '', date: '', place: '', form: '现场会议', organizer: '证券事务部', minutes: '' }
});

function openCreate(): void {
  modal.form = { no: '', date: '2027-01-31', place: '', form: '现场会议', organizer: '证券事务部', minutes: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.no.trim()) {
    toastError('请填写会议届次');
    return;
  }
  if (!modal.form.date) {
    toastError('请填写会议日期');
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
</script>

<template>
  <AuditPage title="董事会会议管理" desc="董事会及专门委员会会议登记、议题审议、参会人员与会议纪要归集">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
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
      </div>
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
          <label>议题清单（{{ detail.item.topics.length }}）</label>
          <div v-for="t in detail.item.topics" :key="t.title" class="topic-row">
            <div class="topic-title">{{ t.title }}</div>
            <div class="topic-meta">提案人：{{ t.proposer }} · {{ t.dept }}</div>
            <NTag
              size="tiny"
              :bordered="false"
              :type="t.result === '审议通过' ? 'success' : t.result === '附条件通过' ? 'warning' : 'default'"
            >
              {{ t.result }}
            </NTag>
          </div>
        </div>

        <div class="d-block">
          <label>会议纪要</label>
          <p>{{ detail.item.minutes || '-' }}</p>
        </div>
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
          <NInput v-model:value="modal.form.date" size="small" placeholder="2027-01-31" />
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

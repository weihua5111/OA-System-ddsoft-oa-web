<script setup lang="ts">
// 20261225-chenweihua：FE-W16-04 外部审计协同。
// 外部审计机构列表（名称 / 期间 / 联系人 / 状态）；资料需求清单（提交状态、截止日）；沟通会议记录；
// 问题答复进度；详情抽屉；资料提交与新增会议记录操作。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { assuranceCoreApi } from '../api/assurance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ExternalFirm, ExternalStatus } from '../demo/ext/assurance-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAssuranceExternal' });

const STATUS_MAP: Record<ExternalStatus, string> = { ENGAGED: '合作中', REPORTED: '已出具报告', ARCHIVED: '已归档' };
const STATUS_TAG: Record<ExternalStatus, 'info' | 'success' | 'default'> = {
  ENGAGED: 'info',
  REPORTED: 'success',
  ARCHIVED: 'default'
};

const DEMAND_MAP = { SUBMITTED: '已提交', PENDING: '待提交', OVERDUE: '逾期' } as const;
const DEMAND_TAG = { SUBMITTED: 'success', PENDING: 'warning', OVERDUE: 'error' } as const;
const QUESTION_MAP = { ONGOING: '进行中', REPLIED: '已回复', CLOSED: '已办结' } as const;
const QUESTION_TAG = { ONGOING: 'warning', REPLIED: 'info', CLOSED: 'default' } as const;

const loading = ref(false);
const err = ref('');
const rows = ref<ExternalFirm[]>([]);

const query = reactive({ status: null as string | null, keyword: '' });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    rows.value = await assuranceCoreApi.external.list({ status: query.status, keyword: query.keyword.trim() });
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ExternalFirm | null });

async function openDetail(item: ExternalFirm): Promise<void> {
  try {
    detail.item = await assuranceCoreApi.external.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function submitDemand(firm: ExternalFirm, demandId: string): Promise<void> {
  try {
    await assuranceCoreApi.external.demandSubmit(firm.id, demandId);
    toastOk('资料已标记提交');
    await openDetail(firm);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增会议记录 ----------------

const meetingModal = reactive({
  show: false,
  saving: false,
  id: '',
  topic: '',
  attendees: '',
  note: ''
});

function openMeeting(item: ExternalFirm): void {
  meetingModal.id = item.id;
  meetingModal.topic = '';
  meetingModal.attendees = '';
  meetingModal.note = '';
  meetingModal.show = true;
}

async function submitMeeting(): Promise<void> {
  if (!meetingModal.topic.trim()) {
    toastError('请填写会议主题');
    return;
  }
  if (!meetingModal.attendees.trim()) {
    toastError('请填写参会人员');
    return;
  }
  meetingModal.saving = true;
  try {
    await assuranceCoreApi.external.meetingAdd(meetingModal.id, {
      topic: meetingModal.topic.trim(),
      attendees: meetingModal.attendees.trim(),
      note: meetingModal.note.trim()
    });
    toastOk('会议记录已登记并留痕');
    meetingModal.show = false;
    await load();
    if (detail.item && detail.item.id === meetingModal.id) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    meetingModal.saving = false;
  }
}

const pendingCount = (f: ExternalFirm): number => f.demands.filter(d => d.status !== 'SUBMITTED').length;

const firmColumns = [
  {
    title: '编号',
    key: 'code',
    width: 110,
    render: (r: ExternalFirm) => h('span', { class: 'mono' }, r.code)
  },
  {
    title: '审计机构',
    key: 'name',
    minWidth: 200,
    render: (r: ExternalFirm) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.scope)
      ])
  },
  { title: '审计期间', key: 'period', width: 100 },
  {
    title: '联系人',
    key: 'contact',
    width: 150,
    render: (r: ExternalFirm) =>
      h('div', {}, [h('div', {}, r.contact), h('div', { class: 'sub-text' }, r.contactPhone)])
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (r: ExternalFirm) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[r.status] }, () => STATUS_MAP[r.status])
  },
  {
    title: '待交资料',
    key: 'pending',
    width: 100,
    render: (r: ExternalFirm) => h('span', { class: pendingCount(r) ? 'warn-num' : 'ok-num' }, `${pendingCount(r)} 项`)
  },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    render: (r: ExternalFirm) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openMeeting(r) }, () => '会议记录')
      ])
  }
];

const demandColumns = [
  {
    title: '资料名称',
    key: 'name',
    minWidth: 200,
    render: (d: ExternalFirm['demands'][number]) =>
      h('div', {}, [h('div', {}, d.name), h('div', { class: 'sub-text' }, `截止：${d.deadline}`)])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (d: ExternalFirm['demands'][number]) =>
      h(NTag, { size: 'tiny', bordered: false, type: DEMAND_TAG[d.status] }, () => DEMAND_MAP[d.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    render: (d: ExternalFirm['demands'][number]) =>
      d.status === 'SUBMITTED'
        ? null
        : h(
            NPopconfirm,
            { onPositiveClick: () => detail.item && submitDemand(detail.item, d.id) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '提交'),
              default: () => '确认该资料需求已由外部机构提交？提交状态将同步更新。'
            }
          )
  }
];
</script>

<template>
  <AuditPage title="外部审计协同" desc="外部审计机构对接、资料需求提交、沟通会议与问题答复进度跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="(Object.keys(STATUS_MAP) as ExternalStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }))"
          style="width: 130px"
          @update:value="load"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="机构 / 编号 / 联系人"
          clearable
          style="width: 220px"
          @keyup.enter="load"
        />
        <NButton size="small" type="primary" @click="load">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="firmColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无外部审计机构" size="small" />
          </template>
        </NDataTable>
      </NSpin>
    </div>

    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.code} · ${detail.item.name}`" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
            {{ STATUS_MAP[detail.item.status] }}
          </NTag>
          <span>期间：{{ detail.item.period }}</span>
          <span>报告日期：{{ detail.item.reportDate }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>联系人</label>
            {{ detail.item.contact }}
          </div>
          <div>
            <label>联系电话</label>
            {{ detail.item.contactPhone }}
          </div>
          <div>
            <label>审计范围</label>
            {{ detail.item.scope }}
          </div>
        </div>

        <div class="d-block">
          <label>资料需求清单（{{ detail.item.demands.length }}）</label>
          <NDataTable
            class="dt"
            :columns="demandColumns"
            :data="detail.item.demands"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="r => r.id"
          >
            <template #empty>
              <NEmpty description="暂无资料需求" size="small" />
            </template>
          </NDataTable>
        </div>

        <div class="d-block">
          <label>沟通会议记录（{{ detail.item.meetings.length }}）</label>
          <div v-if="detail.item.meetings.length" class="meet-list">
            <div v-for="m in detail.item.meetings" :key="m.id" class="meet-row">
              <div class="adopt-head">
                <span class="mono">{{ m.date }}</span>
                <span>{{ m.topic }}</span>
              </div>
              <div class="sub-text">参会：{{ m.attendees }}</div>
              <div class="sub-text">{{ m.note }}</div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无会议记录" size="small" /></div>
        </div>

        <div class="d-block">
          <label>问题答复进度（{{ detail.item.questions.length }}）</label>
          <div v-if="detail.item.questions.length" class="q-list">
            <div v-for="q in detail.item.questions" :key="q.id" class="q-row">
              <div class="adopt-head">
                <span>{{ q.topic }}</span>
                <NTag size="tiny" :bordered="false" :type="QUESTION_TAG[q.status]">{{ QUESTION_MAP[q.status] }}</NTag>
              </div>
              <div class="q-track">
                <div class="q-fill" :style="{ width: `${q.progress}%` }" />
              </div>
              <div class="sub-text">截止：{{ q.deadline }} · 进度 {{ q.progress }}%</div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无待答复问题" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="meetingModal.show" preset="card" title="新增会议记录" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            会议主题
            <i>*</i>
          </label>
          <NInput v-model:value="meetingModal.topic" size="small" />
        </div>
        <div class="f-row span2">
          <label>参会人员</label>
          <NInput
            v-model:value="meetingModal.attendees"
            size="small"
            placeholder="如：审计部、财务管理中心、事务所项目组"
          />
        </div>
        <div class="f-row span2">
          <label>会议纪要</label>
          <NInput v-model:value="meetingModal.note" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="meetingModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="meetingModal.saving" @click="submitMeeting">保存</NButton>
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
  padding: 16px 20px;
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
.dt :deep(.sub-text) {
  margin-top: 2px;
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
.dt :deep(.warn-num) {
  color: var(--pv-warning);
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ok-num) {
  color: var(--pv-success);
  font-variant-numeric: tabular-nums;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
  gap: 8px;
  white-space: nowrap;
}
.warn-num {
  color: var(--pv-warning);
  font-variant-numeric: tabular-nums;
}
.ok-num {
  color: var(--pv-success);
  font-variant-numeric: tabular-nums;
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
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
  margin-top: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.meet-list,
.q-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.meet-row,
.q-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.adopt-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text);
}
.q-track {
  margin: 6px 0;
  height: 8px;
  background: rgb(var(--base-text-color) / 0.1);
  border-radius: var(--pv-radius-sm);
}
.q-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
</style>

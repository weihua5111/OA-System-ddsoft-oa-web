<script setup lang="ts">
// 20261225-chenweihua：FE-I08 问题线索管理。
// 线索登记、研判受理、转办 / 了结、转立案；状态 / 来源 / 重要程度 / 关键词筛选；分页与详情抽屉（含流转时间线）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { remediationApi } from '../api/remediation-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  CLUE_IMPORTANCE_MAP,
  CLUE_SOURCE_MAP,
  CLUE_STATUS_MAP,
  clueImportanceTagType
} from '../demo/ext/remediation-ext';
import type { Clue, ClueImportance, ClueSource } from '../demo/ext/remediation-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditClueList' });

const loading = ref(false);
const err = ref('');
const rows = ref<Clue[]>([]);
const total = ref(0);

const query = reactive({
  keyword: '',
  status: null as string | null,
  source: null as string | null,
  importance: null as string | null,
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

const statusOptions = Object.entries(CLUE_STATUS_MAP).map(([v, l]) => ({ label: l, value: v }));
const sourceOptions = Object.entries(CLUE_SOURCE_MAP).map(([v, l]) => ({ label: l, value: v }));
const importanceOptions = Object.entries(CLUE_IMPORTANCE_MAP).map(([v, l]) => ({ label: l, value: v }));

function statusTagType(s: Clue['status']): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (s === 'FILED') return 'error';
  if (s === 'CLOSED') return 'success';
  if (s === 'TRANSFERRED') return 'info';
  if (s === 'VERIFYING' || s === 'ACCEPTED') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await remediationApi.clue.page({ ...query, pageNum: query.pageNum, pageSize: query.pageSize });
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

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.source = null;
  query.importance = null;
  query.pageNum = 1;
  load();
}

// ---------------- 登记线索 ----------------

const createModal = reactive({
  show: false,
  saving: false,
  form: {
    title: '',
    source: 'AUDIT' as ClueSource,
    involvedUnit: '',
    involvedPerson: '',
    category: '',
    amount: 0,
    importance: 'NORMAL' as ClueImportance
  }
});

function openCreate(): void {
  createModal.form = {
    title: '',
    source: 'AUDIT',
    involvedUnit: '',
    involvedPerson: '',
    category: '',
    amount: 0,
    importance: 'NORMAL'
  };
  createModal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!createModal.form.title.trim()) {
    toastError('请填写线索标题');
    return;
  }
  if (createModal.form.amount === null || createModal.form.amount === undefined || Number.isNaN(Number(createModal.form.amount))) {
    toastError('涉及金额必须为不小于 0 的数字（万元）');
    return;
  }
  createModal.saving = true;
  try {
    await remediationApi.clue.create(createModal.form);
    toastOk('线索已登记');
    createModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    createModal.saving = false;
  }
}

// ---------------- 受理 / 转办 / 了结 / 转立案 ----------------

const detail = reactive({ show: false, item: null as Clue | null });

function openDetail(item: Clue): void {
  detail.item = item;
  detail.show = true;
}

const acceptModal = reactive({ show: false, saving: false, id: '', handler: '', handlerDept: '' });

function openAccept(item: Clue): void {
  acceptModal.id = item.id;
  acceptModal.handler = '';
  acceptModal.handlerDept = '';
  acceptModal.show = true;
}

async function submitAccept(): Promise<void> {
  if (!acceptModal.handler.trim()) {
    toastError('请填写承办人');
    return;
  }
  acceptModal.saving = true;
  try {
    await remediationApi.clue.accept(acceptModal.id, acceptModal.handler, acceptModal.handlerDept);
    toastOk('线索已受理');
    acceptModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    acceptModal.saving = false;
  }
}

const opinionModal = reactive({
  show: false,
  saving: false,
  id: '',
  mode: 'transfer' as 'transfer' | 'close',
  opinion: ''
});

function openOpinion(item: Clue, mode: 'transfer' | 'close'): void {
  opinionModal.id = item.id;
  opinionModal.mode = mode;
  opinionModal.opinion = '';
  opinionModal.show = true;
}

async function submitOpinion(): Promise<void> {
  if (!opinionModal.opinion.trim()) {
    toastError('请填写意见');
    return;
  }
  opinionModal.saving = true;
  try {
    if (opinionModal.mode === 'transfer') {
      await remediationApi.clue.transfer(opinionModal.id, opinionModal.opinion);
      toastOk('线索已转办');
    } else {
      await remediationApi.clue.close(opinionModal.id, opinionModal.opinion);
      toastOk('线索已了结');
    }
    opinionModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    opinionModal.saving = false;
  }
}

async function toCase(item: Clue): Promise<void> {
  try {
    await remediationApi.clue.toCase(item.id);
    toastOk('线索已转立案');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '线索编号', key: 'id', width: 110, render: (item: Clue) => h('span', { class: 'mono' }, item.id) },
  { title: '线索标题', key: 'title', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '来源', key: 'source', width: 100, render: (item: Clue) => CLUE_SOURCE_MAP[item.source] },
  {
    title: '涉及单位 / 人员',
    key: 'involved',
    minWidth: 150,
    render: (item: Clue) =>
      h('div', [h('div', { class: 'ellipsis' }, item.involvedUnit), h('div', { class: 'sub-text' }, item.involvedPerson)])
  },
  { title: '类别', key: 'category', width: 110, ellipsis: { tooltip: true } },
  { title: '金额(万元)', key: 'amount', width: 90, render: (item: Clue) => h('span', { class: 'num' }, item.amount.toFixed(1)) },
  { title: '受理日期', key: 'acceptDate', width: 100, render: (item: Clue) => h('span', { class: 'mono' }, item.acceptDate) },
  {
    title: '重要程度',
    key: 'importance',
    width: 90,
    render: (item: Clue) =>
      h(NTag, { size: 'tiny', bordered: false, type: clueImportanceTagType(item.importance) }, () => CLUE_IMPORTANCE_MAP[item.importance])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (item: Clue) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(item.status) }, () => CLUE_STATUS_MAP[item.status])
  },
  { title: '承办人', key: 'handler', width: 100, render: (item: Clue) => item.handler || '-' },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    render: (item: Clue) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        item.status === 'PENDING'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAccept(item) }, () => '受理')
          : null,
        item.status === 'ACCEPTED' || item.status === 'VERIFYING'
          ? h(
              NButton,
              { text: true, type: 'warning', size: 'tiny', onClick: () => openOpinion(item, 'transfer') },
              () => '转办'
            )
          : null,
        item.status === 'ACCEPTED' || item.status === 'VERIFYING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => toCase(item) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '转立案'),
                default: () => '确认将该线索转为正式立案？转立案后线索进入案件办理流程，不可撤回。'
              }
            )
          : null,
        item.status !== 'CLOSED' && item.status !== 'FILED'
          ? h(
              NButton,
              { text: true, type: 'success', size: 'tiny', onClick: () => openOpinion(item, 'close') },
              () => '了结'
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="问题线索管理" desc="审计发现、举报转办、巡察移交、专项检查与大数据筛查线索的受理、核查与处置跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 标题 / 涉及单位 / 人员"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="办理状态"
          clearable
          :options="statusOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.source"
          size="small"
          placeholder="线索来源"
          clearable
          :options="sourceOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.importance"
          size="small"
          placeholder="重要程度"
          clearable
          :options="importanceOptions"
          style="width: 110px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记线索</NButton>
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
          :row-key="(item: Clue) => item.id"
        >
          <template #empty>
            <NEmpty description="暂无问题线索" size="small" />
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

    <!-- 登记线索 -->
    <NModal v-model:show="createModal.show" preset="card" title="登记问题线索" :style="{ width: '640px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            线索标题
            <i>*</i>
          </label>
          <NInput v-model:value="createModal.form.title" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>线索来源</label>
          <NSelect v-model:value="createModal.form.source" size="small" :options="sourceOptions" />
        </div>
        <div class="f-row">
          <label>重要程度</label>
          <NSelect v-model:value="createModal.form.importance" size="small" :options="importanceOptions" />
        </div>
        <div class="f-row">
          <label>涉及单位</label>
          <NInput v-model:value="createModal.form.involvedUnit" size="small" />
        </div>
        <div class="f-row">
          <label>涉及人员</label>
          <NInput v-model:value="createModal.form.involvedPerson" size="small" />
        </div>
        <div class="f-row">
          <label>线索类别</label>
          <NInput v-model:value="createModal.form.category" size="small" />
        </div>
        <div class="f-row">
          <label>涉及金额(万元)</label>
          <NInputNumber
            v-model:value="createModal.form.amount"
            size="small"
            :min="0"
            :precision="2"
            placeholder="0.00"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="createModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="createModal.saving" @click="submitCreate">登记</NButton>
        </div>
      </template>
    </NModal>

    <!-- 受理 -->
    <NModal v-model:show="acceptModal.show" preset="card" title="研判受理" :style="{ width: '520px' }">
      <div class="form-grid">
        <div class="f-row">
          <label>
            承办人
            <i>*</i>
          </label>
          <NInput v-model:value="acceptModal.handler" size="small" />
        </div>
        <div class="f-row">
          <label>承办部门</label>
          <NInput v-model:value="acceptModal.handlerDept" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="acceptModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="acceptModal.saving" @click="submitAccept">受理</NButton>
        </div>
      </template>
    </NModal>

    <!-- 转办 / 了结意见 -->
    <NModal
      v-model:show="opinionModal.show"
      preset="card"
      :title="opinionModal.mode === 'transfer' ? '线索转办' : '线索了结'"
      :style="{ width: '520px' }"
    >
      <div class="f-row block">
        <label>
          意见
          <i>*</i>
        </label>
        <NInput
          v-model:value="opinionModal.opinion"
          type="textarea"
          size="small"
          :rows="3"
          :placeholder="opinionModal.mode === 'transfer' ? '转办去向与转办理由' : '了结依据与核查结论'"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="opinionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="opinionModal.saving" @click="submitOpinion">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="580" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ CLUE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="clueImportanceTagType(detail.item.importance)">
              {{ CLUE_IMPORTANCE_MAP[detail.item.importance] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>线索来源</label>
            {{ CLUE_SOURCE_MAP[detail.item.source] }}
          </div>
          <div>
            <label>线索类别</label>
            {{ detail.item.category }}
          </div>
          <div>
            <label>涉及金额(万元)</label>
            {{ detail.item.amount.toFixed(1) }}
          </div>
          <div>
            <label>涉及单位</label>
            {{ detail.item.involvedUnit }}
          </div>
          <div>
            <label>涉及人员</label>
            {{ detail.item.involvedPerson }}
          </div>
          <div>
            <label>受理日期</label>
            {{ detail.item.acceptDate }}
          </div>
          <div>
            <label>承办人</label>
            {{ detail.item.handler || '-' }}
          </div>
          <div>
            <label>承办部门</label>
            {{ detail.item.handlerDept || '-' }}
          </div>
        </div>

        <div class="d-block">
          <label>办理意见</label>
          <p>{{ detail.item.opinion || '暂无办理意见' }}</p>
        </div>

        <div class="d-block">
          <label>流转时间线</label>
          <div class="timeline">
            <div v-for="(t, i) in detail.item.timeline" :key="i" class="tl-item">
              <span class="tl-dot" />
              <div class="tl-body">
                <div class="tl-action">{{ t.action }}</div>
                <div class="tl-meta">{{ t.date }} · {{ t.operator }}</div>
              </div>
            </div>
            <div v-if="!detail.item.timeline.length"><NEmpty description="暂无流转记录" size="small" /></div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  max-width: 190px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row.block {
  grid-template-columns: 104px minmax(0, 1fr);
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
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
.tl-item {
  display: flex;
  gap: 10px;
}
.tl-dot {
  flex: 0 0 8px;
  width: 8px;
  height: 8px;
  margin-top: 4px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.tl-body {
  min-width: 0;
}
.tl-action {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.tl-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
</style>

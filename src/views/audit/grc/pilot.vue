<script setup lang="ts">
// 20261225-chenweihua：FE-W31-10 GRC 试点管理。
// 试点项目列表（阶段 / 状态 + 分页）+ 阶段时间线 + 试点成果与推广建议 + 详情抽屉 + 新增试点弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { grcArchExtendApi } from '../api/grc-arch-extend-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { PilotProject, PilotStage, PilotStatus } from '../demo/ext/grc-arch-extend';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  PILOT_STAGE_MAP,
  PILOT_STAGE_OPTIONS,
  PILOT_STATUS_MAP,
  PILOT_STATUS_OPTIONS
} from '../demo/ext/grc-arch-extend';

defineOptions({ name: 'AuditGrcPilot' });

const loading = ref(false);
const err = ref('');
const rows = ref<PilotProject[]>([]);
const total = ref(0);

const query = reactive({
  stage: null as PilotStage | null,
  status: null as PilotStatus | null,
  keyword: '',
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

const stageTag: Record<PilotStage, 'warning' | 'info' | 'success' | 'default'> = {
  PREPARING: 'warning',
  TRYING: 'info',
  EXTENDING: 'success',
  DONE: 'default'
};
const statusTag: Record<PilotStatus, 'info' | 'warning' | 'success'> = {
  ONGOING: 'info',
  PAUSED: 'warning',
  DONE: 'success'
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchExtendApi.pilot.page({
      stage: query.stage || undefined,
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

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.stage = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<PilotProject | null>(null);

async function openDetail(item: PilotProject): Promise<void> {
  try {
    detail.value = await grcArchExtendApi.pilot.detail(item.id);
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增试点 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', pilotUnit: '', scope: '' }
});

function openCreate(): void {
  modal.form = { name: '', pilotUnit: '', scope: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写试点名称');
    return;
  }
  if (!modal.form.pilotUnit.trim()) {
    toastError('请填写试点单位');
    return;
  }
  modal.saving = true;
  try {
    await grcArchExtendApi.pilot.create({
      name: modal.form.name.trim(),
      pilotUnit: modal.form.pilotUnit.trim(),
      scope: modal.form.scope.trim()
    });
    toastOk('试点项目已立项');
    modal.show = false;
    search();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 80, render: (item: PilotProject) => h('span', { class: 'mono' }, item.code) },
  {
    title: '试点项目',
    key: 'name',
    minWidth: 180,
    render: (item: PilotProject) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.name)
  },
  { title: '试点单位', key: 'pilotUnit', width: 140 },
  {
    title: '试点范围',
    key: 'scope',
    minWidth: 160,
    render: (item: PilotProject) => h('span', { class: 'ellipsis', title: item.scope }, item.scope)
  },
  {
    title: '阶段',
    key: 'stage',
    width: 110,
    render: (item: PilotProject) =>
      h(NTag, { size: 'small', bordered: false, type: stageTag[item.stage] }, () => PILOT_STAGE_MAP[item.stage])
  },
  {
    title: '进度',
    key: 'progress',
    width: 130,
    render: (item: PilotProject) =>
      h('div', { class: 'prog-row' }, [
        h('div', { class: 'prog-bar' }, [h('span', { class: 'prog-fill', style: { width: `${item.progress}%` } })]),
        h('span', { class: 'num' }, `${item.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: PilotProject) =>
      h(NTag, { size: 'small', bordered: false, type: statusTag[item.status] }, () => PILOT_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (item: PilotProject) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="GRC 试点管理" desc="GRC 机制与工具试点项目阶段进展、试点成果与推广建议跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.stage"
          size="small"
          placeholder="阶段"
          clearable
          :options="PILOT_STAGE_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="PILOT_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目 / 试点单位"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增试点</NButton>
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
          :scroll-x="1000"
          :row-key="(r: PilotProject) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无试点项目" size="small" />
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

    <NDrawer v-model:show="detailShow" :width="620" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="stageTag[detail.stage]">
              {{ PILOT_STAGE_MAP[detail.stage] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTag[detail.status]">
              {{ PILOT_STATUS_MAP[detail.status] }}
            </NTag>
            <span>试点单位 {{ detail.pilotUnit }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>试点范围</label>
          <p>{{ detail.scope || '—' }}</p>
        </div>

        <div class="d-block">
          <label>阶段时间线</label>
          <div class="timeline">
            <div v-for="node in detail.timeline" :key="node.date + node.stage" class="tl-node">
              <div class="tl-date">{{ node.date }}</div>
              <div class="tl-body">
                <div class="tl-title">{{ node.stage }}</div>
                <div class="tl-note">{{ node.note }}</div>
              </div>
            </div>
          </div>
          <NEmpty v-if="!detail.timeline.length" description="暂无阶段时间线" size="small" />
        </div>

        <div class="d-block">
          <label>试点成果</label>
          <p>{{ detail.result || '试点进行中，成果待沉淀。' }}</p>
        </div>
        <div class="d-block">
          <label>推广建议</label>
          <p>{{ detail.recommendation || '待试点验收后形成推广建议。' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '520px' }" title="新增试点项目">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            试点名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>
            试点单位
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.pilotUnit" size="small" placeholder="如：财务共享中心" />
        </div>
        <div class="f-row span2">
          <label>试点范围</label>
          <NInput v-model:value="modal.form.scope" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">立项</NButton>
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
.ellipsis {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.prog-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.prog-bar {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.prog-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.6;
  white-space: pre-wrap;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tl-node {
  display: flex;
  gap: 16px;
}
.tl-date {
  flex: 0 0 92px;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-body {
  flex: 1;
  min-width: 0;
  padding-left: 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.tl-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-note {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.6;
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

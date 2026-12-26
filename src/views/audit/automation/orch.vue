<script setup lang="ts">
// 20261225-chenweihua：FE-W17-07 自动化编排。
// 编排流程卡片 / 列表（触发方式、步骤数、最近执行、成功率、状态）；选中流程查看步骤时间线与执行记录；
// 执行、启用 / 停用内存操作；执行记录状态筛选与分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { procCoreApi } from '../api/proc-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { OrchExec, OrchFlow, OrchStatus } from '../demo/ext/proc-core';

defineOptions({ name: 'AuditProcOrch' });

const STATUS_MAP: Record<OrchStatus, string> = { ENABLED: '已启用', DISABLED: '已停用' };
const STATUS_TAG: Record<OrchStatus, 'success' | 'default'> = { ENABLED: 'success', DISABLED: 'default' };
const EXEC_TAG: Record<string, 'success' | 'error' | 'warning'> = {
  成功: 'success',
  失败: 'error',
  部分成功: 'warning'
};

const loading = ref(false);
const err = ref('');
const flows = ref<OrchFlow[]>([]);

const query = reactive({ status: null as string | null, keyword: '', pageNum: 1, pageSize: 8 });

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return flows.value.filter(f => {
    if (query.status && f.status !== query.status) return false;
    if (text && !f.name.toLowerCase().includes(text) && !f.owner.toLowerCase().includes(text)) return false;
    return true;
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const stats = computed(() => ({
  total: flows.value.length,
  enabled: flows.value.filter(f => f.status === 'ENABLED').length,
  avg: flows.value.length
    ? Math.round((flows.value.reduce((s, f) => s + f.successRate, 0) / flows.value.length) * 10) / 10
    : 0
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    flows.value = await procCoreApi.orch.list({ status: query.status, keyword: query.keyword.trim() });
  } catch (e) {
    err.value = errText(e);
    flows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态操作轨迹（模块级响应式，会话内保留）
type OrchTrail = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, OrchTrail[]>>({});
function ensureTrail(f: OrchFlow): OrchTrail[] {
  if (!trailMap[f.id]) {
    trailMap[f.id] = [
      { at: f.lastRun || '—', action: `流程当前状态：${STATUS_MAP[f.status]}`, operator: f.owner || '流程责任人' }
    ];
  }
  return trailMap[f.id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  trailMap[id].unshift({ at: nowText(), action, operator: '自动化管理员（演示）', note });
}

const detail = reactive({
  show: false,
  flow: null as OrchFlow | null,
  execStatus: null as string | null,
  execPage: 1,
  execPageSize: 5
});

async function refreshDetail(f: OrchFlow): Promise<void> {
  if (detail.show && detail.flow && detail.flow.id === f.id) {
    detail.flow = await procCoreApi.orch.get(f.id);
    ensureTrail(detail.flow);
  }
}

async function runFlow(f: OrchFlow): Promise<void> {
  try {
    await procCoreApi.orch.run(f.id);
    pushTrail(f.id, '手动执行流程', `触发方式：${f.trigger}`);
    toastOk('编排流程已执行，执行记录已更新');
    await load();
    await refreshDetail(f);
  } catch (e) {
    toastError(e);
  }
}

async function toggleFlow(f: OrchFlow): Promise<void> {
  const next: OrchStatus = f.status === 'ENABLED' ? 'DISABLED' : 'ENABLED';
  const prev = STATUS_MAP[f.status];
  try {
    await procCoreApi.orch.toggle(f.id, next);
    pushTrail(f.id, '启停流转', `${prev} → ${STATUS_MAP[next]}`);
    toastOk(next === 'ENABLED' ? '流程已启用，轨迹已记录' : '流程已停用，轨迹已记录');
    await load();
    await refreshDetail(f);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉（步骤时间线 + 执行记录） ----------------

const execFiltered = computed<OrchExec[]>(() => {
  if (!detail.flow) return [];
  const list = detail.flow.executions.filter(e => !detail.execStatus || e.status === detail.execStatus);
  const start = (detail.execPage - 1) * detail.execPageSize;
  return list.slice(start, start + detail.execPageSize);
});
const execPageCount = computed(() => {
  if (!detail.flow) return 1;
  const list = detail.flow.executions.filter(e => !detail.execStatus || e.status === detail.execStatus);
  return Math.max(1, Math.ceil(list.length / detail.execPageSize));
});

async function openDetail(f: OrchFlow): Promise<void> {
  try {
    detail.flow = await procCoreApi.orch.get(f.id);
    ensureTrail(detail.flow);
    detail.execStatus = null;
    detail.execPage = 1;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const flowColumns = [
  {
    title: '编排流程',
    key: 'name',
    minWidth: 200,
    render: (f: OrchFlow) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', onClick: () => openDetail(f) }, () => f.name),
        h('div', { class: 'sub-text' }, `编号 ${f.id} · 责任人 ${f.owner}`)
      ])
  },
  { title: '触发方式', key: 'trigger', width: 160 },
  {
    title: '步骤数',
    key: 'stepCount',
    width: 90,
    render: (f: OrchFlow) => h('span', { class: 'num' }, String(f.stepCount))
  },
  {
    title: '最近执行',
    key: 'lastRun',
    width: 150,
    render: (f: OrchFlow) => h('span', { class: 'sub-text' }, f.lastRun)
  },
  {
    title: '成功率',
    key: 'successRate',
    width: 150,
    render: (f: OrchFlow) =>
      h('div', { class: 'ratio' }, [
        h('div', { class: 'ratio-track' }, [h('div', { class: 'ratio-fill', style: { width: `${f.successRate}%` } })]),
        h('span', { class: 'num' }, `${f.successRate}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (f: OrchFlow) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[f.status] }, () => STATUS_MAP[f.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 190,
    render: (f: OrchFlow) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(f) }, () => '详情'),
        h(
          NPopconfirm,
          { onPositiveClick: () => runFlow(f) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'success',
                  size: 'tiny',
                  disabled: f.status !== 'ENABLED'
                },
                () => '执行'
              ),
            default: () => `确认立即执行编排流程「${f.name}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggleFlow(f) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'warning', size: 'tiny' }, () =>
                f.status === 'ENABLED' ? '停用' : '启用'
              ),
            default: () =>
              f.status === 'ENABLED'
                ? `确认停用流程「${f.name}」？停用后定时与事件触发将暂停。`
                : `确认启用流程「${f.name}」？启用后恢复触发执行。`
          }
        )
      ])
  }
];

const execColumns = [
  { title: '执行时间', key: 'time', minWidth: 140, render: (e: OrchExec) => h('span', { class: 'sub-text' }, e.time) },
  { title: '触发', key: 'trigger', width: 100 },
  {
    title: '结果',
    key: 'status',
    width: 90,
    render: (e: OrchExec) => h(NTag, { size: 'tiny', bordered: false, type: EXEC_TAG[e.status] }, () => e.status)
  },
  {
    title: '耗时',
    key: 'durationMin',
    width: 80,
    render: (e: OrchExec) => h('span', { class: 'num' }, `${e.durationMin} 分钟`)
  },
  { title: '案例', key: 'cases', width: 80, render: (e: OrchExec) => h('span', { class: 'num' }, String(e.cases)) }
];
</script>

<template>
  <AuditPage title="自动化编排" desc="跨机器人 / 智能体 / 连接器的流程编排：步骤时间线、执行记录与启停管理">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="
            (
              [
                ['ENABLED', '已启用'],
                ['DISABLED', '已停用']
              ] as const
            ).map(([v, l]) => ({ label: l, value: v }))
          "
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="流程 / 责任人"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
      </div>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">编排流程</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.enabled }}</span>
        <span class="kpi-label">已启用</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-num">{{ stats.avg }}%</span>
        <span class="kpi-label">平均成功率</span>
      </div>
    </div>

    <PanelCard title="编排流程列表" :extra="`共 ${filtered.length} 条`">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="flowColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(f: OrchFlow) => f.id"
        >
          <template #empty>
            <NEmpty description="暂无编排流程" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load)">上一页</NButton>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load)">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.flow" :title="detail.flow.name" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.flow.status]">
            {{ STATUS_MAP[detail.flow.status] }}
          </NTag>
          <span>{{ detail.flow.trigger }}</span>
          <span>步骤 {{ detail.flow.stepCount }}</span>
          <span>成功率 {{ detail.flow.successRate }}%</span>
        </div>

        <div class="d-block">
          <label>步骤时间线</label>
          <div class="timeline">
            <div v-for="(s, i) in detail.flow.steps" :key="s.name" class="tl-row">
              <div class="tl-dot" :class="`st-${s.status}`" />
              <div class="tl-body">
                <div class="tl-head">
                  <span class="tl-name">{{ s.name }}</span>
                  <NTag size="tiny" :bordered="false" :type="EXEC_TAG[s.status] || 'default'">{{ s.status }}</NTag>
                  <span v-if="s.durationMin" class="num">{{ s.durationMin }} 分钟</span>
                </div>
                <div class="tl-owner">责任节点：{{ s.owner }}</div>
              </div>
              <div v-if="i < detail.flow.steps.length - 1" class="tl-line" />
            </div>
            <NEmpty v-if="!detail.flow.steps.length" description="暂无步骤" size="small" />
          </div>
        </div>

        <div class="d-block">
          <div class="exec-head">
            <label>执行记录</label>
            <NSelect
              v-model:value="detail.execStatus"
              size="small"
              placeholder="执行结果"
              clearable
              :options="(['成功', '部分成功', '失败'] as const).map(s => ({ label: s, value: s }))"
              style="width: 120px"
              @update:value="detail.execPage = 1"
            />
          </div>
          <NDataTable
            class="dt exec-dt"
            :columns="execColumns"
            :data="execFiltered"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(e: OrchExec) => `${e.time}-${e.trigger}`"
          >
            <template #empty>
              <NEmpty description="暂无执行记录" size="small" />
            </template>
          </NDataTable>
          <div class="exec-pager">
            <NButton size="tiny" :disabled="detail.execPage <= 1" @click="detail.execPage -= 1">上一页</NButton>
            <span class="pager-cur">{{ detail.execPage }} / {{ execPageCount }}</span>
            <NButton size="tiny" :disabled="detail.execPage >= execPageCount" @click="detail.execPage += 1">
              下一页
            </NButton>
          </div>
        </div>

        <div class="d-block">
          <label>操作轨迹（{{ trailMap[detail.flow.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[detail.flow.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.flow.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无操作轨迹" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ratio) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.ratio-track) {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.ratio-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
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
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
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
.timeline {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.tl-row {
  display: flex;
  gap: 12px;
  position: relative;
  padding-bottom: 12px;
}
.tl-dot {
  flex: 0 0 10px;
  width: 10px;
  height: 10px;
  margin-top: 4px;
  border-radius: 50%;
  background: var(--pv-muted);
}
.tl-dot.st-成功 {
  background: var(--pv-success);
}
.tl-dot.st-失败 {
  background: var(--pv-error);
}
.tl-dot.st-运行中 {
  background: var(--pv-primary);
}
.tl-body {
  flex: 1 1 auto;
  min-width: 0;
}
.tl-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.tl-name {
  color: var(--pv-text);
  font-weight: 600;
}
.tl-owner {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.exec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.exec-head label {
  color: var(--pv-muted);
  font-size: 12px;
}
.exec-dt :deep(.n-data-table-th),
.exec-dt :deep(.n-data-table-td) {
  padding: 8px;
}
.exec-pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-cur {
  font-variant-numeric: tabular-nums;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
</style>

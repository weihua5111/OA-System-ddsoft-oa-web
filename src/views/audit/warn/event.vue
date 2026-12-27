<script setup lang="ts">
// 20261225-chenweihua：FE-W28-02 预警事件列表与处置。
// 级别 / 状态筛选 + 关键词 + 分页；确认 / 忽略 / 合并 / 标记误报（弹窗填意见，合并选目标）；
// 详情抽屉含指标快照与趋势小图；互链预警工单、预警规则配置。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { warnOpsApi } from '../api/warn-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { WarnEvent, WarnEventStatus, WarnTicket } from '../demo/ext/warn-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWarnEvent' });

const router = useRouter();

const LEVEL_MAP: Record<string, string> = { CRITICAL: '严重', HIGH: '高', MEDIUM: '中', LOW: '低' };
const LEVEL_OPTIONS = Object.entries(LEVEL_MAP).map(([value, label]) => ({ label, value }));
const STATUS_MAP: Record<WarnEventStatus, string> = {
  NEW: '待确认',
  CONFIRMED: '已确认',
  IGNORED: '已忽略',
  MERGED: '已合并',
  FALSE: '误报'
};
const STATUS_OPTIONS = Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }));

function levelTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'CRITICAL') return 'error';
  if (level === 'HIGH') return 'warning';
  if (level === 'MEDIUM') return 'info';
  return 'default';
}

function statusTagType(status: string): 'warning' | 'success' | 'default' | 'info' | 'error' {
  if (status === 'NEW') return 'warning';
  if (status === 'CONFIRMED') return 'success';
  if (status === 'IGNORED') return 'default';
  if (status === 'MERGED') return 'info';
  return 'error';
}

const loading = ref(false);
const err = ref('');
const rows = ref<WarnEvent[]>([]);
const total = ref(0);
const stats = reactive({ new: 0, confirmed: 0, closed: 0, urgent: 0 });

const query = reactive({
  keyword: '',
  level: null as string | null,
  status: null as string | null,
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

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await warnOpsApi.event.page({
      keyword: query.keyword.trim() || undefined,
      level: query.level || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    const all = await warnOpsApi.event.page({ pageNum: 1, pageSize: 500 });
    const list = all.rows || [];
    stats.new = list.filter(e => e.status === 'NEW').length;
    stats.confirmed = list.filter(e => e.status === 'CONFIRMED').length;
    stats.closed = list.filter(e => ['IGNORED', 'MERGED', 'FALSE'].includes(e.status)).length;
    stats.urgent = list.filter(e => ['CRITICAL', 'HIGH'].includes(e.level)).length;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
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
  query.keyword = '';
  query.level = null;
  query.status = null;
  query.pageNum = 1;
  load();
}

// ---------------- 处置弹窗 ----------------

const actionModal = reactive({
  show: false,
  mode: '' as 'confirm' | 'ignore' | 'merge' | 'false',
  id: '',
  targetId: null as string | null,
  opinion: '',
  saving: false
});

const actionLabel: Record<string, string> = {
  confirm: '确认事件',
  ignore: '忽略事件',
  merge: '合并事件',
  false: '标记误报'
};

const mergeTargets = computed(() =>
  rows.value.filter(e => e.id !== actionModal.id && e.status !== 'MERGED' && e.status !== 'FALSE')
);

function openAction(mode: 'confirm' | 'ignore' | 'merge' | 'false', ev: WarnEvent): void {
  actionModal.mode = mode;
  actionModal.id = ev.id;
  actionModal.targetId = null;
  actionModal.opinion = '';
  actionModal.show = true;
}

async function submitAction(): Promise<void> {
  if (!kw(actionModal.opinion)) {
    toastError('请填写处置意见');
    return;
  }
  if (actionModal.mode === 'merge' && !actionModal.targetId) {
    toastError('请选择合并目标事件');
    return;
  }
  actionModal.saving = true;
  try {
    if (actionModal.mode === 'confirm') await warnOpsApi.event.confirm(actionModal.id, actionModal.opinion);
    else if (actionModal.mode === 'ignore') await warnOpsApi.event.ignore(actionModal.id, actionModal.opinion);
    else if (actionModal.mode === 'merge')
      await warnOpsApi.event.merge(actionModal.id, actionModal.targetId || '', actionModal.opinion);
    else await warnOpsApi.event.false(actionModal.id, actionModal.opinion);
    toastOk('处置已提交');
    actionModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    actionModal.saving = false;
  }
}

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, event: null as WarnEvent | null, ticket: null as WarnTicket | null });
const detailLoading = ref(false);

async function openDetail(ev: WarnEvent): Promise<void> {
  detailLoading.value = true;
  try {
    const res = await warnOpsApi.event.detail(ev.id);
    detail.event = res.event;
    detail.ticket = res.ticket;
    detail.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 按当前筛选导出预警事件（最多 500 条） */
async function exportEvents(): Promise<void> {
  try {
    const page = await warnOpsApi.event.page({
      keyword: query.keyword.trim() || undefined,
      level: query.level || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的事件');
      return;
    }
    const header = [
      '事件编号',
      '指标',
      '预警对象',
      '责任部门',
      '级别',
      '当前值',
      '阈值',
      '单位',
      '超限幅度(%)',
      '状态',
      '首次触发',
      '最近触发',
      '处置意见'
    ];
    const lines = [
      header.map(csvCell).join(','),
      ...list.map(e =>
        [
          e.code,
          e.indicatorName,
          e.objectName,
          e.orgName,
          LEVEL_MAP[e.level] || e.level,
          e.currentValue,
          e.threshold,
          e.unit,
          e.exceedRatio,
          STATUS_MAP[e.status],
          e.firstAt,
          e.lastAt,
          e.opinion || ''
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `预警事件清单-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 条预警事件`);
  } catch (e) {
    toastError(e);
  }
}

const trendPoints = computed(() => {
  const trend = detail.event?.trend || [];
  if (trend.length < 2) return { points: '', labels: [], max: 0, min: 0 };
  const max = Math.max(...trend);
  const min = Math.min(...trend);
  const span = max - min || 1;
  const w = 260;
  const chartH = 80;
  const pad = 8;
  const points = trend
    .map((v, i) => {
      const x = pad + (i * (w - pad * 2)) / (trend.length - 1);
      const y = chartH - pad - ((v - min) / span) * (chartH - pad * 2);
      return `${x},${y}`;
    })
    .join(' ');
  return { points, labels: trend, max, min };
});

function goTicket(): void {
  detail.show = false;
  router.push('/audit/warn/ticket');
}

function goRule(): void {
  detail.show = false;
  router.push('/audit/warn/rule');
}

const eventColumns = [
  { title: '编号', key: 'code', width: 128, render: (r: WarnEvent) => h('span', { class: 'mono' }, r.code) },
  {
    title: '预警对象',
    key: 'indicatorName',
    minWidth: 200,
    render: (r: WarnEvent) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.indicatorName),
        h('div', { class: 'sub-text' }, `${r.orgName} · ${r.objectName}`)
      ])
  },
  {
    title: '级别',
    key: 'level',
    width: 80,
    render: (r: WarnEvent) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTagType(r.level) }, () => LEVEL_MAP[r.level])
  },
  {
    title: '当前值 / 阈值',
    key: 'currentValue',
    width: 130,
    render: (r: WarnEvent) => h('span', { class: 'num' }, `${r.currentValue} / ${r.threshold} ${r.unit}`)
  },
  {
    title: '超限幅度',
    key: 'exceedRatio',
    width: 90,
    render: (r: WarnEvent) => h('span', { class: ['num', { over: r.exceedRatio > 0 }] }, `+${r.exceedRatio}%`)
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: WarnEvent) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '最近触发',
    key: 'lastAt',
    width: 130,
    render: (r: WarnEvent) => h('span', { class: 'sub-text' }, r.lastAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    render: (r: WarnEvent) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.status === 'NEW') {
        btns.push(
          h(
            NButton,
            { text: true, type: 'primary', size: 'tiny', onClick: () => openAction('confirm', r) },
            () => '确认'
          ),
          h(
            NButton,
            { text: true, type: 'warning', size: 'tiny', onClick: () => openAction('ignore', r) },
            () => '忽略'
          )
        );
      }
      if (r.status === 'NEW' || r.status === 'CONFIRMED') {
        btns.push(
          h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openAction('merge', r) }, () => '合并')
        );
      }
      if (r.status === 'NEW') {
        btns.push(
          h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openAction('false', r) }, () => '误报')
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage title="预警事件" desc="指标阈值触发的预警事件清单：分级、当前值与阈值对比、超限幅度及处置流转">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 指标 / 对象 / 责任部门"
          clearable
          class="f-kw"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="级别"
          clearable
          class="f-level"
          :options="LEVEL_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-status"
          :options="STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportEvents">导出 CSV</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.new }}</span>
        <span class="stat-label">待确认</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.confirmed }}</span>
        <span class="stat-label">已确认</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.closed }}</span>
        <span class="stat-label">已关闭 / 合并 / 误报</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.urgent }}</span>
        <span class="stat-label">严重 / 高风险</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="eventColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: WarnEvent) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无预警事件" size="small" />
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

    <!-- 处置弹窗 -->
    <NModal v-model:show="actionModal.show" preset="card" class="action-modal" :title="actionLabel[actionModal.mode]">
      <div class="form-block">
        <label v-if="actionModal.mode === 'merge'">合并目标事件</label>
        <NSelect
          v-if="actionModal.mode === 'merge'"
          v-model:value="actionModal.targetId"
          size="small"
          placeholder="选择合并到的目标事件"
          :options="mergeTargets.map(t => ({ label: `${t.code} · ${t.indicatorName}`, value: t.id }))"
        />
        <label>处置意见</label>
        <NInput
          v-model:value="actionModal.opinion"
          type="textarea"
          size="small"
          :rows="3"
          :placeholder="actionModal.mode === 'false' ? '说明判定为误报的依据' : '说明核实结论或处置原因'"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="actionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="actionModal.saving" @click="submitAction">提交</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.event" closable>
        <NSpin :show="detailLoading">
          <div class="d-head">
            <div class="d-name">{{ detail.event.indicatorName }}</div>
            <div class="d-meta">
              <NTag size="small" :bordered="false" :type="levelTagType(detail.event.level)">
                {{ LEVEL_MAP[detail.event.level] }}
              </NTag>
              <NTag size="small" :bordered="false" :type="statusTagType(detail.event.status)">
                {{ STATUS_MAP[detail.event.status] }}
              </NTag>
              <span>编号 {{ detail.event.code }}</span>
            </div>
          </div>

          <div class="d-grid">
            <div>
              <label>预警对象</label>
              {{ detail.event.objectName }}
            </div>
            <div>
              <label>责任部门</label>
              {{ detail.event.orgName }}
            </div>
            <div>
              <label>责任人</label>
              {{ detail.event.ownerName }}
            </div>
            <div>
              <label>当前值</label>
              {{ detail.event.currentValue }} {{ detail.event.unit }}
            </div>
            <div>
              <label>阈值</label>
              {{ detail.event.threshold }} {{ detail.event.unit }}
            </div>
            <div>
              <label>超限幅度</label>
              +{{ detail.event.exceedRatio }}%
            </div>
          </div>

          <div class="d-block">
            <label>近 7 期趋势</label>
            <svg viewBox="0 0 260 80" class="trend">
              <polyline :points="trendPoints.points" class="trend-line" />
              <circle
                v-for="(v, i) in trendPoints.labels"
                :key="i"
                :cx="20 + (i * 220) / Math.max(1, trendPoints.labels.length - 1)"
                :cy="72 - ((v - trendPoints.min) / Math.max(1, trendPoints.max - trendPoints.min)) * 64"
                r="2.5"
                class="trend-dot"
              />
            </svg>
          </div>

          <div class="d-block">
            <label>指标快照</label>
            <p>
              规则编号 {{ detail.event.ruleCode }}；首次触发 {{ detail.event.firstAt }}；最近触发
              {{ detail.event.lastAt }}。
            </p>
          </div>
          <div v-if="detail.event.opinion" class="d-block">
            <label>处置意见</label>
            <p>{{ detail.event.opinion }}</p>
          </div>

          <div class="d-links">
            <NButton size="small" type="primary" @click="goTicket">查看关联工单</NButton>
            <NButton size="small" @click="goRule">预警规则配置</NButton>
          </div>
        </NSpin>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.f-kw {
  width: 230px;
}
.f-level {
  width: 110px;
}
.f-status {
  width: 120px;
}
.action-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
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
.dt :deep(.over) {
  color: var(--pv-error);
  font-weight: 600;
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
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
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
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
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
  align-items: center;
  flex-wrap: wrap;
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
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.trend {
  width: 100%;
  display: block;
}
.trend-line {
  fill: none;
  stroke: rgb(var(--primary-color));
  stroke-width: 1.5;
}
.trend-dot {
  fill: rgb(var(--primary-color));
}
.d-links {
  display: flex;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
</style>

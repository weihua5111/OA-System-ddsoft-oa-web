<script setup lang="ts">
// FE-AUDIT-111：指标异动纠偏与异常原因分类。
// 异动清单（当期/基线/变动幅度）+ 八类异常原因分布 + 归因纠偏抽屉（原因分类、归因说明、纠偏措施、状态推进）。
// 数据来源：demo/ext/fe-audit-107-114.ts；归因提交仅改写页面内存态。
import { computed, defineOptions, h, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NSelect,
  NTag,
  NTimeline,
  NTimelineItem
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { toastError, toastOk } from '../feedback';
import {
  type AnomalySeverity,
  type AnomalyStatus,
  CORRECTION_ANOMALIES,
  type CorrectionAnomaly,
  REASON_CATEGORY_META,
  type ReasonCategory
} from '../demo/ext/fe-audit-107-114';

defineOptions({ name: 'AuditPlatformCorrection' });

const rows = ref<CorrectionAnomaly[]>(CORRECTION_ANOMALIES.map(r => ({ ...r })));

const query = reactive({
  keyword: '',
  reason: null as ReasonCategory | null,
  severity: null as AnomalySeverity | null,
  status: null as AnomalyStatus | null
});
const applied = reactive({
  keyword: '',
  reason: null as ReasonCategory | null,
  severity: null as AnomalySeverity | null,
  status: null as AnomalyStatus | null
});

const REASON_OPTIONS = (Object.keys(REASON_CATEGORY_META) as ReasonCategory[]).map(k => ({
  label: REASON_CATEGORY_META[k],
  value: k
}));
const SEV_OPTIONS = [
  { label: '高', value: 'HIGH' },
  { label: '中', value: 'MID' },
  { label: '低', value: 'LOW' }
];
const STATUS_OPTIONS = [
  { label: '待归因', value: 'DETECTED' },
  { label: '归因中', value: 'ATTRIBUTING' },
  { label: '纠偏中', value: 'CORRECTING' },
  { label: '已闭环', value: 'CLOSED' }
];

const SEV_META: Record<AnomalySeverity, { text: string; tone: 'red' | 'yellow' | 'green' }> = {
  HIGH: { text: '高', tone: 'red' },
  MID: { text: '中', tone: 'yellow' },
  LOW: { text: '低', tone: 'green' }
};
const STATUS_META: Record<AnomalyStatus, { text: string; type: 'default' | 'info' | 'warning' | 'success' }> = {
  DETECTED: { text: '待归因', type: 'default' },
  ATTRIBUTING: { text: '归因中', type: 'info' },
  CORRECTING: { text: '纠偏中', type: 'warning' },
  CLOSED: { text: '已闭环', type: 'success' }
};

function search(): void {
  applied.keyword = query.keyword;
  applied.reason = query.reason;
  applied.severity = query.severity;
  applied.status = query.status;
}
function reset(): void {
  query.keyword = '';
  query.reason = null;
  query.severity = null;
  query.status = null;
  search();
}

const filtered = computed(() => {
  const kw = applied.keyword.trim().toLowerCase();
  return rows.value.filter(r => {
    if (applied.reason && r.reasonCategory !== applied.reason) return false;
    if (applied.severity && r.severity !== applied.severity) return false;
    if (applied.status && r.status !== applied.status) return false;
    if (kw && !`${r.id} ${r.indicatorName} ${r.org} ${r.owner} ${r.action} ${r.attribution}`.toLowerCase().includes(kw))
      return false;
    return true;
  });
});

const stats = computed(() => ({
  total: rows.value.length,
  detected: rows.value.filter(r => r.status === 'DETECTED').length,
  correcting: rows.value.filter(r => r.status === 'CORRECTING' || r.status === 'ATTRIBUTING').length,
  closed: rows.value.filter(r => r.status === 'CLOSED').length,
  high: rows.value.filter(r => r.severity === 'HIGH' && r.status !== 'CLOSED').length
}));

const reasonDist = computed(() => {
  const map = new Map<ReasonCategory, number>();
  rows.value.forEach(r => {
    if (r.reasonCategory) map.set(r.reasonCategory, (map.get(r.reasonCategory) || 0) + 1);
  });
  const arr = [...map.entries()].map(([key, count]) => ({ key, label: REASON_CATEGORY_META[key], count }));
  const max = Math.max(1, ...arr.map(a => a.count));
  return arr.sort((a, b) => b.count - a.count).map(a => ({ ...a, percent: Math.round((a.count / max) * 100) }));
});

// ---------------- 归因纠偏抽屉 ----------------

interface TraceEntry {
  time: string;
  title: string;
  desc: string;
  operator: string;
  type: 'info' | 'success' | 'warning' | 'default';
}

/** 每条异动的处置轨迹（演示会话内存留痕，保留发现种子记录） */
const traceMap = reactive<Record<string, TraceEntry[]>>({});

const drawer = reactive({
  show: false,
  saving: false,
  item: null as CorrectionAnomaly | null,
  form: {
    reasonCategory: null as ReasonCategory | null,
    attribution: '',
    action: '',
    status: 'CORRECTING' as AnomalyStatus
  }
});

function traceOf(id: string): TraceEntry[] {
  if (!traceMap[id]) {
    const row = rows.value.find(r => r.id === id);
    traceMap[id] = [
      {
        time: row?.detectedAt || '-',
        title: '系统监测发现异动',
        desc: `${row?.indicatorName || ''}（${row?.org || ''}）当期 ${row?.currentValue}，基线 ${row?.baselineValue}，自动登记待归因。`,
        operator: '指标监测引擎（演示）',
        type: 'warning'
      }
    ];
  }
  return traceMap[id];
}

function openDrawer(row: CorrectionAnomaly): void {
  drawer.item = row;
  traceOf(row.id);
  drawer.form = {
    reasonCategory: row.reasonCategory,
    attribution: row.attribution,
    action: row.action,
    status: row.status === 'DETECTED' ? 'ATTRIBUTING' : row.status
  };
  drawer.show = true;
}

function submit(): void {
  if (!drawer.item) return;
  if (!drawer.form.reasonCategory) {
    toastError('请选择异常原因分类');
    return;
  }
  if (!drawer.form.attribution.trim()) {
    toastError('请填写归因说明');
    return;
  }
  if ((drawer.form.status === 'CORRECTING' || drawer.form.status === 'CLOSED') && !drawer.form.action.trim()) {
    toastError('推进到纠偏中 / 已闭环前必须填写纠偏措施');
    return;
  }
  const itemId = drawer.item.id;
  const fromStatus = drawer.item.status;
  drawer.saving = true;
  window.setTimeout(() => {
    const target = rows.value.find(r => r.id === itemId);
    if (target) {
      target.reasonCategory = drawer.form.reasonCategory;
      target.attribution = drawer.form.attribution.trim();
      target.action = drawer.form.action.trim();
      target.status = drawer.form.status;
      traceMap[itemId].unshift({
        time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        title: `归因纠偏提交：${STATUS_META[fromStatus].text} → ${STATUS_META[drawer.form.status].text}`,
        desc: `原因分类：${REASON_CATEGORY_META[drawer.form.reasonCategory as ReasonCategory]}；归因：${drawer.form.attribution.trim()}${
          drawer.form.action.trim() ? `；纠偏措施：${drawer.form.action.trim()}` : ''
        }`,
        operator: '当前用户（演示态）',
        type: drawer.form.status === 'CLOSED' ? 'success' : 'info'
      });
    }
    drawer.saving = false;
    drawer.show = false;
    toastOk('纠偏记录已保存，状态变更已写入处置轨迹');
  }, 300);
}

function changeClass(pct: number): string {
  return Math.abs(pct) >= 20 ? 'change-strong' : 'change-mild';
}

const columns = [
  { title: '异动编号', key: 'id', width: 120, render: (r: CorrectionAnomaly) => h('span', { class: 'mono' }, r.id) },
  {
    title: '指标 / 组织',
    key: 'indicatorName',
    minWidth: 200,
    render: (r: CorrectionAnomaly) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'cell-main' }, r.indicatorName),
        h('span', { class: 'cell-sub' }, `${r.org} · ${r.period}`)
      ])
  },
  {
    title: '当期 / 基线',
    key: 'value',
    width: 150,
    render: (r: CorrectionAnomaly) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'num cell-main' }, r.currentValue),
        h('span', { class: 'cell-sub num' }, `基线 ${r.baselineValue}`)
      ])
  },
  {
    title: '变动幅度',
    key: 'changePct',
    width: 100,
    render: (r: CorrectionAnomaly) =>
      h(
        'span',
        { class: ['num', changeClass(r.changePct)] },
        `${r.changePct > 0 ? '+' : ''}${r.changePct}${r.unit === 'pct' ? ' pct' : '%'}`
      )
  },
  {
    title: '原因分类',
    key: 'reasonCategory',
    width: 110,
    render: (r: CorrectionAnomaly) =>
      r.reasonCategory
        ? h(LightTag, { tone: 'info', text: REASON_CATEGORY_META[r.reasonCategory] })
        : h('span', { class: 'cell-sub' }, '待归因')
  },
  {
    title: '严重度',
    key: 'severity',
    width: 74,
    render: (r: CorrectionAnomaly) => h(LightTag, { tone: SEV_META[r.severity].tone, text: SEV_META[r.severity].text })
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: CorrectionAnomaly) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_META[r.status].type }, () => STATUS_META[r.status].text)
  },
  {
    title: '责任人 / 发现',
    key: 'owner',
    width: 150,
    render: (r: CorrectionAnomaly) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'cell-main' }, r.owner),
        h('span', { class: 'cell-sub num' }, r.detectedAt)
      ])
  },
  { title: '纠偏措施', key: 'action', minWidth: 220, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'ops',
    width: 96,
    fixed: 'right' as const,
    render: (r: CorrectionAnomaly) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDrawer(r) }, () =>
        r.status === 'CLOSED' ? '查看/补充' : '归因纠偏'
      )
  }
];
</script>

<template>
  <AuditPage
    title="指标异动纠偏"
    desc="对指标异动进行自动发现、原因分类（数据质量/口径变更/业务波动等八类）、归因说明与纠偏措施闭环跟踪（FE-AUDIT-111）"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <div class="filters">
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 指标 / 组织 / 责任人"
          clearable
          class="w-240"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.reason"
          size="small"
          placeholder="原因分类"
          clearable
          :options="REASON_OPTIONS"
          class="w-140"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.severity"
          size="small"
          placeholder="严重度"
          clearable
          :options="SEV_OPTIONS"
          class="w-110"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          class="w-120"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </div>
      <NButton size="small" @click="reset">重置筛选</NButton>
    </template>

    <section class="stat-grid">
      <div class="stat">
        <span class="stat-k">异动事项</span>
        <b class="stat-v">{{ stats.total }}</b>
        <span class="stat-s">近 30 天监测发现</span>
      </div>
      <div class="stat">
        <span class="stat-k">待归因</span>
        <b class="stat-v warn">{{ stats.detected }}</b>
        <span class="stat-s">尚未完成原因分类</span>
      </div>
      <div class="stat">
        <span class="stat-k">归因 / 纠偏中</span>
        <b class="stat-v info">{{ stats.correcting }}</b>
        <span class="stat-s">措施跟踪落实</span>
      </div>
      <div class="stat">
        <span class="stat-k">已闭环</span>
        <b class="stat-v good">{{ stats.closed }}</b>
        <span class="stat-s">验证后关闭</span>
      </div>
      <div class="stat">
        <span class="stat-k">高严重度未闭环</span>
        <b class="stat-v danger">{{ stats.high }}</b>
        <span class="stat-s">需优先督办</span>
      </div>
    </section>

    <PanelCard title="异常原因分布" extra="按已归因事项统计，支撑指标治理与数据质量改进">
      <div class="reason-grid">
        <div v-for="item in reasonDist" :key="item.key" class="reason-item">
          <div class="reason-head">
            <span class="reason-label">{{ item.label }}</span>
            <span class="reason-count num">{{ item.count }} 项</span>
          </div>
          <div class="reason-track">
            <div class="reason-bar" :style="{ width: `${item.percent}%` }" />
          </div>
        </div>
        <NEmpty v-if="!reasonDist.length" description="暂无已归因数据" size="small" class="reason-empty" />
      </div>
    </PanelCard>

    <PanelCard title="异动纠偏清单" :extra="`筛选结果 ${filtered.length} 条`">
      <NDataTable
        class="dt"
        :columns="columns"
        :data="filtered"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1760"
        :row-key="(r: CorrectionAnomaly) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无符合条件的异动纠偏记录" size="small" />
        </template>
      </NDataTable>
    </PanelCard>

    <NDrawer v-model:show="drawer.show" :width="620" placement="right">
      <NDrawerContent v-if="drawer.item" :title="`归因纠偏 · ${drawer.item.id}`" closable>
        <div class="d-head">
          <div class="d-name">{{ drawer.item.indicatorName }} · {{ drawer.item.org }}</div>
          <div class="d-meta">
            <LightTag
              :tone="SEV_META[drawer.item.severity].tone"
              :text="`严重度：${SEV_META[drawer.item.severity].text}`"
            />
            <NTag size="small" :bordered="false" :type="STATUS_META[drawer.item.status].type">
              {{ STATUS_META[drawer.item.status].text }}
            </NTag>
            <span class="num">
              {{ drawer.item.period }} · 当期 {{ drawer.item.currentValue }} / 基线 {{ drawer.item.baselineValue }}
            </span>
          </div>
        </div>

        <div class="f-row span2">
          <label>
            原因分类
            <i>*</i>
          </label>
          <NSelect
            v-model:value="drawer.form.reasonCategory"
            size="small"
            placeholder="选择异常原因分类"
            :options="REASON_OPTIONS"
          />
        </div>
        <div class="f-row span2">
          <label>
            归因说明
            <i>*</i>
          </label>
          <NInput
            v-model:value="drawer.form.attribution"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="说明异动根因、影响范围与数据核实过程"
          />
        </div>
        <div class="f-row span2">
          <label>纠偏措施</label>
          <NInput
            v-model:value="drawer.form.action"
            type="textarea"
            size="small"
            :rows="3"
            placeholder="明确纠正动作、责任人和完成时限"
          />
        </div>
        <div class="f-row span2">
          <label>推进状态</label>
          <NSelect v-model:value="drawer.form.status" size="small" :options="STATUS_OPTIONS" />
        </div>

        <div class="trace-block">
          <div class="trace-title">处置轨迹（{{ traceOf(drawer.item.id).length }}）</div>
          <NTimeline>
            <NTimelineItem
              v-for="(trace, idx) in traceOf(drawer.item.id)"
              :key="idx"
              :type="trace.type"
              :title="trace.title"
              :time="`${trace.time} · ${trace.operator}`"
            >
              <div class="trace-desc">{{ trace.desc }}</div>
            </NTimelineItem>
          </NTimeline>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="drawer.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="drawer.saving" @click="submit">保存纠偏记录</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.stat-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.stat-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-v.good {
  color: rgb(var(--success-color));
}
.stat-v.warn {
  color: rgb(var(--warning-color));
}
.stat-v.danger {
  color: rgb(var(--error-color));
}
.stat-v.info {
  color: rgb(var(--info-color));
}
.stat-s {
  font-size: 11px;
  color: var(--pv-muted);
}
.reason-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px 20px;
}
.reason-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.reason-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.reason-label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.reason-count {
  font-size: 11px;
  color: var(--pv-muted);
}
.reason-track {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  overflow: hidden;
}
.reason-bar {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
  transition: width 0.2s ease;
}
.reason-empty {
  grid-column: 1 / -1;
  padding: 16px 0;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.w-240 {
  width: 240px;
}
.w-140 {
  width: 140px;
}
.w-110 {
  width: 110px;
}
.w-120 {
  width: 120px;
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
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.change-strong) {
  color: rgb(var(--error-color));
  font-weight: 600;
}
.dt :deep(.change-mild) {
  color: var(--pv-text-2);
}
.d-head {
  margin-bottom: 16px;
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
  gap: 8px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.f-row {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
  margin-bottom: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
  align-items: start;
}
.f-row label {
  color: var(--pv-text-2);
  line-height: 28px;
}
.f-row.span2 label {
  line-height: 24px;
}
.f-row label i {
  margin-left: 2px;
  color: rgb(var(--error-color));
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.trace-block {
  margin-top: 16px;
  padding: 12px 14px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 10px;
}
.trace-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  word-break: break-word;
}
</style>

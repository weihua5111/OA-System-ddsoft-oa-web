<script setup lang="ts">
// 20261226：FE-AUDIT-103 风险瞭望台（多源风险信号流 + 风险偏好阈值看板）。
// 信号来源覆盖监管处罚、外部市场、舆情、业务系统、审计发现、指标预警、网络安全；
// 支持级别/状态/来源筛选与信号认领—处置—闭环流转（本地内存态），阈值看板联动 ERM 偏好（ERM-APP-*）。
import { computed, defineOptions, h, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  type RiskSignal,
  SIGNAL_LEVEL_MAP,
  SIGNAL_STATUS_MAP,
  type SignalLevel,
  type SignalStatus,
  THRESHOLD_STATUS_MAP,
  type ThresholdBoard,
  riskSignals,
  thresholdBoard
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditProfile2Watch' });

const signals = ref<RiskSignal[]>(riskSignals.map(s => ({ ...s })));
const thresholds = ref<ThresholdBoard[]>(thresholdBoard.map(t => ({ ...t })));

const query = reactive({
  keyword: '',
  level: null as SignalLevel | null,
  status: null as SignalStatus | null,
  source: null as string | null
});

const levelOptions = (Object.entries(SIGNAL_LEVEL_MAP) as [SignalLevel, string][]).map(([value, label]) => ({
  label,
  value
}));
const statusOptions = (Object.entries(SIGNAL_STATUS_MAP) as [SignalStatus, string][]).map(([value, label]) => ({
  label,
  value
}));
const sourceOptions = computed(() => [...new Set(signals.value.map(s => s.source))].map(s => ({ label: s, value: s })));

const filteredSignals = computed(() =>
  signals.value.filter(s => {
    if (query.level && s.level !== query.level) return false;
    if (query.status && s.status !== query.status) return false;
    if (query.source && s.source !== query.source) return false;
    const kw = query.keyword.trim().toLowerCase();
    if (kw && ![s.title, s.content, s.org, s.channel, s.relatedRisk].some(v => v.toLowerCase().includes(kw)))
      return false;
    return true;
  })
);

const stats = computed(() => ({
  total: signals.value.length,
  open: signals.value.filter(s => s.status === 'NEW' || s.status === 'ACK' || s.status === 'HANDLING').length,
  redOrange: signals.value.filter(s => s.level === 'RED' || s.level === 'ORANGE').length,
  breach: thresholds.value.filter(t => t.status === 'BREACH').length,
  alert: thresholds.value.filter(t => t.status === 'ALERT' || t.status === 'WATCH').length,
  thresholdTotal: thresholds.value.length
}));

function levelTagType(l: SignalLevel): 'error' | 'warning' | 'info' | 'default' {
  if (l === 'RED') return 'error';
  if (l === 'ORANGE') return 'warning';
  if (l === 'YELLOW') return 'info';
  return 'default';
}
function statusTagType(s: SignalStatus): 'default' | 'info' | 'warning' | 'success' | 'error' {
  if (s === 'NEW') return 'error';
  if (s === 'ACK') return 'info';
  if (s === 'HANDLING') return 'warning';
  return 'success';
}
function thresholdTagType(s: ThresholdBoard['status']): 'success' | 'warning' | 'error' | 'default' {
  if (s === 'NORMAL') return 'success';
  if (s === 'WATCH') return 'default';
  if (s === 'ALERT') return 'warning';
  return 'error';
}
function trendText(t: ThresholdBoard['trend']): string {
  if (t === 'UP') return '↑ 上升';
  if (t === 'DOWN') return '↓ 下降';
  return '→ 持平';
}
function trendClass(t: ThresholdBoard['trend']): string {
  if (t === 'UP') return 'trend-up';
  if (t === 'DOWN') return 'trend-down';
  return 'trend-flat';
}
function statusColor(status: ThresholdBoard['status']): string {
  if (status === 'BREACH') return 'var(--pv-error)';
  if (status === 'ALERT') return 'var(--pv-warning)';
  return 'var(--pv-text)';
}
function scoreColor(score: number): string {
  if (score >= 80) return 'var(--pv-error)';
  if (score >= 60) return 'var(--pv-warning)';
  return 'var(--pv-success)';
}

function reset(): void {
  query.keyword = '';
  query.level = null;
  query.status = null;
  query.source = null;
}

const NEXT_STATUS: Record<SignalStatus, SignalStatus | null> = {
  NEW: 'ACK',
  ACK: 'HANDLING',
  HANDLING: 'CLOSED',
  CLOSED: null
};
const NEXT_LABEL: Record<SignalStatus, string> = {
  NEW: '认领',
  ACK: '开始处置',
  HANDLING: '闭环',
  CLOSED: '已闭环'
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态处置轨迹（模块级响应式，会话内保留；信号为页面本地拷贝）
type SignalTrail = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, SignalTrail[]>>({});
function ensureTrail(s: RiskSignal): SignalTrail[] {
  if (!trailMap[s.id]) {
    trailMap[s.id] = [
      { at: s.time, action: '信号接入', operator: s.channel || '监控引擎', note: `${s.source} · ${s.org}` },
      ...(s.status !== 'NEW'
        ? [
            {
              at: s.time,
              action: `初始状态：${SIGNAL_STATUS_MAP[s.status]}（演示初始状态）`,
              operator: s.channel || '值班分析师'
            }
          ]
        : [])
    ];
  }
  return trailMap[s.id];
}

const historyModal = reactive({ show: false, signal: null as RiskSignal | null });
function openHistory(s: RiskSignal): void {
  ensureTrail(s);
  historyModal.signal = s;
  historyModal.show = true;
}

function advance(s: RiskSignal): void {
  const next = NEXT_STATUS[s.status];
  if (!next) return;
  const prevLabel = SIGNAL_STATUS_MAP[s.status];
  const nextLabel = SIGNAL_STATUS_MAP[next];
  s.status = next;
  ensureTrail(s);
  trailMap[s.id].unshift({
    at: nowText(),
    action: `状态流转：${prevLabel} → ${nextLabel}`,
    operator: '风险瞭望台值班人（演示）',
    note: next === 'CLOSED' ? '处置完成，信号闭环' : undefined
  });
  toastOk(`信号 ${s.id} 已更新为「${nextLabel}」，轨迹已记录`);
}

const thresholdColumns = [
  {
    title: '监控指标',
    key: 'indicator',
    minWidth: 200,
    render: (r: ThresholdBoard) =>
      h('div', { class: 'cell-stack' }, [h('div', {}, r.indicator), h('div', { class: 'sub-text' }, r.note)])
  },
  { title: '监控口径', key: 'org', width: 150 },
  {
    title: '当前值 / 阈值',
    key: 'current',
    width: 170,
    render: (r: ThresholdBoard) =>
      h('div', { class: 'cell-stack' }, [
        h(
          'span',
          {
            class: 'num cur-val',
            style: {
              color: statusColor(r.status)
            }
          },
          `${r.current} ${r.unit}`
        ),
        h('span', { class: 'sub-text num' }, `红线 ${r.op} ${r.threshold} ${r.unit}`)
      ])
  },
  {
    title: '趋势',
    key: 'trend',
    width: 90,
    render: (r: ThresholdBoard) => h('span', { class: trendClass(r.trend) }, trendText(r.trend))
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: ThresholdBoard) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: thresholdTagType(r.status) },
        () => THRESHOLD_STATUS_MAP[r.status]
      )
  },
  { title: '责任人', key: 'owner', width: 100 }
];

const signalColumns = [
  { title: '时间', key: 'time', width: 132, render: (r: RiskSignal) => h('span', { class: 'mono' }, r.time) },
  {
    title: '级别',
    key: 'level',
    width: 104,
    render: (r: RiskSignal) =>
      h(NTag, { size: 'small', bordered: false, type: levelTagType(r.level) }, () => SIGNAL_LEVEL_MAP[r.level])
  },
  {
    title: '信号内容',
    key: 'title',
    minWidth: 320,
    render: (r: RiskSignal) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'sig-title' }, r.title),
        h('div', { class: 'sub-text clamp-2' }, r.content),
        h('div', { class: 'sig-meta' }, `${r.source} · ${r.channel} · ${r.org} · 关联 ${r.relatedRisk}`)
      ])
  },
  {
    title: '风险分',
    key: 'score',
    width: 80,
    render: (r: RiskSignal) => h('span', { class: 'score-num', style: { color: scoreColor(r.score) } }, String(r.score))
  },
  {
    title: '处置状态',
    key: 'status',
    width: 92,
    render: (r: RiskSignal) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => SIGNAL_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: RiskSignal) =>
      h('div', { class: 'ops' }, [
        r.status === 'CLOSED'
          ? null
          : h(
              NPopconfirm,
              { onPositiveClick: () => advance(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => NEXT_LABEL[r.status]),
                default: () =>
                  `确认将信号「${r.title}」流转为「${SIGNAL_STATUS_MAP[NEXT_STATUS[r.status] as SignalStatus]}」？`
              }
            ),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openHistory(r) }, () => '轨迹')
      ])
  }
];
</script>

<template>
  <AuditPage
    title="风险瞭望台"
    desc="汇聚监管、市场、舆情、业务系统、审计与指标预警多源风险信号，按风险偏好阈值看板监控；信号可认领、处置并闭环，联动 ERM 应对方案与整改台账"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="信号级别"
          clearable
          :options="levelOptions"
          class="w-130"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="处置状态"
          clearable
          :options="statusOptions"
          class="w-120"
        />
        <NSelect
          v-model:value="query.source"
          size="small"
          placeholder="信号来源"
          clearable
          :options="sourceOptions"
          class="w-140"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="标题 / 内容 / 单位 / 关联风险（输入即筛）"
          clearable
          class="w-280"
        />
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="reset">重置筛选</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">今日 / 近期信号（条）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-warn">{{ stats.open }}</span>
        <span class="stat-label">待研判与处置中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-err">{{ stats.redOrange }}</span>
        <span class="stat-label">红 / 橙色高等级信号</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-err">{{ stats.breach }}</span>
        <span class="stat-label">阈值突破红线</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-warn">{{ stats.alert }}</span>
        <span class="stat-label">预警 / 关注指标</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.thresholdTotal }}</span>
        <span class="stat-label">阈值看板指标（项）</span>
      </div>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">风险偏好阈值看板（{{ thresholds.length }} 项，口径对齐 ERM-APP 风险偏好声明）</span>
        <span class="panel-extra"><span class="hint">阈值与集团年度风险偏好、限额监测保持一致（演示数据）</span></span>
      </div>
      <NDataTable
        class="dt"
        :columns="thresholdColumns"
        :data="thresholds"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1080"
        :row-key="(r: ThresholdBoard) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无阈值指标" size="small" />
        </template>
      </NDataTable>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">多源风险信号流（{{ filteredSignals.length }} / {{ signals.length }}）</span>
        <span class="panel-extra"><span class="hint">信号按时间倒序，处置流转仅在当前演示会话生效</span></span>
      </div>
      <NDataTable
        class="dt"
        :columns="signalColumns"
        :data="filteredSignals"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1280"
        :row-key="(r: RiskSignal) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无符合条件的风险信号" size="small" />
        </template>
      </NDataTable>
    </div>

    <NModal v-model:show="historyModal.show" preset="card" title="信号处置轨迹" style="width: 520px">
      <div v-if="historyModal.signal" class="history-body">
        <div class="history-title">
          {{ historyModal.signal.title }}
          <span class="mono">{{ historyModal.signal.id }}</span>
        </div>
        <div class="history-meta">
          {{ historyModal.signal.source }} · {{ historyModal.signal.channel }} · {{ historyModal.signal.org }}
        </div>
        <ul v-if="trailMap[historyModal.signal.id]?.length" class="trail-list">
          <li v-for="(t, i) in trailMap[historyModal.signal.id]" :key="i" class="trail-item">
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
        <NEmpty v-else description="暂无处置轨迹" size="small" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" type="primary" @click="historyModal.show = false">关闭</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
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
.stat-err {
  color: var(--pv-error);
}
.stat-warn {
  color: var(--pv-warning);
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
.w-120 {
  width: 120px;
}
.w-130 {
  width: 130px;
}
.w-140 {
  width: 140px;
}
.w-280 {
  width: 280px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hint {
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
  vertical-align: top;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.cur-val {
  font-size: 13px;
  font-weight: 600;
}
.trend-up {
  color: var(--pv-error);
  font-size: 12px;
  white-space: nowrap;
}
.trend-down {
  color: var(--pv-success);
  font-size: 12px;
  white-space: nowrap;
}
.trend-flat {
  color: var(--pv-muted);
  font-size: 12px;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sig-title) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
}
.dt :deep(.sig-meta) {
  font-size: 11px;
  color: var(--pv-faint);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.sub-text),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.55;
}
.score-num {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 6px;
  white-space: nowrap;
}
.history-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.history-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  display: flex;
  align-items: center;
  gap: 8px;
}
.history-meta {
  font-size: 11px;
  color: var(--pv-muted);
  margin-bottom: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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

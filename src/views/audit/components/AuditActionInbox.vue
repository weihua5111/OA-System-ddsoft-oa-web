<script setup lang="ts">
// 行动优先收件箱：把驾驶舱已加载的风险与整改数据按处理紧迫度重组为可执行入口，避免首屏只有只读图表。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { RISK_LEVEL_MAP } from '../constants';
import type { DefenseLineKind } from '../constants/defense-lines';
import type { DashboardOverview, Risk } from '../types';
import type { Issue } from '../demo/ext/remediation-ext';
import DefenseLineTag from './DefenseLineTag.vue';

const props = defineProps<{
  overview: DashboardOverview | null;
  risks: Risk[];
  issues: Issue[];
  sourceError?: string;
}>();

const router = useRouter();

interface ActionRow {
  id: string;
  title: string;
  meta: string;
  badge?: string;
  // 仅高风险突破偏好等命中三道防线的行动项携带口径标签，时限紧迫度不套用其色标。
  line?: { kind: DefenseLineKind; code: string };
  to: string;
}

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();

function daysTo(deadline?: string): number | null {
  if (!deadline) return null;
  const t = Date.parse(deadline);
  return Number.isNaN(t) ? null : Math.ceil((t - now) / DAY);
}

const pending = computed<ActionRow[]>(() => {
  const rows: ActionRow[] = props.risks
    .filter(r => r.status === 'DRAFT')
    .map(r => ({
      id: `risk-${r.id}`,
      title: r.name,
      meta: `${r.code} · ${r.ownerName || '未指派责任人'}`,
      badge: '待评估',
      to: `/audit/risk/list?keyword=${encodeURIComponent(r.code)}`
    }));
  props.issues
    .filter(i => i.status === 'UNFIXED')
    .forEach(i =>
      rows.push({
        id: `issue-${i.id}`,
        title: i.title,
        meta: `${i.unit || i.dept || '未填单位'} · ${i.owner || '未指派责任人'}`,
        badge: '待整改',
        to: `/audit/issue/detail/${i.id}`
      })
    );
  const untested = Math.max(0, (props.overview?.controlTotal || 0) - (props.overview?.controlTested || 0));
  if (untested > 0) {
    rows.push({
      id: 'control-untested',
      title: `${untested} 项控制尚未完成测试`,
      meta: '关键控制有效性尚无最近一次测试结论',
      badge: '控制测试',
      to: '/audit/control/list'
    });
  }
  return rows;
});

const upcoming = computed<ActionRow[]>(() =>
  props.issues
    .filter(i => {
      const d = daysTo(i.deadline);
      return d !== null && d >= 0 && d <= 7 && i.status !== 'CLOSED' && i.status !== 'ACCEPTED';
    })
    .sort((a, b) => daysTo(a.deadline)! - daysTo(b.deadline)!)
    .map(i => ({
      id: `due-${i.id}`,
      title: i.title,
      meta: `${i.owner || '未指派责任人'} · 截止 ${i.deadline}`,
      badge: `${daysTo(i.deadline)} 天`,
      to: `/audit/issue/detail/${i.id}`
    }))
);

const overdue = computed<ActionRow[]>(() =>
  props.issues
    .filter(i => {
      const d = daysTo(i.deadline);
      return i.status === 'OVERDUE' || (d !== null && d < 0 && i.status !== 'CLOSED' && i.status !== 'ACCEPTED');
    })
    .map(i => ({
      id: `over-${i.id}`,
      title: i.title,
      meta: `${i.unit || i.dept || '未填单位'} · 逾期 ${Math.abs(daysTo(i.deadline) ?? 0)} 天`,
      badge: '超期',
      to: `/audit/issue/detail/${i.id}`
    }))
);

const preferenceBreach = computed<ActionRow[]>(() =>
  props.risks
    .filter(r => r.status !== 'CANCELLED' && (r.riskLevel === 'CRITICAL' || r.riskLevel === 'HIGH'))
    .sort((a, b) => b.residualScore - a.residualScore)
    .map(r => ({
      id: `breach-${r.id}`,
      title: r.name,
      meta: `${r.code} · 剩余 ${r.residualScore} 分 · ${RISK_LEVEL_MAP[r.riskLevel] || r.riskLevel} · ${r.ownerName || '未指派责任人'}`,
      line: { kind: 'RISK_APPETITE', code: 'BREACH' },
      to: `/audit/risk/heatmap?l=${r.residualLikelihood}&i=${r.residualImpact}&code=${encodeURIComponent(r.code)}`
    }))
);

const groups = computed(() => [
  { key: 'pending', title: '待我处理', rows: pending.value, allTo: '/audit/risk/list' },
  { key: 'upcoming', title: '临期 7 天', rows: upcoming.value, allTo: '/audit/remediation/my' },
  { key: 'overdue', title: '整改超期', rows: overdue.value, allTo: '/audit/remediation/escalation' },
  { key: 'breach', title: '高风险突破偏好', rows: preferenceBreach.value, allTo: '/audit/risk/heatmap' }
]);

function open(row: ActionRow): void {
  router.push(row.to);
}

function openAll(to: string): void {
  router.push(to);
}
</script>

<template>
  <section class="inbox" aria-label="行动收件箱">
    <div class="inbox-head">
      <span class="inbox-title">行动收件箱</span>
      <span class="inbox-hint">按处理紧迫度排序，点击直达</span>
    </div>
    <div v-if="sourceError" class="inbox-error">待办源加载失败：{{ sourceError }}</div>
    <div v-for="g in groups" :key="g.key" class="group">
      <div class="group-head">
        <span class="group-title">{{ g.title }}</span>
        <span class="group-count">{{ g.rows.length }}</span>
        <button type="button" class="group-all" @click="openAll(g.allTo)">查看全部</button>
      </div>
      <ul v-if="g.rows.length" class="rows">
        <li v-for="row in g.rows.slice(0, 4)" :key="row.id">
          <button type="button" class="row" @click="open(row)">
            <span class="row-main">
              <span class="row-title">{{ row.title }}</span>
              <span class="row-meta">{{ row.meta }}</span>
            </span>
            <DefenseLineTag v-if="row.line" :kind="row.line.kind" :code="row.line.code" />
            <span v-else-if="row.badge" class="row-badge" title="整改时限与处理进度口径，非三道防线状态">
              {{ row.badge }}
            </span>
          </button>
        </li>
      </ul>
      <div v-else class="group-empty">{{ sourceError ? '当前数据源不可用' : '暂无该项' }}</div>
    </div>
  </section>
</template>

<style scoped>
.inbox {
  min-width: 0;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 18px;
}
.inbox-head,
.group-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.inbox-head {
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.inbox-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.inbox-hint,
.group-empty,
.row-meta {
  font-size: 11px;
  color: var(--pv-muted);
}
.inbox-error {
  margin-top: 10px;
  padding: 8px 10px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius-sm);
  color: var(--pv-error);
  font-size: 12px;
}
.group {
  padding: 12px 0 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.group:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.group-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.group-count {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-muted);
}
.group-all {
  margin-left: auto;
  border: 0;
  background: none;
  padding: 0;
  font-size: 11px;
  color: var(--pv-primary);
  cursor: pointer;
}
.rows {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  text-align: left;
  border: 0;
  border-bottom: 1px solid var(--pv-border-soft);
  background: none;
  padding: 8px 2px;
  cursor: pointer;
}
.rows li:last-child .row {
  border-bottom: 0;
}
.row:hover {
  background: var(--pv-fill);
}
.row-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.row-title {
  font-size: 12px;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-badge {
  flex: none;
  padding: 2px 6px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.group-empty {
  padding: 8px 2px 4px;
}
</style>

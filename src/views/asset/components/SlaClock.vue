<script setup lang="ts">
// SLA 可视化：达成率/超时趋势/维度对比图表 + 计时进度条；按记录时间轴推算，避免固定种子日期全红。
// 依赖：AsChart/AsPanel、chart-theme、demo/f1-types。被依赖：itsm.vue。约束：CSS 变量配色，破坏操作由父页确认。
import { computed } from 'vue';
import { useAuth } from '@/hooks/business/auth';
import type { SlaPolicy, SlaRecord } from '../demo/f1-types';
import { ASSET_F1_PERMS } from '../perms';
import {
  attainOption as buildAttain,
  breachDayOption as buildBreach,
  compareOption as buildCompare
} from '../itsm-charts';
import AsChart from './AsChart.vue';
import AsPanel from './AsPanel.vue';

const props = withDefaults(
  defineProps<{ records: SlaRecord[]; policies: SlaPolicy[]; now: number; limit?: number }>(),
  { limit: 6 }
);
const emit = defineEmits<{ (e: 'escalate', id: string): void }>();
// 20261220-chenweihua：升级属写操作，按权限隐藏按钮；父页入口仍保留守卫。
const { hasAuth } = useAuth();
const canEscalate = computed(() => hasAuth(ASSET_F1_PERMS.itsmRecordEscalate.code));

type Tone = 'ok' | 'warn' | 'bad';
interface Track {
  key: string;
  label: string;
  pct: number;
  text: string;
  tone: Tone;
}
const parse = (text: string): number => (text ? Date.parse(text.replace(' ', 'T')) : 0);
const escalateMap = computed(() => new Map(props.policies.map(p => [p.id, p.escalateMin])));
function buildTrack(rec: SlaRecord, phase: 'response' | 'resolve'): Track {
  const isResponse = phase === 'response';
  const start = rec.startTime;
  const due = isResponse ? rec.responseDue : rec.resolveDue;
  const done = isResponse ? rec.respondedAt : rec.resolvedAt;
  const label = isResponse ? '响应' : '解决';
  const s = parse(start);
  const d = parse(due);
  const total = d - s || 1;
  const finish = done ? parse(done) : props.now;
  const remain = Math.round((d - finish) / 60000);
  const pct = Math.max(0, Math.min(100, Math.round(((finish - s) / total) * 100)));
  const breached = finish > d;
  const near = !done && !breached && remain <= (escalateMap.value.get(rec.policyId) ?? 0);
  let tone: Tone = 'ok';
  if (breached || rec.breachFlag) tone = 'bad';
  else if (near) tone = 'warn';
  let text = `剩余 ${remain} 分`;
  if (breached) text = `超时 ${Math.abs(remain)} 分`;
  else if (done) text = `用时 ${Math.max(0, Math.round((finish - s) / 60000))} 分`;
  return { key: phase, label, pct, text, tone };
}
const rank: Record<string, number> = { 计时中: 0, 已响应: 1, 已超时: 2, 已解决: 3 };
const rows = computed(() =>
  props.records
    .slice()
    .sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9))
    .slice(0, props.limit)
    .map(rec => ({
      id: rec.id,
      bizId: rec.bizId,
      policyName: rec.policyName,
      status: rec.status,
      escalateLevel: rec.escalateLevel,
      canEscalate: rec.status === '计时中' || rec.status === '已响应',
      tracks: [buildTrack(rec, 'response'), buildTrack(rec, 'resolve')]
    }))
);
const statusTone: Record<string, 'primary' | 'info' | 'success' | 'warning' | 'error' | 'default'> = {
  计时中: 'info',
  已响应: 'warning',
  已超时: 'error',
  已解决: 'success'
};

const attainOption = computed(() => buildAttain(props.records));
const breachDayOption = computed(() => buildBreach(props.records));
const compareOption = computed(() => buildCompare(props.records, props.policies));
</script>

<template>
  <div class="sla-viz">
    <div class="viz-grid">
      <AsPanel title="SLA 达成率" :extra="`样本 ${records.length} 条`">
        <AsChart :option="attainOption" :height="200" />
      </AsPanel>
      <AsPanel title="按日超时与计时量" extra="连续日期补零">
        <AsChart :option="breachDayOption" :height="210" />
      </AsPanel>
      <div class="viz-wide">
        <AsPanel title="按优先级 SLA 达成对比" extra="P1-P4 达成率 / 超时率">
          <AsChart :option="compareOption" :height="220" />
        </AsPanel>
      </div>
    </div>
    <AsPanel title="活跃计时时钟" extra="按记录时间轴推算，非实时时钟">
      <div v-if="!rows.length" class="clock-empty">暂无计时记录</div>
      <div v-for="row in rows" :key="row.id" class="clock-row">
        <div class="clock-head">
          <strong class="clock-biz">{{ row.bizId }}</strong>
          <span class="clock-policy">{{ row.policyName }}</span>
          <NTag size="small" :bordered="false" :type="statusTone[row.status] ?? 'default'">{{ row.status }}</NTag>
          <span v-if="row.escalateLevel > 0" class="clock-escalated">已升级 L{{ row.escalateLevel }}</span>
          <button
            v-if="row.canEscalate && canEscalate"
            type="button"
            class="clock-op"
            @click="emit('escalate', row.id)"
          >
            升级
          </button>
        </div>
        <div v-for="track in row.tracks" :key="track.key" class="clock-track">
          <span class="track-name">{{ track.label }}</span>
          <div class="track-bar">
            <i class="track-fill" :class="`is-${track.tone}`" :style="{ width: `${track.pct}%` }" />
          </div>
          <span class="track-text" :class="`is-${track.tone}`">{{ track.text }}</span>
        </div>
      </div>
    </AsPanel>
  </div>
</template>

<style scoped>
.viz-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.6fr);
  gap: 16px;
  margin-bottom: 16px;
}
.viz-wide {
  grid-column: 1 / -1;
  min-width: 0;
}
.clock-empty {
  padding: 16px;
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
}
.clock-row {
  padding: 10px 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.clock-row + .clock-row {
  margin-top: 6px;
}
.clock-head {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.clock-biz {
  font-size: 13px;
  color: var(--text-1);
}
.clock-policy {
  flex: 1 1 auto;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.clock-escalated {
  font-size: 11px;
  color: rgb(var(--error-color));
}
.clock-op {
  padding: 1px 8px;
  font-size: 11px;
  color: var(--text-2);
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--line-color);
  border-radius: 4px;
}
.clock-op:hover {
  color: rgb(var(--error-color));
  border-color: rgb(var(--error-color));
}
.clock-track {
  display: flex;
  gap: 10px;
  align-items: center;
}
.clock-track + .clock-track {
  margin-top: 6px;
}
.track-name {
  flex: 0 0 28px;
  font-size: 12px;
  color: var(--text-3);
}
.track-bar {
  flex: 1 1 auto;
  height: 8px;
  overflow: hidden;
  background: var(--hover-bg-color);
  border-radius: 4px;
}
.track-fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  transition: width 0.2s;
}
.track-fill.is-ok {
  background: rgb(var(--success-color));
}
.track-fill.is-warn {
  background: rgb(var(--warning-color));
}
.track-fill.is-bad {
  background: rgb(var(--error-color));
}
.track-text {
  flex: 0 0 92px;
  font-size: 12px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.track-text.is-ok {
  color: rgb(var(--success-color));
}
.track-text.is-warn {
  color: rgb(var(--warning-color));
}
.track-text.is-bad {
  color: rgb(var(--error-color));
}
@media (max-width: 1280px) {
  .viz-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

<script setup lang="ts">
// 20261227：投资后评价 L1 —— 外派董事/高管履职、制度执行、重大事项报告评价清单与加权评分。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { type InvDutyItem, type InvProject, dutyWeightedScore } from '../inv-bench-data';

const props = defineProps<{ project: InvProject; items: InvDutyItem[] }>();

const score = computed(() => dutyWeightedScore(props.items));

const ringColor = computed(() => {
  if (score.value >= 80) return 'var(--pv-success, #18a058)';
  if (score.value >= 60) return 'var(--pv-warning, #f0a020)';
  return 'var(--pv-error, #d03050)';
});

const scoreTag = computed<{ label: string; type: 'success' | 'warning' | 'error' }>(() => {
  if (score.value >= 80) return { label: '履职良好', type: 'success' };
  if (score.value >= 60) return { label: '基本履职', type: 'warning' };
  return { label: '履职不到位', type: 'error' };
});

const categories = computed(() => {
  const map = new Map<string, { total: number; weight: number }>();
  for (const it of props.items) {
    const cur = map.get(it.category) || { total: 0, weight: 0 };
    cur.total += it.score * it.weight;
    cur.weight += it.weight;
    map.set(it.category, cur);
  }
  return [...map.entries()].map(([name, v]) => ({ name, score: v.weight ? v.total / v.weight : 0 }));
});

function barColor(s: number): string {
  if (s >= 80) return 'var(--pv-success, #18a058)';
  if (s >= 60) return 'var(--pv-warning, #f0a020)';
  return 'var(--pv-error, #d03050)';
}
</script>

<template>
  <section id="ib-duty" class="ib-card">
    <div class="ib-card-hd">
      <div>
        <h3 class="ib-card-title">④ 投后履职评价 · {{ project.code }}</h3>
        <div class="ib-card-sub">
          对外派董事/高管履职、投后管理制度执行、重大事项报告进行加权评分（权重合计 100），评分依据为履职证据清单。
        </div>
      </div>
      <NTag size="small" :bordered="false" :type="scoreTag.type">{{ scoreTag.label }}</NTag>
    </div>

    <div v-if="items.length" class="ib-duty-grid">
      <div>
        <div class="ib-score-ring" :style="{ '--score': score.toFixed(1), '--ring-color': ringColor }">
          <div class="ib-ring-inner">
            <span class="ib-ring-num">{{ score.toFixed(1) }}</span>
            <span class="ib-ring-label">加权得分</span>
          </div>
        </div>
        <div class="ib-duty-score-list">
          <div v-for="c in categories" :key="c.name" class="ib-duty-cat-row">
            <span class="ib-muted">{{ c.name }}</span>
            <span class="ib-strong ib-num">{{ c.score.toFixed(1) }}</span>
          </div>
        </div>
      </div>

      <div>
        <div v-for="it in items" :key="it.id" class="ib-duty-item">
          <div class="ib-duty-head">
            <span>
              <span class="ib-tag ib-tag-info ib-mr-8">{{ it.category }}</span>
              {{ it.item }}
            </span>
            <span class="ib-strong ib-num ib-nowrap">{{ it.score }} 分 / 权重 {{ it.weight }}</span>
          </div>
          <div class="ib-duty-bar"><i :style="{ width: `${it.score}%`, background: barColor(it.score) }" /></div>
          <div class="ib-duty-ev">证据：{{ it.evidence }}</div>
        </div>
      </div>
    </div>
    <div v-else class="ib-empty">当前筛选范围内暂无履职评价数据</div>
  </section>
</template>

<script setup lang="ts">
// 团队负载与 PK 排行同源：都用 /oa/task/report/team-summary，避免两张榜互相矛盾。
import { computed } from 'vue';

interface TeamRow {
  name: string;
  total: number;
  done: number;
  doing: number;
  overdue: number;
}

const props = defineProps<{ teams: TeamRow[]; loading: boolean }>();
const emit = defineEmits<{ (e: 'all'): void }>();

defineOptions({ name: 'WorkbenchTeamOverview' });

const maxLoad = computed(() => Math.max(1, ...props.teams.map(team => team.total)));
const ranked = computed(() => [...props.teams].sort((a, b) => b.done - a.done || b.total - a.total).slice(0, 5));

function percent(part: number, total: number): number {
  return total ? Math.round((part / total) * 100) : 0;
}

function loadPercent(team: TeamRow): number {
  return Math.round((team.total / maxLoad.value) * 100);
}
</script>

<template>
  <section class="iw-panel">
    <div class="iw-panel-head">
      <h3 class="iw-panel-title">团队任务负载</h3>
      <button type="button" class="iw-link" @click="emit('all')">任务工作台 →</button>
    </div>

    <NSpin :show="loading" size="small">
      <p v-if="!teams.length" class="iw-empty">暂无团队任务数据</p>
      <template v-else>
        <div v-for="team in teams.slice(0, 5)" :key="team.name" class="iw-load-row">
          <div class="iw-load-head">
            <span>{{ team.name }}</span>
            <span>{{ team.total }} 项 · 逾期 {{ team.overdue }}</span>
          </div>
          <div class="iw-meter">
            <NProgress type="line" :percentage="loadPercent(team)" :height="6" :show-indicator="false" />
            <span class="iw-meter-value">{{ percent(team.done, team.total) }}%</span>
          </div>
        </div>

        <div class="iw-panel-subhead">完成排行</div>
        <div v-if="!ranked.length" class="iw-empty">暂无可排行数据</div>
        <div v-else class="iw-rank">
          <div v-for="(team, index) in ranked" :key="team.name" class="iw-rank-row">
            <span class="iw-rank-no">{{ index + 1 }}</span>
            <span class="iw-rank-name">{{ team.name }}</span>
            <span class="iw-rank-value">{{ team.done }} / {{ team.total }}</span>
          </div>
        </div>
      </template>
    </NSpin>
  </section>
</template>

<style scoped>
.iw-load-row {
  padding: 7px 0;
}
.iw-load-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.iw-load-head span:last-child {
  color: var(--iw-muted);
  font-variant-numeric: tabular-nums;
}
.iw-panel-subhead {
  margin: 14px 0 8px;
  padding-top: 12px;
  font-size: 13px;
  font-weight: 600;
  border-top: 1px solid var(--iw-border-soft);
}
</style>

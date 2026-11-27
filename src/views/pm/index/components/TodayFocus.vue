<script setup lang="ts">
// 20261127-chenweihua：总览右栏「今日关注」——到期任务/待审批/高分风险，行动优先首屏可见
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import type { PmChange, PmRisk, PmTask, PmWorklog } from '@/types/api/pm';
import { todayStr } from './pmData';

const props = defineProps<{
  dueTasks: PmTask[];
  worklogs: PmWorklog[];
  changes: PmChange[];
  risks: PmRisk[];
  projectNames: Record<string, string>;
  loading: boolean;
  error: boolean;
}>();

const emit = defineEmits<{ (e: 'retry'): void }>();
const router = useRouter();
const today = todayStr();

const dueShown = computed(() => props.dueTasks.slice(0, 4));
const approvalRows = computed(() => {
  const wl = props.worklogs.slice(0, 3).map(w => ({
    key: `w-${w.id}`,
    title: `${w.userName || '成员'} 提交工时 ${Number(w.hours)}h`,
    sub: `${w.workDate} · ${props.projectNames[String(w.projectId)] || '项目'}`
  }));
  const rest = Math.max(0, 3 - wl.length);
  const ch = props.changes.slice(0, rest).map(c => ({
    key: `c-${c.id}`,
    title: c.title,
    sub: `变更待决议 · ${props.projectNames[String(c.projectId)] || '项目'}`
  }));
  return [...wl, ...ch];
});
const approvalCount = computed(() => props.worklogs.length + props.changes.length);
const riskShown = computed(() => props.risks.slice(0, 3));

function go(path: string) {
  router.push(path);
}
function goTask(t: PmTask) {
  go(`/pm/projects/detail/${t.projectId}?tab=tasks`);
}
function goRisk(r: PmRisk) {
  go(`/pm/projects/detail/${r.projectId}?tab=risks`);
}
function dueText(t: PmTask): string {
  const end = t.plannedEnd || '';
  return end < today ? `${end} 已逾期` : `${end} 今日到期`;
}
</script>

<template>
  <div class="pv-panel">
    <div class="pv-panel-head">
      <h3 class="pv-panel-title">今日关注</h3>
      <span class="pv-panel-extra">{{ today }}</span>
    </div>

    <NAlert v-if="error" type="error" title="待办数据加载失败">
      <button type="button" class="pv-link" @click="emit('retry')">重试</button>
    </NAlert>
    <NSpin v-else :show="loading" size="small">
      <!-- 20261127-chenweihua：三块待办各占一个页签，右栏不用再竖向滚三段；页签上带条数 -->
      <NTabs type="line" animated size="small" class="focus-tabs">
        <NTabPane name="due">
          <template #tab>
            到期任务
            <span class="focus-count">{{ dueTasks.length }}</span>
          </template>
          <p v-if="!dueShown.length" class="focus-empty">今日无到期任务</p>
          <button v-for="t in dueShown" :key="t.id" type="button" class="pv-row" @click="goTask(t)">
            <span class="pv-row-main">
              <strong>{{ t.title }}</strong>
              <span :class="{ overdue: String(t.plannedEnd) < today }">{{ dueText(t) }}</span>
            </span>
          </button>
        </NTabPane>

        <NTabPane name="approvals">
          <template #tab>
            待我审批
            <span class="focus-count">{{ approvalCount }}</span>
          </template>
          <p v-if="!approvalRows.length" class="focus-empty">审批队列已清空</p>
          <button
            v-for="r in approvalRows"
            :key="r.key"
            type="button"
            class="pv-row"
            @click="go('/pm/my?tab=approvals')"
          >
            <span class="pv-row-main">
              <strong>{{ r.title }}</strong>
              <span>{{ r.sub }}</span>
            </span>
          </button>
          <button
            v-if="approvalCount > approvalRows.length"
            type="button"
            class="pv-link"
            @click="go('/pm/my?tab=approvals')"
          >
            全部 {{ approvalCount }} 条 →
          </button>
        </NTabPane>

        <NTabPane name="risks">
          <template #tab>
            高分风险
            <span class="focus-count">{{ risks.length }}</span>
          </template>
          <p v-if="!riskShown.length" class="focus-empty">暂无高分风险</p>
          <button v-for="r in riskShown" :key="r.id" type="button" class="pv-row" @click="goRisk(r)">
            <span class="pv-row-main">
              <strong>{{ r.description }}</strong>
              <span>{{ projectNames[String(r.projectId)] || '项目' }} · 评分 {{ Number(r.score ?? 0) }}</span>
            </span>
            <span class="risk-score">{{ Number(r.score ?? 0) }}</span>
          </button>
        </NTabPane>
      </NTabs>
    </NSpin>
  </div>
</template>

<style scoped>
/* 20261127-chenweihua：页签版今日关注——取消原来的三段分隔线堆叠，改为页签切换 */
.focus-tabs {
  margin-top: -4px;
}
.focus-count {
  margin-left: 4px;
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.focus-empty {
  margin: 0;
  padding: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.overdue {
  color: var(--pv-error);
}
.risk-score {
  flex: 0 0 auto;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-error);
  font-variant-numeric: tabular-nums;
}
</style>

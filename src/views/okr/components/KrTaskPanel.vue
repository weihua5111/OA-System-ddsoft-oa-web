<script setup lang="ts">
/**
 * OKR · KR↔ 任务关联面板（M11，🔴 只读）
 *
 * 20261010-chenweihua（核心红线 v3.1 §2）：
 * 任务进度是来自任务域的**只读快照**，OKR 永不回写 KR.currentValue 或评分。
 * 因此当「任务全部完成但 KR 未达标」时，本组件只出警示 + 「去更新指标值」按钮，
 * 由人确认后再走打卡流程，绝不在此处自动改分。
 *
 * 20261106-chenweihua：数据形状换成后端真实视图 ——
 * 1. 行数据用 `OkrChainTask`（`GET /okr/chain/kr/{id}` 的 tasks），
 *    旧的 `OkrTaskLink.taskTitle/taskProgress` 字段后端根本不存在（关联表只有 linkType）。
 * 2. 红线判定优先用后端 `LinkSuggestion.suggestUpdate`：它已把「全完成 / 里程碑全达成」
 *    算好，前端重复算只会和后端对不上；只有页面没传 suggestion 时才本地兜底算一次。
 * 3. `linkType` 是小写码 `support | milestone`（旧代码比 'MILESTONE' 恒为 false）。
 */
import { computed } from 'vue';
import { NAlert, NButton, NEmpty } from 'naive-ui';
import { isTaskDoneButKrUnmet, krProgressPercent } from '@/views/okr/utils/score';
import { PLACEHOLDER, formatMetricValue } from '@/views/okr/utils/format';
import { TASK_LINK_TYPE_LABEL } from '@/types/api/okr';
import type { OkrChainTask, OkrKeyResult, OkrLinkSuggestion } from '@/types/api/okr';
import ProgressRing from './ProgressRing.vue';

const props = withDefaults(
  defineProps<{
    /** 关联任务只读快照（来自链路视图） */
    tasks: OkrChainTask[];
    /** 所属 KR，用于判断是否已达标 */
    kr: OkrKeyResult;
    /** 后端算好的关联信号；为 null 表示页面没取到，此时本地兜底判定 */
    suggestion?: OkrLinkSuggestion | null;
    /** 是否加载中 */
    loading?: boolean;
    /** 「去更新指标值」回调（通常跳打卡页） */
    onUpdateMetric?: () => void;
  }>(),
  { suggestion: null, loading: false, onUpdateMetric: undefined }
);

/** KR 达成进度 0-100：后端已算好，前端不再由 start/target/current 反推 */
const krProgress = computed(() => krProgressPercent(props.kr));

/** 🔴 红线判定：任务全完成但 KR 未达标 */
const needMetricUpdate = computed(() => {
  if (props.suggestion) return props.suggestion.suggestUpdate;
  return isTaskDoneButKrUnmet({
    taskProgressList: props.tasks.map(t => t.progress),
    krProgress: krProgress.value
  });
});

const avgTaskProgress = computed(() => {
  if (props.tasks.length === 0) return 0;
  return props.tasks.reduce((sum, t) => sum + t.progress, 0) / props.tasks.length;
});

const doneCount = computed(() => props.tasks.filter(t => t.finished || t.progress >= 100).length);

const overdueCount = computed(() => props.tasks.filter(t => t.overdue).length);
</script>

<template>
  <div class="okr-kr-task-panel">
    <NSkeleton v-if="loading" :repeat="3" />
    <template v-else>
      <NAlert v-if="needMetricUpdate" class="okr-kr-task-panel__alert" type="warning" :bordered="false">
        <div class="okr-kr-task-panel__alert-body">
          <p class="okr-kr-task-panel__alert-title">任务完成不等于 KR 达成</p>
          <p class="okr-kr-task-panel__alert-desc">
            该 KR 关联的 {{ tasks.length }} 个任务已全部完成（{{ doneCount }}/{{ tasks.length }}），但当前指标值仍为
            {{ formatMetricValue(kr.currentValue, kr.unit) }}，未达到目标
            {{ formatMetricValue(kr.targetValue, kr.unit) }}（达成 {{ krProgress }}%）。
            请更新当前指标值，或说明任务完成但指标未达成的原因。
          </p>
          <NButton size="small" type="primary" ghost @click="onUpdateMetric?.()">去更新指标值</NButton>
        </div>
      </NAlert>

      <div class="okr-kr-task-panel__summary">
        <ProgressRing
          :value="avgTaskProgress"
          :size="72"
          :stroke-width="7"
          :value-text="`${doneCount}/${tasks.length}`"
          label="任务完成"
        />
        <p class="okr-kr-task-panel__summary-text">
          关联任务 {{ tasks.length }} 个，已完成 {{ doneCount }} 个，逾期 {{ overdueCount }} 个，任务平均进度
          {{ avgTaskProgress.toFixed(0) }}%。
          <span class="okr-kr-task-panel__readonly">任务进度为只读快照，不会自动写入 KR 指标。</span>
        </p>
      </div>

      <NEmpty v-if="!tasks.length" description="该 KR 暂未关联任务" size="small" />
      <ul v-else class="okr-kr-task-panel__list">
        <li v-for="task in tasks" :key="task.taskId" class="okr-kr-task-panel__item">
          <div class="okr-kr-task-panel__item-main">
            <span class="okr-kr-task-panel__item-title">{{ task.title }}</span>
            <span class="okr-kr-task-panel__item-meta">
              {{ task.taskNo || PLACEHOLDER }} ·
              {{ task.linkType ? TASK_LINK_TYPE_LABEL[task.linkType] : '未标类型' }}
              <em v-if="task.overdue" class="okr-kr-task-panel__overdue">已逾期</em>
            </span>
          </div>
          <span class="okr-kr-task-panel__item-progress">{{ task.progress }}%</span>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.okr-kr-task-panel {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.okr-kr-task-panel__alert-body {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  align-items: flex-start;
}

.okr-kr-task-panel__alert-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.okr-kr-task-panel__alert-desc {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
}

.okr-kr-task-panel__summary {
  display: flex;
  align-items: center;
  gap: var(--okr-space-gap);
}

.okr-kr-task-panel__summary-text {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
}

.okr-kr-task-panel__readonly {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-kr-task-panel__list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-kr-task-panel__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--okr-space-gap);
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
  background: var(--okr-surface);
  cursor: default;
  transition: border-color 0.2s ease;
}

.okr-kr-task-panel__item:hover {
  border-color: var(--okr-border-strong);
}

.okr-kr-task-panel__item-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.okr-kr-task-panel__item-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--okr-text);
}

.okr-kr-task-panel__item-meta {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-kr-task-panel__overdue {
  margin-left: var(--okr-space-inline);
  font-style: normal;
  color: var(--okr-danger);
}

.okr-kr-task-panel__item-progress {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--okr-text-secondary);
}
</style>

<script setup lang="ts">
/**
 * OKR 目标卡片视图单卡
 * 20261104-chenweihua:从 objective/index.vue 拆出，避免 index.vue 因卡片视图模板膨胀超 500 行。
 * 复用全局 .okr-card 样式类（okr-theme.css），不另写卡片边框/阴影。
 *
 * 20261106-chenweihua：接线真实契约。目标实体没有 mock 时代的 `objectiveLevel`
 * （COMPANY/DEPT/TEAM）—— 层级是后端按 parentId 算出的数字 `level`，
 * 类型列是 `objectiveType`（committed 承诺型 / aspirational 挑战型，与 KR 同一套码）。
 */
import { computed } from 'vue';
import { KR_TYPE_LABEL } from '@/types/api/okr';
import { PLACEHOLDER } from '@/views/okr/utils/format';
import type { OkrObjective } from '@/types/api/okr';
import StatusBadge from './StatusBadge.vue';
import KrWeightBar from './KrWeightBar.vue';

const props = defineProps<{
  /** 目标实体 */
  objective: OkrObjective;
  /** 该目标下 KR 数量 */
  krCount: number;
  /** 汇总分进度 0-100；null = 无可评分 KR，前端加权算出，不落库 */
  score: number | null;
}>();

/** 父组件决定点击行为（跳详情），卡片自身不持有路由 */
const emit = defineEmits<{
  (e: 'click', id: string): void;
}>();

const typeLabel = computed(() => {
  const type = props.objective.objectiveType;
  return type ? KR_TYPE_LABEL[type] : PLACEHOLDER;
});
</script>

<template>
  <div class="okr-card" @click="emit('click', objective.id)">
    <div class="okr-card__head">
      <h3 class="okr-card__title">{{ objective.title }}</h3>
      <StatusBadge :status="objective.status" size="tiny" />
    </div>
    <p class="okr-card__meta">
      {{ objective.ownerName || PLACEHOLDER }}
      <span class="okr-card__dot">·</span>
      第 {{ objective.level }} 级
      <span class="okr-card__dot">·</span>
      {{ typeLabel }}
      <span class="okr-card__dot">·</span>
      {{ krCount }} 个 KR
    </p>
    <KrWeightBar :achievement="score" compact />
  </div>
</template>

<style scoped>
.okr-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-field);
}
</style>

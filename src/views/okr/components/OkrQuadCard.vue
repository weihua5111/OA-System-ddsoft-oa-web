<script setup lang="ts">
/**
 * OKR · 复盘四象限（草稿 / 已保存复盘共用）
 *
 * 20261010-chenweihua:
 * - 抽成独立组件的原因是**行数门禁**：review/index.vue 原本已504 行（已超限），
 *   接入新建弹窗后若继续内联四象限会涨到 560+ 行，门禁直接打回；
 * - 四象限（Keep / Improve / Learn / Next）是复盘的固定骨架，草稿态与已保存态
 *   只是「能不能编辑最后一项」与「有没有放弃按钮」的区别，故复用同一份结构，
 *   避免两处骨架各自演化后文案漂移。
 */
import type { OkrReview } from '@/types/api/okr';

defineProps<{
  review: OkrReview;
  /** 草稿态可编辑「下季怎么改」，已保存态只读 */
  editable?: boolean;
}>();

const emit = defineEmits<{ (e: 'discard'): void }>();
</script>

<template>
  <div class="okr-quad">
    <div class="okr-quad__item okr-quad__item--keep">
      <p class="okr-quad__title">做成了什么</p>
      <p class="okr-quad__text">{{ review.keepContent || '（空）' }}</p>
    </div>
    <div class="okr-quad__item okr-quad__item--improve">
      <p class="okr-quad__title">没做成什么</p>
      <p class="okr-quad__text">{{ review.improveContent || '（空）' }}</p>
    </div>
    <div class="okr-quad__item okr-quad__item--learn">
      <p class="okr-quad__title">学到了什么</p>
      <p class="okr-quad__text">{{ review.learnContent || '（空）' }}</p>
    </div>
    <div class="okr-quad__item okr-quad__item--next">
      <p class="okr-quad__title">下季怎么改</p>
      <NInput v-if="editable" type="textarea" :rows="3" placeholder="根据上季经验，本季要改的具体动作" />
      <p v-else class="okr-quad__text">（保存于复盘表单）</p>
    </div>
    <NButton v-if="editable" size="tiny" @click="emit('discard')">放弃草稿</NButton>
  </div>
</template>

<style scoped>
/* 20261010-chenweihua:四象限等高卡靠 grid 实现，不引任何布局库 */
.okr-quad {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-quad__item {
  padding: 12px var(--okr-space-gap);
  border-radius: var(--okr-radius-control);
  min-height: 88px;
}

/* 20261010-chenweihua:四象限语义色 —— Keep 绿 / Improve 红 / Learn 蓝 / Next 橙，
   取自 style/okr-theme.css 的语义 token，不硬编码 hex。 */
.okr-quad__item--keep {
  background: var(--okr-success-subtle);
}

.okr-quad__item--improve {
  background: var(--okr-danger-subtle);
}

.okr-quad__item--learn {
  background: var(--okr-primary-subtle);
}

.okr-quad__item--next {
  background: var(--okr-warning-subtle);
}

.okr-quad__title {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-quad__text {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
  white-space: pre-line;
}
</style>

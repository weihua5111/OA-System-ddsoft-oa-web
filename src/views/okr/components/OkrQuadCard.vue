<script setup lang="ts">
/**
 * OKR · 复盘四象限（只读展示）
 *
 * 20261106-chenweihua：三处对齐后端 ——
 * 1. 🔴 四个维度的字段名是 `goodPoints / badPoints / learnings / nextActions`
 *    （契约 §4.8 的 F17：`keepContent→goodPoints`、`improveContent→badPoints`、
 *    `learnContent→learnings`，并补上前端缺失的 `nextActions`）。
 *    旧组件读的三个字段在 `OkrReview` 上根本不存在，所以四块卡**全部显示「（空）」**，
 *    而数据其实就在另外四个键里。
 * 2. 删掉 `editable` 分支里那个 textarea：它既没绑值也没 emit，
 *    用户在草稿卡里敲的字提交时不会带上 —— 那是个看起来能填、实际丢弃输入的假控件。
 *    编辑一律走 `OkrReviewForm`，本页只负责看。
 * 3. 「下季怎么改」从占位文案「（保存于复盘表单）」改成真实读取 `nextActions`。
 */
import { PLACEHOLDER } from '@/views/okr/utils/format';
import type { OkrReview } from '@/types/api/okr';

defineProps<{
  review: OkrReview;
}>();

/** 四象限骨架：标题固定，字段与后端列名一一对应 */
const QUADRANTS: { key: keyof OkrReview; title: string; tone: string }[] = [
  { key: 'goodPoints', title: '做成了什么（Keep）', tone: 'keep' },
  { key: 'badPoints', title: '没做成什么（Improve）', tone: 'improve' },
  { key: 'learnings', title: '学到了什么（Learn）', tone: 'learn' },
  { key: 'nextActions', title: '下季怎么改（Next）', tone: 'next' }
];

function textOf(review: OkrReview, key: keyof OkrReview): string {
  const value = review[key];
  // 🔴 空的维度显示统一空值记号：界面不编「（未填写）」这种自造说法
  return typeof value === 'string' && value.trim() ? value : PLACEHOLDER;
}
</script>

<template>
  <div class="okr-quad">
    <div v-for="item in QUADRANTS" :key="item.key" class="okr-quad__item" :class="`okr-quad__item--${item.tone}`">
      <p class="okr-quad__title">{{ item.title }}</p>
      <p class="okr-quad__text">{{ textOf(review, item.key) }}</p>
    </div>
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

/* 四象限语义色 —— Keep 绿 / Improve 红 / Learn 蓝 / Next 橙，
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

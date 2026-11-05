<script setup lang="ts">
/**
 * OKR 时间线统一条目
 * 20261104-chenweihua:变更留痕、打卡记录、复盘时间轴等多处都需要「左时间点 + 右内容」结构，
 * 收敛为一个组件避免每条时间线各写一套 CSS。
 */
withDefaults(
  defineProps<{
    /** 时间文本（已格式化字符串） */
    time: string;
    /** 条目标题 */
    title: string;
    /** 标题下方的描述内容 */
    description?: string;
    /** 类型：影响左侧时间点的颜色 */
    type?: 'default' | 'success' | 'warning' | 'error';
  }>(),
  { description: '', type: 'default' }
);
</script>

<template>
  <div class="okr-timeline-item">
    <span class="okr-timeline-item__dot" :class="`okr-timeline-item__dot--${type}`" aria-hidden="true" />
    <div class="okr-timeline-item__body">
      <div class="okr-timeline-item__head">
        <span class="okr-timeline-item__title">{{ title }}</span>
        <span class="okr-timeline-item__time">{{ time }}</span>
      </div>
      <p v-if="description" class="okr-timeline-item__desc">{{ description }}</p>
    </div>
  </div>
</template>

<style scoped>
.okr-timeline-item {
  display: flex;
  align-items: flex-start;
  gap: var(--okr-space-gap);
}

.okr-timeline-item__dot {
  width: 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--okr-info);
}

.okr-timeline-item__dot--success {
  background: var(--okr-success);
}

.okr-timeline-item__dot--warning {
  background: var(--okr-warning);
}

.okr-timeline-item__dot--error {
  background: var(--okr-danger);
}

.okr-timeline-item__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.okr-timeline-item__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--okr-space-gap);
}

.okr-timeline-item__title {
  font-size: 14px;
  font-weight: 500;
  color: var(--okr-text);
}

.okr-timeline-item__time {
  font-size: 11px;
  color: var(--okr-text-tertiary);
  white-space: nowrap;
  flex-shrink: 0;
}

.okr-timeline-item__desc {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-tertiary);
}
</style>

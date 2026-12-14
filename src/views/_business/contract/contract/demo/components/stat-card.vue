<script setup lang="ts">
import { NCard, NIcon } from 'naive-ui';
import { ArrowRightOutlined } from '@vicons/antd';
import { formatMoneyShort } from '../utils/format';
import type { StatCardData } from '../types';

defineProps<{
  card: StatCardData;
  caption?: string;
  clickable?: boolean;
}>();
const emit = defineEmits<{ (e: 'click'): void }>();
</script>

<template>
  <NCard
    class="stat-card enterprise-card"
    :bordered="false"
    :style="{ cursor: clickable ? 'pointer' : 'default' }"
    @click="clickable && emit('click')"
  >
    <div class="stat-head">
      <span class="stat-label">{{ card.label }}</span>
      <span
        v-if="$slots.icon"
        class="stat-icon"
        :style="{ background: (card.color ?? '#315efb') + '14', color: card.color }"
      >
        <NIcon :size="15"><slot name="icon" /></NIcon>
      </span>
    </div>
    <div class="stat-value-row">
      <span v-if="card.prefix" class="stat-prefix">{{ card.prefix }}</span>
      <span class="stat-value numeric" :style="{ color: card.color }">{{ formatMoneyShort(card.value) }}</span>
      <span v-if="card.suffix" class="stat-suffix">{{ card.suffix }}</span>
    </div>
    <div class="stat-foot">
      <span class="stat-caption">{{ caption ?? '企业级合同运营口径' }}</span>
      <span v-if="clickable" class="stat-more"><NIcon :size="11" :component="ArrowRightOutlined" /></span>
    </div>
  </NCard>
</template>

<style scoped>
.stat-card {
  position: relative;
  overflow: hidden;
  transition:
    box-shadow 0.18s ease,
    transform 0.18s ease;
}
.stat-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, v-bind("(card.color ?? '#315efb')") 0%, transparent 78%);
  opacity: 0.85;
}
.stat-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 24px rgba(19, 33, 68, 0.08);
}
.stat-card :deep(.n-card__content) {
  padding: 18px 18px 15px;
}
.stat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}
.stat-label {
  font-size: 13px;
  color: var(--ink-secondary);
  font-weight: 550;
}
.stat-icon {
  width: 27px;
  height: 27px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.stat-value-row {
  display: flex;
  align-items: baseline;
  gap: 3px;
  margin-bottom: 12px;
}
.stat-prefix {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink-muted);
  margin-right: 2px;
}
.stat-value {
  font-size: 27px;
  font-weight: 750;
  letter-spacing: -0.02em;
  line-height: 1.1;
}
.stat-suffix {
  font-size: 12px;
  color: var(--ink-muted);
  margin-left: 4px;
}
.stat-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.stat-caption {
  font-size: 12px;
  color: var(--ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.stat-more {
  color: #b3bdd0;
  display: inline-flex;
  transition:
    color 0.16s,
    transform 0.16s;
}
.stat-card:hover .stat-more {
  color: var(--brand);
  transform: translateX(2px);
}
</style>

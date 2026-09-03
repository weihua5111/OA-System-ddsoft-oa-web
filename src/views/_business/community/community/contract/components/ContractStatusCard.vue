<script setup lang="ts">
/**
 * 合同状态统计卡片组件
 * @author chenweihua
 */
import { computed } from 'vue';
import type { ContractStatusStat } from '@/service/api/contract-types';

defineOptions({ name: 'ContractStatusCard' });

interface Props {
  stats: ContractStatusStat[];
}

const props = withDefaults(defineProps<Props>(), {
  stats: () => []
});

const statusColors = [
  '#52c41a', // 绿色 - 履行中
  '#faad14', // 黄色 - 有风险
  '#ff4d4f', // 红色 - 已违约
  '#1890ff', // 蓝色 - 即将到期
  '#722ed1'  // 紫色 - 已到期
];

function getColor(index: number): string {
  return statusColors[index % statusColors.length];
}
</script>

<template>
  <div class="status-cards">
    <div
      v-for="(item, index) in stats"
      :key="item.id"
      class="status-card-item"
      @click="$emit('card-click', item)"
     role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
      <div class="status-card-content">
        <div class="status-progress">
          <n-progress
            type="circle"
            :percentage="item.percent"
            :color="getColor(index)"
            :stroke-width="8"
            :size="70"
          >
            <span class="percent-text">{{ item.percent }}%</span>
          </n-progress>
        </div>
        <div class="status-info">
          <div class="status-name">{{ item.name }}</div>
          <div class="status-num" :style="{ color: getColor(index) }">
            {{ item.num }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.status-cards {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.status-card-item {
  flex: 1;
  min-width: 150px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  border: 1px solid var(--n-border-color);
}

.status-card-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.status-card-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.status-info {
  flex: 1;
}

.status-name {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-bottom: 4px;
}

.status-num {
  font-size: 22px;
  font-weight: 700;
}

.percent-text {
  font-size: 14px;
  font-weight: 600;
}
</style>

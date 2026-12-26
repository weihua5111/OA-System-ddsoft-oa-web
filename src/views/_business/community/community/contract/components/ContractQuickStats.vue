<script setup lang="ts">
/**
 * 合同快捷统计卡片组件
 * @author chenweihua
 */
import { computed } from 'vue';
import type { ContractHomeStats } from '@/service/api/contract-types';

// 20261226 p04：contract-types.ts 中 canyu/riskContract 被行内注释误吞（service 层问题，
// 已在汇报中列出），视图侧以交叉类型补齐这两个统计字段，运行时数据形状不变。
// daishou/yifu 为 service 类型中的必填字段，但本卡片只消费 6 个统计项，
// 默认值工厂与部分后端响应可能不带这两个字段，视图侧将其放宽为可选。
type QuickStats = Omit<ContractHomeStats, 'daishou' | 'yifu'> &
  Partial<Pick<ContractHomeStats, 'daishou' | 'yifu'>> & {
    canyu?: number;
    riskContract?: number;
  };

const props = withDefaults(defineProps<Props>(), {
  stats: () => ({
    myCreate: 0,
    caosong: 0,
    canyu: 0,
    expiringSoon: 0,
    riskContract: 0,
    archived: 0
  })
});

defineOptions({ name: 'ContractQuickStats' });

interface Props {
  stats: QuickStats;
}

const statItems = computed(() => [
  { id: 1, name: '我创建的合同', total: props.stats.myCreate, color: '#1890ff' },
  { id: 2, name: '抄送我的合同', total: props.stats.caosong, color: '#722ed1' },
  { id: 3, name: '我参与的合同', total: props.stats.canyu, color: '#52c41a' },
  { id: 4, name: '即将到期的合同', total: props.stats.expiringSoon, color: '#faad14' },
  { id: 5, name: '风险合同', total: props.stats.riskContract, color: '#f5222d' },
  { id: 6, name: '归档合同', total: props.stats.archived, color: '#8c8c8c' }
]);
</script>

<template>
  <div class="quick-stats">
    <div
      v-for="item in statItems"
      :key="item.id"
      class="stat-card"
      role="button"
      tabindex="0"
      @click="$emit('stat-click', item)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div class="stat-content">
        <div class="stat-name" :style="{ color: item.color }">{{ item.name }}</div>
        <div class="stat-total" :style="{ color: item.color }">{{ item.total }}</div>
      </div>
      <div class="stat-icon" :style="{ backgroundColor: item.color + '15' }">
        <icon-park-outline-file-search :style="{ color: item.color }" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.quick-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.stat-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
  border: 1px solid var(--n-border-color);
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.stat-content {
  flex: 1;
}

.stat-name {
  font-size: 13px;
  margin-bottom: 4px;
}

.stat-total {
  font-size: 24px;
  font-weight: 700;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}
</style>

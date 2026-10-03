<script setup lang="ts">
/**
 * 收款统计卡片组件
 * @author chenweihua
 */
import { computed } from 'vue';

const props = withDefaults(defineProps<Props>(), {
  quarter: 1,
  stats: () => ({
    daishou: 0,
    yishou: 0,
    yingfu: 0,
    yifu: 0
  })
});

defineOptions({ name: 'ContractMoneyCard' });

interface Props {
  stats: {
    daishou: number;
    yishou: number;
    yingfu: number;
    yifu: number;
  };
  quarter?: number;
}

const quarterName = computed(() => {
  const names = ['第一季度', '第二季度', '第三季度', '第四季度'];
  return names[(props.quarter - 1) % 4] || '第一季度';
});

function formatMoney(amount: number): string {
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(2)}万`;
  }
  return amount.toFixed(2);
}
</script>

<template>
  <NCard class="money-card">
    <template #header>
      <div class="card-header">
        <NDropdown
          trigger="click"
          :options="[{ label: '第一季度' }, { label: '第二季度' }, { label: '第三季度' }, { label: '第四季度' }]"
          @select="key => $emit('quarter-change', key)"
        >
          <NButton text>
            {{ quarterName }}
            <template #icon>
              <icon-park-outline-down />
            </template>
          </NButton>
        </NDropdown>
      </div>
    </template>

    <div class="money-content">
      <div class="money-row">
        <div class="money-item income">
          <div class="money-value">{{ formatMoney(stats.daishou) }}</div>
          <div class="money-label">待收款</div>
        </div>
        <div class="divider"></div>
        <div class="money-item income">
          <div class="money-value">{{ formatMoney(stats.yishou) }}</div>
          <div class="money-label">已收款</div>
        </div>
      </div>

      <div class="money-row">
        <div class="money-item expense">
          <div class="money-value">{{ formatMoney(stats.yingfu) }}</div>
          <div class="money-label">应付</div>
        </div>
        <div class="divider"></div>
        <div class="money-item expense">
          <div class="money-value">{{ formatMoney(stats.yifu) }}</div>
          <div class="money-label">已付</div>
        </div>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.money-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
}

.money-card :deep(.n-card-header) {
  padding: 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.card-header {
  display: flex;
  justify-content: center;
}

.card-header :deep(.n-button) {
  color: #fff;
  font-size: 14px;
}

.money-content {
  padding: 16px;
}

.money-row {
  display: flex;
  justify-content: space-around;
  align-items: center;
  padding: 8px 0;
}

.money-row:first-child {
  border-bottom: 1px solid rgba(255, 255, 255, 0.2);
}

.divider {
  width: 1px;
  height: 40px;
  background: rgba(255, 255, 255, 0.3);
}

.money-item {
  flex: 1;
  text-align: center;
}

.money-value {
  font-size: 20px;
  font-weight: 700;
  margin-bottom: 4px;
}

.money-label {
  font-size: 13px;
  opacity: 0.9;
}

.income .money-value {
  color: #ffd700;
}

.expense .money-value {
  color: #90caf9;
}
</style>

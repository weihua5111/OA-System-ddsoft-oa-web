<script setup lang="ts">
/**
 * 提醒面板组件
 * @author chenweihua
 */
import { ref } from 'vue';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'ReminderPanel' });

interface ReminderItem {
  id: string | number;
  title: string;
  type: 'payment' | 'expire' | 'matter';
  time: string;
  amount?: number;
}

const activeKey = ref('payment');

const paymentList = ref<ReminderItem[]>([
  { id: 1, title: '合同A应收款', type: 'payment', time: '2026-04-15', amount: 50000 },
  { id: 2, title: '合同B应付款', type: 'payment', time: '2026-04-20', amount: 30000 }
]);

const expireList = ref<ReminderItem[]>([
  { id: 3, title: '合同C即将到期', type: 'expire', time: '2026-04-10' },
  { id: 4, title: '合同D即将到期', type: 'expire', time: '2026-04-12' }
]);

const matterList = ref<ReminderItem[]>([
  { id: 5, title: '合同E验收节点', type: 'matter', time: '2026-04-08' }
]);

function handleTabChange(key: string) {
  activeKey.value = key;
}

function formatAmount(amount?: number): string {
  if (!amount) return '';
  return '¥' + amount.toLocaleString(getLocale());
}
</script>

<template>
  <div class="reminder-panel">
    <n-tabs v-model:value="activeKey" @update:value="handleTabChange">
      <n-tab name="payment">
        收付款提醒
        <n-badge :value="paymentList.length" :max="99" />
      </n-tab>
      <n-tab name="expire">
        到期提醒
        <n-badge :value="expireList.length" :max="99" />
      </n-tab>
      <n-tab name="matter">
        事项提醒
        <n-badge :value="matterList.length" :max="99" />
      </n-tab>
    </n-tabs>

    <div class="reminder-list">
      <template v-if="activeKey === 'payment'">
        <div v-for="item in paymentList" :key="item.id" class="reminder-item">
          <div class="reminder-info">
            <div class="reminder-title">{{ item.title }}</div>
            <div class="reminder-meta">
              <n-tag v-if="item.amount" type="warning" size="small">
                {{ formatAmount(item.amount) }}
              </n-tag>
              <span class="reminder-time">{{ item.time }}</span>
            </div>
          </div>
          <n-button text type="primary" size="small">
            <icon-park-outline-right />
          </n-button>
        </div>
        <div v-if="paymentList.length === 0" class="empty-text">暂无提醒</div>
      </template>

      <template v-if="activeKey === 'expire'">
        <div v-for="item in expireList" :key="item.id" class="reminder-item">
          <div class="reminder-info">
            <div class="reminder-title">{{ item.title }}</div>
            <div class="reminder-meta">
              <n-tag type="error" size="small">即将到期</n-tag>
              <span class="reminder-time">{{ item.time }}</span>
            </div>
          </div>
          <n-button text type="primary" size="small">
            <icon-park-outline-right />
          </n-button>
        </div>
        <div v-if="expireList.length === 0" class="empty-text">暂无提醒</div>
      </template>

      <template v-if="activeKey === 'matter'">
        <div v-for="item in matterList" :key="item.id" class="reminder-item">
          <div class="reminder-info">
            <div class="reminder-title">{{ item.title }}</div>
            <div class="reminder-meta">
              <n-tag type="info" size="small">事项</n-tag>
              <span class="reminder-time">{{ item.time }}</span>
            </div>
          </div>
          <n-button text type="primary" size="small">
            <icon-park-outline-right />
          </n-button>
        </div>
        <div v-if="matterList.length === 0" class="empty-text">暂无提醒</div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.reminder-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.reminder-list {
  flex: 1;
  overflow-y: auto;
  margin-top: 12px;
}

.reminder-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border-radius: 8px;
  background: var(--n-color);
  margin-bottom: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.reminder-item:hover {
  background: var(--n-color-hover);
}

.reminder-info {
  flex: 1;
}

.reminder-title {
  font-size: 14px;
  color: var(--n-text-color);
  margin-bottom: 4px;
}

.reminder-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.reminder-time {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.empty-text {
  padding: 40px 0;
  text-align: center;
  color: var(--n-text-color-3);
}
</style>

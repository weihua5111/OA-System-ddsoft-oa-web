<script setup lang="ts">
// 20261127-chenweihua：广场右侧积分卡——突出可用余额，补充赚分规则，弱化总/冻结。
import { useRouter } from 'vue-router';
import { AddOutline, WalletOutline } from '@vicons/ionicons5';
import type { PointsAccountVO } from '@/types/api/answer';
import { formatCount } from '../utils/time';

defineProps<{ account: PointsAccountVO | null; loading: boolean }>();

defineOptions({ name: 'PointsSidePanel' });

const router = useRouter();

function goAsk() {
  router.push('/answer/ask');
}

function goMy() {
  router.push('/answer/my');
}
</script>

<template>
  <div class="answer-panel points-panel">
    <div class="answer-panel__title">
      <span class="panel-title">
        <NIcon :component="WalletOutline" :size="17" />
        我的积分
      </span>
      <NButton text size="tiny" @click="goMy">明细</NButton>
    </div>
    <NSpin :show="loading" size="small">
      <div class="points-available-box">
        <span class="points-available-label">可用积分</span>
        <span class="points-available-value">{{ account ? formatCount(account.availablePoints) : '--' }}</span>
        <span class="points-sub">
          总积分 {{ account ? formatCount(account.totalPoints) : '--' }} · 冻结
          {{ account ? formatCount(account.frozenPoints) : '--' }}
        </span>
      </div>
      <ul class="points-rules">
        <li>
          <span>发布提问</span>
          <span class="points-rule-delta">+2</span>
        </li>
        <li>
          <span>发布回答</span>
          <span class="points-rule-delta">+5</span>
        </li>
        <li>
          <span>回答被采纳</span>
          <span class="points-rule-delta">+10</span>
        </li>
      </ul>
    </NSpin>
    <div class="panel-actions">
      <NButton type="primary" block @click="goAsk">
        <template #icon>
          <NIcon :component="AddOutline" />
        </template>
        我要提问
      </NButton>
      <NButton quaternary block size="small" @click="goMy">查看积分明细</NButton>
    </div>
  </div>
</template>

<style scoped>
.panel-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.points-available-box {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 14px 14px 12px;
  border-radius: calc(var(--app-radius) - 2px);
  background: rgb(var(--primary-color) / 0.09);
}
.points-available-label {
  font-size: 12px;
  color: rgb(var(--primary-color));
}
.points-available-value {
  font-size: 30px;
  font-weight: 700;
  line-height: 1.15;
  color: rgb(var(--primary-color));
  font-variant-numeric: tabular-nums;
}
.points-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--text-3);
}
.points-rules {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  color: var(--text-2);
}
.points-rules li {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.points-rule-delta {
  color: var(--answer-success);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.panel-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
}
</style>

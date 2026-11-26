<script setup lang="ts">
// 20261126-chenweihua：问答广场右侧积分栏——余额/冻结/可用 + 我的积分入口 + 提问按钮
import { useRouter } from 'vue-router';
import { AddOutline, WalletOutline } from '@vicons/ionicons5';
import type { PointsAccountVO } from '@/types/api/answer';

defineProps<{ account: PointsAccountVO | null; loading: boolean }>();

defineOptions({ name: 'PointsSidePanel' });

const router = useRouter();

/** 提问/我的页走 path push（T19 接线保证可达） */
function goAsk() {
  router.push('/answer/ask');
}

function goMy() {
  router.push('/answer/my');
}
</script>

<template>
  <NCard size="small" class="points-panel">
    <template #header>
      <span class="panel-title">
        <NIcon :component="WalletOutline" :size="18" />
        我的积分
      </span>
    </template>
    <NSpin :show="loading" size="small">
      <div class="points-grid">
        <div class="points-item">
          <span class="points-value">{{ account?.totalPoints ?? '--' }}</span>
          <span class="points-label">总积分</span>
        </div>
        <div class="points-item">
          <span class="points-value">{{ account?.frozenPoints ?? '--' }}</span>
          <span class="points-label">冻结</span>
        </div>
        <div class="points-item">
          <span class="points-value points-available">{{ account?.availablePoints ?? '--' }}</span>
          <span class="points-label">可用</span>
        </div>
      </div>
    </NSpin>
    <div class="panel-actions">
      <NButton type="primary" block @click="goAsk">
        <template #icon>
          <NIcon :component="AddOutline" />
        </template>
        我要提问
      </NButton>
      <NButton quaternary block size="small" @click="goMy">我的积分明细 →</NButton>
    </div>
  </NCard>
</template>

<style scoped>
.panel-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}
.points-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  min-height: 52px;
}
.points-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.points-value {
  font-size: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.points-available {
  color: var(--primary-color, #18a058);
}
.points-label {
  font-size: 12px;
  opacity: 0.6;
}
.panel-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
}
</style>

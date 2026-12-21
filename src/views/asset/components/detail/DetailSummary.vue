<script setup lang="ts">
// 20261220-chenweihua：资产详情头部摘要卡（状态/关键度/位置/归属/价值/在保/下次维保/主图占位）。
// 依赖：use-asset-detail（映射与格式化）、@/types/api/asset-detail。被依赖：ledger-detail.vue。
// 约束：金额 null 显示「—」；请求失败明确提示当前为演示数据需切到后台态；不回退演示种子。
import { computed } from 'vue';
import type { AssetCardVO } from '@/types/api/asset-detail';
import {
  assetStatusLabel,
  assetStatusTone,
  criticalityLabel,
  criticalityTone,
  fmtMoneyValue,
  textOrDash,
  useStatusLabel,
  warrantyState
} from '../../composables/use-asset-detail';

const props = defineProps<{
  card: AssetCardVO | null;
  loading: boolean;
  error: string;
}>();

const emit = defineEmits<{ (e: 'retry'): void; (e: 'back'): void }>();

const statusLabel = computed(() => {
  const raw = props.card?.status;
  if (!raw) return '—';
  return assetStatusLabel[raw] ?? raw;
});

const statusTone = computed(() => {
  const raw = props.card?.status ?? '';
  return assetStatusTone[raw] ?? 'default';
});

const useStatusText = computed(() => {
  const raw = props.card?.useStatus;
  if (!raw) return '—';
  return useStatusLabel[raw] ?? raw;
});

const criticalityText = computed(() => {
  const raw = props.card?.criticality;
  if (!raw) return '—';
  return criticalityLabel[raw] ?? raw;
});

const criticalityTagTone = computed(() => {
  const raw = props.card?.criticality ?? '';
  return criticalityTone[raw] ?? 'default';
});

const warrantyInfo = computed(() => {
  const state = warrantyState(props.card?.warrantyEnd);
  if (state === 'yes') return { text: '在保', tone: 'success' as const };
  if (state === 'no') return { text: '已过保', tone: 'default' as const };
  return { text: '—', tone: 'default' as const };
});
</script>

<template>
  <section class="summary-card">
    <div v-if="loading && !card" class="summary-state">
      <NSpin size="medium" />
      <span>正在加载资产档案…</span>
    </div>

    <div v-else-if="!card" class="summary-state summary-failed">
      <NAlert type="error" :bordered="false" title="资产档案加载失败">
        {{ error || '请求失败，请稍后重试' }}
      </NAlert>
      <div class="error-hint">若正在查看演示种子资产，请先切到后台态后重试。</div>
      <NSpace :size="8">
        <NButton size="small" type="primary" @click="emit('retry')">重试</NButton>
        <NButton size="small" @click="emit('back')">返回台账</NButton>
      </NSpace>
    </div>

    <template v-else>
      <div v-if="card.mainImageFileId" class="summary-image" :title="`主图文件 ID：${card.mainImageFileId}`">
        <span>主图</span>
      </div>

      <div class="summary-main">
        <div class="summary-head">
          <h2 class="summary-name">{{ textOrDash(card.assetName) }}</h2>
          <span class="summary-code">{{ textOrDash(card.assetNo) }}</span>
        </div>

        <div class="summary-tags">
          <NTag size="small" :bordered="false" :type="statusTone">{{ statusLabel }}</NTag>
          <NTag size="small" :bordered="false" type="default">使用状态：{{ useStatusText }}</NTag>
          <NTag v-if="card.criticality" size="small" :bordered="false" :type="criticalityTagTone">
            {{ criticalityText }}
          </NTag>
        </div>

        <div class="summary-meta">
          <span>位置：{{ textOrDash(card.locationPath) }}</span>
          <span>部门：{{ textOrDash(card.deptName) }}</span>
          <span>责任人：{{ textOrDash(card.ownerName) }}</span>
        </div>
      </div>

      <div class="summary-kpi">
        <div class="kpi-item">
          <span class="kpi-label">原值</span>
          <span class="kpi-value">{{ fmtMoneyValue(card.originalValue) }}</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-label">净值</span>
          <span class="kpi-value">{{ fmtMoneyValue(card.netValue) }}</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-label">是否在保</span>
          <NTag size="small" :bordered="false" :type="warrantyInfo.tone">{{ warrantyInfo.text }}</NTag>
        </div>
        <div class="kpi-item">
          <span class="kpi-label">下次维保</span>
          <span class="kpi-value kpi-date">{{ textOrDash(card.nextMaintDate) }}</span>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.summary-card {
  display: flex;
  gap: 16px;
  align-items: stretch;
  padding: 16px 20px;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.summary-state {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
  justify-content: center;
  min-height: 76px;
  font-size: 13px;
  color: var(--text-2);
}

.summary-failed {
  gap: 12px;
}

.error-hint {
  font-size: 12px;
  color: var(--text-3);
}

.summary-image {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 84px;
  height: 84px;
  font-size: 12px;
  color: var(--text-3);
  background: var(--fill-2);
  border: 1px dashed var(--line-color);
  border-radius: 6px;
}

.summary-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.summary-head {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: baseline;
}

.summary-name {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.summary-code {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--text-2);
}

.summary-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.summary-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: 12px;
  color: var(--text-3);
}

.summary-kpi {
  display: grid;
  flex: 0 0 auto;
  grid-template-columns: repeat(2, minmax(120px, 1fr));
  gap: 10px 18px;
  align-content: center;
  padding-left: 16px;
  border-left: 1px solid var(--line-color);
}

.kpi-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: flex-start;
}

.kpi-label {
  font-size: 12px;
  color: var(--text-3);
}

.kpi-value {
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-1);
}

.kpi-date {
  font-size: 13px;
  font-weight: 500;
}

@media (max-width: 960px) {
  .summary-card {
    flex-wrap: wrap;
  }

  .summary-kpi {
    width: 100%;
    padding-left: 0;
    border-left: 0;
  }
}
</style>

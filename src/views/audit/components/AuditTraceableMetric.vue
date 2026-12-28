<script setup lang="ts">
// 汇总数字若脱离源记录与责任主体，董事会与审计委员会便无法复核其口径与形成过程；
// 每个数字都需挂接统计口径、责任字段和源记录入口，使读数可逐项穿透到明细并落实责任。
import { useRouter } from 'vue-router';
import { NButton, NPopover } from 'naive-ui';

const props = withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    unit?: string;
    scope: string;
    sourceTo: string;
    owner?: string;
    note?: string;
  }>(),
  {
    unit: '',
    owner: '',
    note: ''
  }
);

const router = useRouter();

function goSource(): void {
  router.push(props.sourceTo);
}
</script>

<template>
  <div class="trace-metric">
    <div class="tm-head">
      <span class="tm-label">{{ label }}</span>
      <NPopover placement="top-start" :show-arrow="false" trigger="hover">
        <template #trigger>
          <NButton size="tiny" text class="tm-scope-btn">口径与责任</NButton>
        </template>
        <div class="tm-pop">
          <div class="tm-pop-row">
            <span class="tm-pop-key">统计口径</span>
            <span class="tm-pop-val">{{ scope }}</span>
          </div>
          <div v-if="owner" class="tm-pop-row">
            <span class="tm-pop-key">责任主体</span>
            <span class="tm-pop-val">{{ owner }}</span>
          </div>
          <div v-if="note" class="tm-pop-row">
            <span class="tm-pop-key">补充说明</span>
            <span class="tm-pop-val">{{ note }}</span>
          </div>
        </div>
      </NPopover>
    </div>
    <div class="tm-value">
      <span class="tm-num">{{ value }}</span>
      <span v-if="unit" class="tm-unit">{{ unit }}</span>
    </div>
    <div class="tm-foot">
      <NButton size="tiny" text type="primary" class="tm-link" @click="goSource">查看源记录</NButton>
    </div>
  </div>
</template>

<style scoped>
.trace-metric {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  min-width: 0;
}
.tm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}
.tm-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.tm-scope-btn {
  font-size: 12px;
  color: var(--pv-muted);
}
.tm-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
}
.tm-num {
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.tm-unit {
  font-size: 12px;
  color: var(--pv-muted);
}
.tm-foot {
  display: flex;
  align-items: center;
}
.tm-link {
  font-size: 12px;
}
.tm-pop {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 280px;
}
.tm-pop-row {
  display: flex;
  gap: 8px;
  font-size: 12px;
  line-height: 1.5;
}
.tm-pop-key {
  flex: none;
  color: var(--pv-muted);
}
.tm-pop-val {
  color: var(--pv-text);
}
</style>

<script setup lang="ts">
// 20261114-chenweihua：退出前置检查清单（阻断式退出）。
// 依赖：demo/governance（exitChecklist）、demo/store（伙伴主档与 pushToast）。
// 被依赖：compliance.vue。约束：只要存在 blocked=true 的检查项，「退出伙伴」必须禁用并说明原因，不得绕过。
import { computed, ref } from 'vue';
import type { ExitCheckItem } from '../demo/governance';
import { exitChecklist } from '../demo/governance';
import { db, pushToast } from '../demo/store';
// 20261226-chenweihua：退出前置静态规则收成按钮旁问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const partnerId = ref<string>(db.partners[0]?.id ?? '');

function setPartner(v: string | number | null): void {
  if (v === null) return;
  partnerId.value = String(v);
}

const partnerOptions = computed(() => db.partners.map(p => ({ label: `${p.shortName}（${p.name}）`, value: p.id })));

/** 清单直接来自数据层，页面不重算阻塞条件，避免与退出校验口径漂移 */
const items = computed<ExitCheckItem[]>(() => exitChecklist(partnerId.value));

const blockedItems = computed(() => items.value.filter(i => i.blocked));
const blockedCount = computed(() => blockedItems.value.length);
/** 阻塞项名称清单：按钮旁与按钮悬浮提示共用同一口径 */
const blockedLabels = computed(() => blockedItems.value.map(i => i.label).join('、'));

function onExit(): void {
  if (blockedCount.value > 0) return;
  pushToast('info', '退出前置检查已全部通过；退出动作由后台退出审批流承接（演示态未接入退出写接口）');
}
</script>

<template>
  <div class="ex-panel">
    <div class="ex-bar">
      <span class="ex-label">检查对象</span>
      <NSelect
        :value="partnerId"
        size="small"
        placeholder="选择伙伴"
        filterable
        class="ex-select"
        :options="partnerOptions"
        @update:value="setPartner"
      />
      <span class="ex-summary" :class="blockedCount ? 'is-blocked' : 'is-clear'">
        {{ blockedCount ? `${blockedCount} 项阻塞，不能退出` : '全部检查通过，可发起退出' }}
      </span>
    </div>

    <ul class="ex-list">
      <li v-for="item in items" :key="item.code" class="ex-item" :class="{ blocked: item.blocked }">
        <span class="ex-ico">{{ item.blocked ? '✕' : '✓' }}</span>
        <div class="ex-body">
          <div class="ex-title">
            <strong>{{ item.label }}</strong>
            <span class="ex-code">{{ item.code }}</span>
          </div>
          <div class="ex-detail">{{ item.detail }}</div>
        </div>
        <span class="ex-state" :class="item.blocked ? 'is-blocked' : 'is-clear'">
          {{ item.blocked ? '阻塞' : '通过' }}
        </span>
      </li>
    </ul>

    <div class="ex-foot">
      <NPopconfirm :disabled="blockedCount > 0" trigger="click" @positive-click="onExit">
        <template #trigger>
          <NButton
            type="error"
            :disabled="blockedCount > 0"
            :title="blockedCount ? `被以下检查项阻塞：${blockedLabels}` : ''"
          >
            退出伙伴
          </NButton>
        </template>
        确认发起退出？前置检查已全部通过。
      </NPopconfirm>
      <span v-if="blockedCount" class="ex-tip is-blocked">存在阻塞项，无法退出：{{ blockedLabels }}</span>
      <!-- 20261226-chenweihua：静态规则由原整块文字收成问号悬停提示，不再占版面；阻塞项动态提示保留 -->
      <PvHelpTip>退出前需清零在途订单、未结发票与激励余额，并闭环复审、KYB 异常与 QBR 改进项。</PvHelpTip>
    </div>
  </div>
</template>

<style scoped>
.ex-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ex-bar {
  display: flex;
  gap: 10px;
  align-items: center;
}
.ex-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.ex-select {
  width: 260px;
}
.ex-summary {
  font-size: 12px;
  font-weight: 600;
}
.ex-summary.is-blocked,
.ex-state.is-blocked,
.ex-tip.is-blocked {
  color: var(--pv-error);
}
.ex-summary.is-clear,
.ex-state.is-clear {
  color: var(--pv-success);
}
.ex-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 8px;
  padding: 0;
  margin: 0;
  list-style: none;
}
.ex-item {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 10px 12px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.ex-item.blocked {
  background: color-mix(in srgb, var(--pv-error) 8%, transparent);
  border-color: color-mix(in srgb, var(--pv-error) 35%, transparent);
}
.ex-ico {
  font-size: 13px;
  font-weight: 700;
  color: var(--pv-success);
}
.ex-item.blocked .ex-ico {
  color: var(--pv-error);
}
.ex-body {
  flex: 1 1 auto;
  min-width: 0;
}
.ex-title {
  display: flex;
  gap: 6px;
  align-items: baseline;
}
.ex-title strong {
  font-size: 13px;
  color: var(--pv-text);
}
.ex-code {
  font-size: 11px;
  color: var(--pv-faint);
}
.ex-detail {
  margin-top: 2px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-muted);
}
.ex-state {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 600;
}
.ex-foot {
  display: flex;
  gap: 10px;
  align-items: center;
}
.ex-tip {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>

<script setup lang="ts">
/**
 * 订单详情 · 页头动作区
 *
 * 20261029-chenweihua：
 * - 原型的动作按钮位置分两种：已通过分支是「标题 → 副行 → 动作行」一整块，
 *   其余六个分支是「标题右侧一排按钮」，页头没有副行；
 * - 这里的副行与动作行都只负责摆位，按钮的可见性 / 禁用态 / 提示由页面算好传进来 ——
 *   组件里不查权限也不判状态，七个变体的差别集中在页面一处。
 */
import { NButton, NDropdown, NSpace, NTooltip } from 'naive-ui';
import type { OrderActionView } from '../detailTypes';

interface Props {
  /** 副行（已通过分支才有：关联客户 / 关联商机 / 下次跟进） */
  subtitle?: string;
  /** 动作按钮 */
  actions: OrderActionView[];
}

const props = withDefaults(defineProps<Props>(), { subtitle: '' });

const emit = defineEmits<{
  /** 点了某个动作 */
  action: [key: string];
  /** 点了某个下拉项 */
  dropdownSelect: [key: string, optionKey: string];
}>();
</script>

<template>
  <div class="crm-order-header">
    <p v-if="props.subtitle" class="crm-order-header__subtitle">{{ props.subtitle }}</p>

    <NSpace :size="8" align="center" :wrap="true" class="crm-order-header__actions">
      <div v-for="action in props.actions" :key="action.key" class="crm-order-header__action">
        <NDropdown
          v-if="action.dropdown"
          :options="action.dropdown"
          @select="optionKey => emit('dropdownSelect', action.key, optionKey)"
        >
          <NButton size="small" :type="action.type" :disabled="action.disabled">
            {{ action.label }}
          </NButton>
        </NDropdown>

        <NTooltip v-else-if="action.tooltip" :disabled="!action.disabled">
          <template #trigger>
            <NButton size="small" :type="action.type" :disabled="action.disabled" @click="emit('action', action.key)">
              {{ action.label }}
            </NButton>
          </template>
          {{ action.tooltip }}
        </NTooltip>

        <NButton
          v-else
          size="small"
          :type="action.type"
          :disabled="action.disabled"
          @click="emit('action', action.key)"
        >
          {{ action.label }}
        </NButton>
      </div>
    </NSpace>
  </div>
</template>

<style scoped>
.crm-order-header {
  margin-bottom: 12px;
}

.crm-order-header__subtitle {
  margin: 0 0 8px;
  font-size: 13px;
  color: rgb(var(--n-text-color-2));
}

.crm-order-header__actions {
  margin-bottom: 12px;
}

.crm-order-header__action {
  display: inline-flex;
  align-items: center;
}
</style>

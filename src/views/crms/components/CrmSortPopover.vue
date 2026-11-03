<script setup lang="ts">
/**
 * CRM 列表排序面板（原型「排序」按钮）
 *
 * 20261026-chenweihua：原型的排序面板分两段 ——
 * 上半段是「正序排序 / 倒序排序 / 恢复默认」三个动作，
 * 下半段是**可排序字段清单**（客户列表里是所属行业、客户来源、保护到期时间…）。
 * 只给「升序/降序」两个按钮是不够的：用户要排的字段很多，
 * 真正的选择是「按哪个字段排」，方向只是附带。
 */
import { NButton, NPopover, NSpace, NText } from 'naive-ui';

/** 可排序字段 */
export interface CrmSortField {
  /** 字段 key，传给后端的排序参数 */
  key: string;
  /** 显示名 */
  label: string;
}

/** 排序状态 */
export interface CrmSortState {
  /** 排序字段；空串表示不排序 */
  field: string;
  /** 排序方向 */
  order: 'asc' | 'desc';
}

interface Props {
  /** 可排序字段 */
  fields: CrmSortField[];
}

const props = defineProps<Props>();

const state = defineModel<CrmSortState>({ required: true });

/** 选字段并保持当前方向 */
function pickField(key: string): void {
  state.value = { field: key, order: state.value.order };
}

/** 设方向 */
function setOrder(order: 'asc' | 'desc'): void {
  state.value = { field: state.value.field, order };
}

/** 恢复默认：不排序 */
function reset(): void {
  state.value = { field: '', order: 'asc' };
}

/** 当前排序字段的显示名 */
function fieldLabel(key: string): string {
  return props.fields.find(field => field.key === key)?.label ?? '';
}
</script>

<template>
  <NPopover trigger="click" placement="bottom-end" :width="220">
    <template #trigger>
      <slot name="trigger">
        <NButton size="small" tertiary>
          <template #icon>
            <i class="i-lucide-arrow-up-down" />
          </template>
          排序
        </NButton>
      </slot>
    </template>
    <div class="crm-sort">
      <NSpace :size="8">
        <NButton size="tiny" :type="state.order === 'asc' ? 'primary' : 'default'" @click="setOrder('asc')">
          正序排序
        </NButton>
        <NButton size="tiny" :type="state.order === 'desc' ? 'primary' : 'default'" @click="setOrder('desc')">
          倒序排序
        </NButton>
        <NButton size="tiny" text @click="reset">恢复默认</NButton>
      </NSpace>
      <div class="crm-sort__fields">
        <NText depth="3" class="crm-sort__title">可排序字段</NText>
        <div
          v-for="field in fields"
          :key="field.key"
          class="crm-sort__field"
          :class="{ 'crm-sort__field--active': state.field === field.key }"
          @click="pickField(field.key)"
        >
          <span>{{ field.label }}</span>
          <span v-if="state.field === field.key" class="crm-sort__arrow">
            {{ state.order === 'asc' ? '↑' : '↓' }}
          </span>
        </div>
      </div>
      <p v-if="state.field" class="crm-sort__current">
        当前：{{ fieldLabel(state.field) }} · {{ state.order === 'asc' ? '正序' : '倒序' }}
      </p>
    </div>
  </NPopover>
</template>

<style scoped>
.crm-sort__fields {
  margin-top: 10px;
  max-height: 220px;
  overflow-y: auto;
}

.crm-sort__title {
  font-size: 12px;
}

.crm-sort__field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 6px;
  font-size: 13px;
  border-radius: 4px;
  cursor: pointer;
}

.crm-sort__field:hover {
  background: rgb(var(--n-color-hover));
}

.crm-sort__field--active {
  color: rgb(var(--n-color-primary));
}

.crm-sort__current {
  margin: 8px 0 0;
  font-size: 12px;
  opacity: 0.65;
}
</style>

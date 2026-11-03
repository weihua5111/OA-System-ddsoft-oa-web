<script setup lang="ts">
/**
 * CRM 卡片视图容器
 *
 * 20261026-chenweihua：卡片视图是「同一个列表的另一种排版」，
 * 数据、筛选、分页、批量选择全都不变 —— 所以这里只负责排版，
 * 每张卡片长什么样由业务页自己给（slot），容器不猜字段。
 *
 * 20261026-chenweihua：批量选择在卡片视图下同样要有，
 * 否则「批量编辑/合并/转移」这些列表级动作在卡片视图里会消失。
 */
import { NCheckbox, NEmpty, NSpin } from 'naive-ui';

interface Props {
  /** 行数据 */
  rows: Record<string, unknown>[];
  /** 加载中 */
  loading?: boolean;
  /** 已选中的行 key */
  checkedKeys: string[];
  /** 行 key 提取 */
  rowKey: (row: Record<string, unknown>) => string;
}

const props = defineProps<Props>();

const emit = defineEmits<{ (e: 'update:checkedKeys', value: string[]): void }>();

/** 切换单行选中 */
function toggle(key: string, checked: boolean): void {
  const next = checked ? [...props.checkedKeys, key] : props.checkedKeys.filter(item => item !== key);
  emit('update:checkedKeys', next);
}
</script>

<template>
  <NSpin :show="loading">
    <NEmpty v-if="!rows.length" description="暂无数据" size="small" class="crm-card-list__empty" />
    <div v-else class="crm-card-list">
      <div v-for="row in rows" :key="rowKey(row)" class="crm-card-list__card">
        <div class="crm-card-list__card-head">
          <NCheckbox
            :checked="checkedKeys.includes(rowKey(row))"
            @update:checked="(v: boolean) => toggle(rowKey(row), v)"
          />
          <slot name="title" :row="row" />
        </div>
        <div class="crm-card-list__card-body">
          <slot :row="row" />
        </div>
        <div v-if="$slots.actions" class="crm-card-list__card-actions">
          <slot name="actions" :row="row" />
        </div>
      </div>
    </div>
  </NSpin>
</template>

<style scoped>
.crm-card-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 12px;
}

.crm-card-list__card {
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 6px;
  padding: 12px;
  background: rgb(var(--n-color));
}

.crm-card-list__card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  margin-bottom: 8px;
}

.crm-card-list__card-body {
  font-size: 13px;
  opacity: 0.85;
}

.crm-card-list__card-actions {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed rgb(var(--n-border-color));
}

.crm-card-list__empty {
  padding: 24px 0;
}
</style>

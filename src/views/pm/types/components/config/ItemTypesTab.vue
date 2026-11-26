<script setup lang="ts">
// 20261127-chenweihua：①工作项类型方案——key/名称/层级约束动态行
import { inject } from 'vue';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import { configModelKey, uid } from './model';
import { useRowFlash } from './useRows';

const model = inject(configModelKey)!;
const { flashed, flash } = useRowFlash('pm-it');

function addRow(): void {
  const row = { rowId: uid('it'), key: '', name: '', maxLevel: null };
  model.itemTypes.push(row);
  flash(row.rowId);
}

function removeRow(index: number): void {
  model.itemTypes.splice(index, 1);
}
</script>

<template>
  <div class="tab">
    <p class="tab-hint">声明项目内可用的工作项类型；maxLevel 为最大层级深度（1 表示不允许子级），留空不限。</p>
    <div class="rows-head">
      <span>类型 key</span>
      <span>名称</span>
      <span>最大层级</span>
      <span />
    </div>
    <div
      v-for="(row, index) in model.itemTypes"
      :id="`pm-it-${row.rowId}`"
      :key="row.rowId"
      class="row"
      :class="{ 'row-flash': flashed === row.rowId }"
    >
      <NInput v-model:value="row.key" size="small" placeholder="如 task" />
      <NInput v-model:value="row.name" size="small" placeholder="如 任务" />
      <NInputNumber v-model:value="row.maxLevel" size="small" :min="1" :max="9" placeholder="不限" />
      <NButton size="small" quaternary type="error" aria-label="删除行" @click="removeRow(index)">
        <template #icon>
          <NIcon :size="15"><TrashOutline /></NIcon>
        </template>
      </NButton>
    </div>
    <NEmpty v-if="!model.itemTypes.length" size="small" description="尚未声明工作项类型" />
    <NButton size="small" dashed class="add-row" @click="addRow">
      <template #icon>
        <NIcon :size="15"><AddOutline /></NIcon>
      </template>
      添加行
    </NButton>
  </div>
</template>

<style scoped>
.tab {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tab-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
.rows-head,
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 130px 32px;
  gap: 8px;
  align-items: center;
}
.rows-head {
  padding: 0 8px;
  font-size: 12px;
  color: var(--text-2);
}
.row {
  padding: 6px 8px;
  border-radius: 4px;
}
.row-flash {
  animation: pm-row-flash 1.6s ease-out;
}
@keyframes pm-row-flash {
  0% {
    background: var(--active-bg-color);
  }
  100% {
    background: transparent;
  }
}
.add-row {
  align-self: flex-start;
}
</style>

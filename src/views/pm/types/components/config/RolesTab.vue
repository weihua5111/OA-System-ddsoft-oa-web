<script setup lang="ts">
// 20261127-chenweihua：⑤角色权限——内置四角色只读，自定义角色可增删；权限点授予角色而非逐人
import { inject } from 'vue';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import { PERM_OPTIONS, configModelKey, isBuiltinRole, uid } from './model';
import { useRowFlash } from './useRows';

const model = inject(configModelKey)!;
const { flashed, flash } = useRowFlash('pm-ro');

function addRow(): void {
  const row = { rowId: uid('ro'), code: '', name: '', perms: ['view'] };
  model.roles.push(row);
  flash(row.rowId);
}

function removeRow(index: number): void {
  model.roles.splice(index, 1);
}
</script>

<template>
  <div class="tab">
    <NAlert type="info" :bordered="false" size="small">
      内置四角色（负责人 / 管理员 / 成员 / 只读访客）为系统口径，只读不可改；可添加自定义角色（如 测试 / 财务）。
    </NAlert>
    <div class="rows-head">
      <span>角色 code</span>
      <span>名称</span>
      <span>权限点</span>
      <span />
    </div>
    <div
      v-for="(row, index) in model.roles"
      :id="`pm-ro-${row.rowId}`"
      :key="row.rowId"
      class="row"
      :class="{ 'row-flash': flashed === row.rowId }"
    >
      <NInput v-model:value="row.code" size="small" placeholder="如 tester" :disabled="isBuiltinRole(row.code)" />
      <NInput v-model:value="row.name" size="small" placeholder="如 测试" :disabled="isBuiltinRole(row.code)" />
      <span v-if="row.perms.includes('*')" class="wildcard">全部权限（*）</span>
      <NSelect
        v-else
        v-model:value="row.perms"
        size="small"
        multiple
        filterable
        :options="PERM_OPTIONS"
        :disabled="isBuiltinRole(row.code)"
        placeholder="选择权限点"
      />
      <NButton
        v-if="!isBuiltinRole(row.code)"
        size="small"
        quaternary
        type="error"
        aria-label="删除角色"
        @click="removeRow(index)"
      >
        <template #icon>
          <NIcon :size="15"><TrashOutline /></NIcon>
        </template>
      </NButton>
      <NTag v-else size="small" :bordered="false" class="builtin-tag">内置</NTag>
    </div>
    <NButton size="small" dashed class="add-row" @click="addRow">
      <template #icon>
        <NIcon :size="15"><AddOutline /></NIcon>
      </template>
      添加角色
    </NButton>
  </div>
</template>

<style scoped>
.tab {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rows-head,
.row {
  display: grid;
  grid-template-columns: 140px 140px minmax(0, 1fr) 48px;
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
.wildcard {
  font-size: 12px;
  color: var(--text-2);
}
.builtin-tag {
  justify-self: start;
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

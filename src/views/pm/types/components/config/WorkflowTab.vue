<script setup lang="ts">
// 20261127-chenweihua：②工作流方案——按工作项类型维护状态集与跃迁矩阵（from→to/角色/必填字段）
import { computed, inject, ref, watchEffect } from 'vue';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import { CATEGORY_OPTIONS, configModelKey, defaultWorkflow, uid } from './model';
import { useRowFlash } from './useRows';

const model = inject(configModelKey)!;
const { flashed, flash } = useRowFlash('pm-wf');

const activeKey = ref('');
const typeOptions = computed(() =>
  model.itemTypes.filter(t => t.key).map(t => ({ label: `${t.name || t.key}（${t.key}）`, value: t.key }))
);

// 20261127-chenweihua：类型 key 在①页签可增删改名，这里跟随同步，缺省工作流给四状态骨架
watchEffect(() => {
  const keys = typeOptions.value.map(o => o.value);
  if (!keys.includes(activeKey.value)) activeKey.value = keys[0] ?? '';
  if (activeKey.value && !model.workflow[activeKey.value]) {
    model.workflow[activeKey.value] = defaultWorkflow();
  }
});

const wf = computed(() => model.workflow[activeKey.value] ?? { statuses: [], transitions: [] });
const statusOptions = computed(() =>
  wf.value.statuses.filter(s => s.key).map(s => ({ label: `${s.name || s.key}（${s.key}）`, value: s.key }))
);
const roleOptions = computed(() =>
  model.roles.filter(r => r.code).map(r => ({ label: `${r.name || r.code}（${r.code}）`, value: r.code }))
);
const fieldOptions = computed(() =>
  model.fields.filter(f => f.key).map(f => ({ label: `${f.name || f.key}（${f.key}）`, value: f.key }))
);

function addStatus(): void {
  const row = { rowId: uid('st'), key: '', name: '', category: 'todo', sort: wf.value.statuses.length + 1 };
  wf.value.statuses.push(row);
  flash(row.rowId);
}

function addTransition(): void {
  const row = { rowId: uid('tr'), from: '', to: '', roles: [], required: [] };
  wf.value.transitions.push(row);
  flash(row.rowId);
}
</script>

<template>
  <div class="tab">
    <template v-if="typeOptions.length">
      <div class="type-picker">
        <span class="picker-label">工作项类型</span>
        <NSelect v-model:value="activeKey" size="small" :options="typeOptions" class="picker-select" />
      </div>

      <h4 class="sec-title">状态集</h4>
      <p class="tab-hint">每个状态必属四类别之一（跨类型报表按类别统计）；sort 决定看板列顺序。</p>
      <div class="rows-head status-grid">
        <span>状态 key</span>
        <span>名称</span>
        <span>类别</span>
        <span>排序</span>
        <span />
      </div>
      <div
        v-for="(row, index) in wf.statuses"
        :id="`pm-wf-${row.rowId}`"
        :key="row.rowId"
        class="row status-grid"
        :class="{ 'row-flash': flashed === row.rowId }"
      >
        <NInput v-model:value="row.key" size="small" placeholder="如 doing" />
        <NInput v-model:value="row.name" size="small" placeholder="如 进行中" />
        <NSelect v-model:value="row.category" size="small" :options="CATEGORY_OPTIONS" />
        <NInputNumber v-model:value="row.sort" size="small" :min="1" :max="99" placeholder="序" />
        <NButton size="small" quaternary type="error" aria-label="删除状态" @click="wf.statuses.splice(index, 1)">
          <template #icon>
            <NIcon :size="15"><TrashOutline /></NIcon>
          </template>
        </NButton>
      </div>
      <NButton size="small" dashed class="add-row" @click="addStatus">
        <template #icon>
          <NIcon :size="15"><AddOutline /></NIcon>
        </template>
        添加状态
      </NButton>

      <h4 class="sec-title">跃迁矩阵（from → to）</h4>
      <p class="tab-hint">允许角色为空表示不限角色；必填字段在跃迁时校验（含自定义字段 key）。</p>
      <div class="rows-head trans-grid">
        <span>源状态</span>
        <span>目标状态</span>
        <span>允许角色</span>
        <span>必填字段</span>
        <span />
      </div>
      <div
        v-for="(row, index) in wf.transitions"
        :id="`pm-wf-${row.rowId}`"
        :key="row.rowId"
        class="row trans-grid"
        :class="{ 'row-flash': flashed === row.rowId }"
      >
        <NSelect v-model:value="row.from" size="small" :options="statusOptions" placeholder="from" />
        <NSelect v-model:value="row.to" size="small" :options="statusOptions" placeholder="to" />
        <NSelect v-model:value="row.roles" size="small" multiple :options="roleOptions" placeholder="不限" />
        <NSelect
          v-model:value="row.required"
          size="small"
          multiple
          filterable
          tag
          :options="fieldOptions"
          placeholder="无"
        />
        <NButton size="small" quaternary type="error" aria-label="删除跃迁" @click="wf.transitions.splice(index, 1)">
          <template #icon>
            <NIcon :size="15"><TrashOutline /></NIcon>
          </template>
        </NButton>
      </div>
      <NEmpty v-if="!wf.transitions.length" size="small" description="尚未配置跃迁，状态将无法流转" />
      <NButton size="small" dashed class="add-row" @click="addTransition">
        <template #icon>
          <NIcon :size="15"><AddOutline /></NIcon>
        </template>
        添加跃迁
      </NButton>
    </template>
    <NEmpty v-else size="small" description="请先在「工作项类型」页签声明类型" />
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
.type-picker {
  display: flex;
  align-items: center;
  gap: 8px;
}
.picker-label {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
}
.picker-select {
  max-width: 260px;
}
.sec-title {
  margin: 8px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.rows-head,
.row {
  display: grid;
  gap: 8px;
  align-items: center;
}
.status-grid {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 120px 80px 32px;
}
.trans-grid {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1.2fr) 32px;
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

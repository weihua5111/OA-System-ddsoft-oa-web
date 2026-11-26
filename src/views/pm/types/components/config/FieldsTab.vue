<script setup lang="ts">
// 20261127-chenweihua：⑥编号规则 + 自定义字段 + 风险阈值 / WIP 上限
import { computed, inject, watchEffect } from 'vue';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import { FIELD_TYPE_OPTIONS, configModelKey, uid } from './model';
import { useRowFlash } from './useRows';

const model = inject(configModelKey)!;
const { flashed, flash } = useRowFlash('pm-fd');

const itemTypeOptions = computed(() =>
  model.itemTypes.filter(t => t.key).map(t => ({ label: `${t.name || t.key}（${t.key}）`, value: t.key }))
);

/** WIP 按状态 key 配置（跨工作项类型去重），看板列据此限制在制品数量 */
const wipStatuses = computed(() => {
  const seen = new Map<string, string>();
  for (const wf of Object.values(model.workflow)) {
    for (const s of wf.statuses) {
      if (s.key && !seen.has(s.key)) seen.set(s.key, s.name || s.key);
    }
  }
  return [...seen.entries()].map(([key, name]) => ({ key, name }));
});

watchEffect(() => {
  for (const s of wipStatuses.value) {
    if (!(s.key in model.wip)) model.wip[s.key] = null;
  }
});

function addField(): void {
  const row = { rowId: uid('fd'), key: '', name: '', type: 'text', required: false, options: [], itemType: null };
  model.fields.push(row);
  flash(row.rowId);
}

const hasOptions = (type: string): boolean => type === 'select' || type === 'multi-select';
</script>

<template>
  <div class="tab">
    <h4 class="sec-title">编号规则</h4>
    <div class="numbering">
      <span class="field-label">类型码</span>
      <NInput v-model:value="model.numbering.typeCode" size="small" placeholder="如 RD" class="code-input" />
      <span class="tab-hint">项目编号 = 类型码-年份-4位流水（如 RD-2026-0007）；任务编号 = 项目Key-自增序号。</span>
    </div>

    <h4 class="sec-title">自定义字段</h4>
    <p class="tab-hint">字段值存任务 extra_json；跃迁必填校验与列表筛选均按字段 key 生效。</p>
    <div
      v-for="(row, index) in model.fields"
      :id="`pm-fd-${row.rowId}`"
      :key="row.rowId"
      class="field-row"
      :class="{ 'row-flash': flashed === row.rowId }"
    >
      <div class="field-grid">
        <NInput v-model:value="row.key" size="small" placeholder="字段 key" />
        <NInput v-model:value="row.name" size="small" placeholder="字段名称" />
        <NSelect v-model:value="row.type" size="small" :options="FIELD_TYPE_OPTIONS" />
        <NSelect
          v-model:value="row.itemType"
          size="small"
          clearable
          :options="itemTypeOptions"
          placeholder="适用类型（全部）"
        />
        <div class="req">
          <NSwitch v-model:value="row.required" size="small" />
          <span class="req-label">必填</span>
        </div>
        <NButton size="small" quaternary type="error" aria-label="删除字段" @click="model.fields.splice(index, 1)">
          <template #icon>
            <NIcon :size="15"><TrashOutline /></NIcon>
          </template>
        </NButton>
      </div>
      <div v-if="hasOptions(row.type)" class="options">
        <span class="req-label">选项</span>
        <NDynamicTags v-model:value="row.options" size="small" />
      </div>
    </div>
    <NEmpty v-if="!model.fields.length" size="small" description="尚未声明自定义字段" />
    <NButton size="small" dashed class="add-row" @click="addField">
      <template #icon>
        <NIcon :size="15"><AddOutline /></NIcon>
      </template>
      添加字段
    </NButton>

    <h4 class="sec-title">风险阈值</h4>
    <div class="thresholds">
      <span class="field-label">红（≥）</span>
      <NInputNumber v-model:value="model.riskThresholds.red" size="small" :min="1" :max="100" class="num" />
      <span class="field-label">黄（≥）</span>
      <NInputNumber v-model:value="model.riskThresholds.yellow" size="small" :min="1" :max="100" class="num" />
      <span class="tab-hint">风险分 = 概率 × 影响；达到阈值即标红 / 标黄。</span>
    </div>

    <h4 class="sec-title">WIP 上限</h4>
    <p class="tab-hint">按状态限制在制品数量，留空不限；超限时看板列给出提示。</p>
    <div v-for="s in wipStatuses" :key="s.key" class="wip-row">
      <span class="wip-label">{{ s.name }}（{{ s.key }}）</span>
      <NInputNumber v-model:value="model.wip[s.key]" size="small" :min="0" :max="999" placeholder="不限" class="num" />
    </div>
    <NEmpty v-if="!wipStatuses.length" size="small" description="请先在工作流页签配置状态" />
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
.sec-title {
  margin: 8px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.field-label {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
}
.numbering,
.thresholds {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.code-input {
  max-width: 120px;
}
.num {
  max-width: 110px;
}
.field-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
}
.field-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 110px 150px 76px 32px;
  gap: 8px;
  align-items: center;
}
.req {
  display: flex;
  align-items: center;
  gap: 6px;
}
.req-label {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
}
.options {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wip-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.wip-label {
  min-width: 160px;
  font-size: 12px;
  color: var(--text-1);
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

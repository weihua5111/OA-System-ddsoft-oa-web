<script setup lang="ts">
// 20261127-chenweihua：③阶段模板——阶段序列 + 关口检查项 + 交付物清单
import { inject } from 'vue';
import { AddOutline, TrashOutline } from '@vicons/ionicons5';
import type { EditStage, EditStringRow } from './model';
import { configModelKey, uid } from './model';
import { useRowFlash } from './useRows';

const model = inject(configModelKey)!;
const { flashed, flash } = useRowFlash('pm-sg');

function addStage(): void {
  const row: EditStage = { rowId: uid('sg'), name: '', checklist: [], deliverables: [] };
  model.stages.push(row);
  flash(row.rowId);
}

function addStringRow(stage: EditStage, field: 'checklist' | 'deliverables'): void {
  const row: EditStringRow = { rowId: uid(field === 'checklist' ? 'ck' : 'dl'), value: '' };
  stage[field].push(row);
  flash(row.rowId);
}
</script>

<template>
  <div class="tab">
    <p class="tab-hint">阶段按顺序推进；关口检查项全部通过才允许进入下一阶段，交付物清单供关口评审核对。</p>
    <div
      v-for="(stage, si) in model.stages"
      :id="`pm-sg-${stage.rowId}`"
      :key="stage.rowId"
      class="stage"
      :class="{ 'row-flash': flashed === stage.rowId }"
    >
      <div class="stage-head">
        <span class="stage-no">{{ si + 1 }}</span>
        <NInput v-model:value="stage.name" size="small" placeholder="阶段名称，如 执行" class="stage-name" />
        <NButton size="small" quaternary type="error" aria-label="删除阶段" @click="model.stages.splice(si, 1)">
          <template #icon>
            <NIcon :size="15"><TrashOutline /></NIcon>
          </template>
        </NButton>
      </div>
      <div class="stage-cols">
        <div class="col">
          <span class="col-title">关口检查项</span>
          <div
            v-for="(row, ri) in stage.checklist"
            :id="`pm-sg-${row.rowId}`"
            :key="row.rowId"
            class="str-row"
            :class="{ 'row-flash': flashed === row.rowId }"
          >
            <NInput v-model:value="row.value" size="small" placeholder="如 基线冻结" />
            <NButton size="tiny" quaternary type="error" aria-label="删除检查项" @click="stage.checklist.splice(ri, 1)">
              <template #icon>
                <NIcon :size="14"><TrashOutline /></NIcon>
              </template>
            </NButton>
          </div>
          <NButton size="tiny" dashed @click="addStringRow(stage, 'checklist')">
            <template #icon>
              <NIcon :size="13"><AddOutline /></NIcon>
            </template>
            添加行
          </NButton>
        </div>
        <div class="col">
          <span class="col-title">交付物</span>
          <div
            v-for="(row, ri) in stage.deliverables"
            :id="`pm-sg-${row.rowId}`"
            :key="row.rowId"
            class="str-row"
            :class="{ 'row-flash': flashed === row.rowId }"
          >
            <NInput v-model:value="row.value" size="small" placeholder="如 项目计划" />
            <NButton
              size="tiny"
              quaternary
              type="error"
              aria-label="删除交付物"
              @click="stage.deliverables.splice(ri, 1)"
            >
              <template #icon>
                <NIcon :size="14"><TrashOutline /></NIcon>
              </template>
            </NButton>
          </div>
          <NButton size="tiny" dashed @click="addStringRow(stage, 'deliverables')">
            <template #icon>
              <NIcon :size="13"><AddOutline /></NIcon>
            </template>
            添加行
          </NButton>
        </div>
      </div>
    </div>
    <NEmpty v-if="!model.stages.length" size="small" description="尚未配置阶段模板" />
    <NButton size="small" dashed class="add-row" @click="addStage">
      <template #icon>
        <NIcon :size="15"><AddOutline /></NIcon>
      </template>
      添加阶段
    </NButton>
  </div>
</template>

<style scoped>
.tab {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tab-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
.stage {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.stage-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.stage-no {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--text-2);
  background: var(--fill-2);
  border-radius: 4px;
}
.stage-name {
  flex: 1 1 auto;
  max-width: 320px;
}
.stage-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-start;
}
.col-title {
  font-size: 12px;
  color: var(--text-2);
}
.str-row {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 2px 4px;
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

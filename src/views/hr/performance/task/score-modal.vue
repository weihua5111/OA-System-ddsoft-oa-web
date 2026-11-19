<script setup lang="ts">
// 20261116-chenweihua：绩效任务评分弹窗（P3 Task 8 子组件，主页面 ≤500 行拆分）。自评/上级评共用：
// 指标目标/实际/得分行项目编辑（指标名与权重为方案快照只读展示，权重不可改防漂移）+
// weightedScore 加权得分实时预览（Σ得分×权重/100，logic-talent 消费）+上级评 gradeOf 等级预览。
// 本组件只做受控编辑与预览（只 emit 不私改模型，hr-form 先例）；权限/状态/数据门与 backendWrite
// 全部由父页面 saveScore 统一承担（R31/R32/R44），弹窗不重复造门。
// 依赖：demo/store（只读指标名投影）、demo/logic-talent（weightedScore/gradeOf）。被依赖：performance/task.vue。
import { computed } from 'vue';
import type { HrPerfPlan } from '@/types/api/hr/talent';
import { hdb } from '../../demo/store';
import { gradeOf, weightedScore } from '../../demo/logic-talent';

const props = defineProps<{
  modelValue: Record<string, any> | null;
  mode: 'self' | 'manager';
  gradeRatios: HrPerfPlan['gradeRatios'];
}>();
const emit = defineEmits<{
  (e: 'update:modelValue', v: Record<string, any>): void;
  (e: 'save'): void;
  (e: 'close'): void;
}>();

const indicatorMap = computed(() => new Map(hdb.perfIndicators.map(it => [it.id, it.name])));
function indicatorName(id: string): string {
  return indicatorMap.value.get(id) ?? id;
}
const items = computed<any[]>(() => props.modelValue?.items ?? []);
const weighted = computed(() => weightedScore(items.value));
const gradePreview = computed(() => gradeOf(Number(props.modelValue?.managerScore), props.gradeRatios));
const scoreKey = computed(() => (props.mode === 'self' ? 'selfScore' : 'managerScore'));
const scoreLabel = computed(() => (props.mode === 'self' ? '自评分（0~100）' : '上级评分（0~100）'));
// 单元格更新收成 patch 对象守住 max-params≤3（hr-form setRowCell 先例）；整体替换 items 触发响应式。
function setItem(idx: number, patch: Record<string, any>) {
  if (!props.modelValue) return;
  const next = items.value.map((r, i) => (i === idx ? { ...r, ...patch } : r));
  emit('update:modelValue', { ...props.modelValue, items: next });
}
function setScore(v: number | null) {
  if (!props.modelValue) return;
  emit('update:modelValue', { ...props.modelValue, [scoreKey.value]: v });
}
</script>

<template>
  <NModal
    :show="!!modelValue"
    preset="card"
    :title="mode === 'self' ? '自评登记' : '上级评登记'"
    class="hr-score__modal"
    @update:show="
      (v: boolean) => {
        if (!v) emit('close');
      }
    "
  >
    <template v-if="modelValue">
      <div class="hr-score__rows">
        <div v-for="(it, idx) in items" :key="it.indicatorId" class="hr-score__row">
          <span class="hr-score__name">{{ indicatorName(it.indicatorId) }}（权重 {{ it.weight }}%）</span>
          <div class="hr-score__cell">
            <label class="hr-score__label">目标</label>
            <NInputNumber
              :value="it.target"
              size="small"
              @update:value="(v: number | null) => setItem(idx, { target: v })"
            />
          </div>
          <div class="hr-score__cell">
            <label class="hr-score__label">实际</label>
            <NInputNumber
              :value="it.actual"
              size="small"
              @update:value="(v: number | null) => setItem(idx, { actual: v })"
            />
          </div>
          <div class="hr-score__cell">
            <label class="hr-score__label">得分</label>
            <NInputNumber
              :value="it.score"
              size="small"
              @update:value="(v: number | null) => setItem(idx, { score: v })"
            />
          </div>
        </div>
      </div>
      <NFormItem :label="scoreLabel" required>
        <NInputNumber :value="modelValue[scoreKey]" style="width: 100%" @update:value="setScore" />
      </NFormItem>
      <div class="hr-score__preview">
        加权得分 {{ weighted }}（Σ得分×权重/100）
        <template v-if="mode === 'manager'">· 等级预览 {{ gradePreview || '—' }}</template>
      </div>
      <NButton type="primary" block class="hr-score__save" @click="emit('save')">保存评分</NButton>
    </template>
  </NModal>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-score__modal) {
  width: 640px;
}
.hr-score__rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.hr-score__row {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  gap: 10px;
  padding: 8px;
  border: 1px solid var(--divider-color, #efeff5);
  border-radius: var(--app-radius, 6px);
}
.hr-score__name {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
}
.hr-score__cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 110px;
}
.hr-score__label {
  font-size: 12px;
  opacity: 0.7;
}
.hr-score__preview {
  margin-top: 8px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-score__save {
  margin-top: 12px;
}
</style>

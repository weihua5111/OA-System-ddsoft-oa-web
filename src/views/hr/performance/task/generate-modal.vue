<script setup lang="ts">
// 20261116-chenweihua：绩效任务生成弹窗（P3-T8 审查修复拆分，主页面 ≤500 行口径）。方案选择+周期登记：
// 选方案 emit pickPlan 由父页面按 cycle 重置默认周期（M1）；周期格式提示 periodHint 由父页面单一真源传入。
// 本组件只做受控编辑（只 emit 不私改模型，score-modal 先例）；权限/启用/权重/周期格式门与 backendWrite
// 全部由父页面 saveGenerate 统一承担（R31/R32/R44），弹窗不重复造门。
// 依赖：demo/store（只读方案投影）。被依赖：performance/task.vue。
import { computed } from 'vue';
import type { HrPerfPlan } from '@/types/api/hr/talent';
import { hdb } from '../../demo/store';

const props = defineProps<{
  modelValue: { planId: string | null; period: string } | null;
  periodHint: string;
}>();
const emit = defineEmits<{
  (e: 'update:modelValue', v: { planId: string | null; period: string }): void;
  (e: 'pickPlan', v: string): void;
  (e: 'save'): void;
  (e: 'close'): void;
}>();
const PLAN_STATUS_TEXT: Record<HrPerfPlan['status'], string> = { draft: '草稿', active: '启用中', closed: '已关闭' };
const planOptions = computed(() =>
  hdb.perfPlans.map(p => ({ label: `${p.name}（${PLAN_STATUS_TEXT[p.status]}）`, value: p.id }))
);
function setPeriod(v: string) {
  if (!props.modelValue) return;
  emit('update:modelValue', { ...props.modelValue, period: v });
}
</script>

<template>
  <NModal
    :show="!!modelValue"
    preset="card"
    title="生成考核任务"
    class="hr-generate__modal"
    @update:show="
      (v: boolean) => {
        if (!v) emit('close');
      }
    "
  >
    <template v-if="modelValue">
      <NFormItem label="考核方案" required>
        <NSelect
          :value="modelValue.planId"
          :options="planOptions"
          placeholder="选择启用中方案"
          @update:value="(v: string) => emit('pickPlan', v)"
        />
      </NFormItem>
      <NFormItem label="考核周期" required>
        <NInput :value="modelValue.period" :placeholder="`格式 ${periodHint}`" @update:value="setPeriod" />
      </NFormItem>
      <div class="hr-generate__hint">按方案适用部门在职员工逐人生成；同方案同周期同人幂等跳过，不重复落库。</div>
      <NButton type="primary" block class="hr-generate__save" @click="emit('save')">生成任务</NButton>
    </template>
  </NModal>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-generate__modal) {
  width: 640px;
}
.hr-generate__hint {
  margin-top: 8px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-generate__save {
  margin-top: 12px;
}
</style>

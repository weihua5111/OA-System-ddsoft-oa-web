<script setup lang="ts">
// 20261116-chenweihua：培训完成登记弹窗（P3 Task 10 子组件，主页面 ≤500 行拆分，task/score-modal 先例）。
// 成绩（0~100）/学分（预填课程学分可改）/证书附件（必传）受控编辑；本组件只 emit 不私改模型
// （hr-form 先例），权限/状态/数据门与 backendWrite、档案时间线沉淀全部由父页面 saveComplete
// 统一承担（R31/R32/R44），弹窗不重复造门。
// 依赖：components/hr-form。被依赖：training/enrollment.vue。
import HrForm from '../../components/hr-form.vue';
import type { HrSection } from '../../components/hr-form.vue';

defineProps<{ modelValue: Record<string, any> | null }>();
const emit = defineEmits<{
  (e: 'update:modelValue', v: Record<string, any>): void;
  (e: 'save'): void;
  (e: 'close'): void;
}>();

const sections: HrSection[] = [
  {
    title: '完成登记',
    fields: [
      { key: 'score', label: '成绩（0~100）', type: 'number', required: true },
      { key: 'credits', label: '学分', type: 'number', required: true },
      { key: 'certificate', label: '证书附件', type: 'attachment', required: true }
    ]
  }
];
</script>

<template>
  <NModal
    :show="!!modelValue"
    preset="card"
    title="完成登记"
    class="hr-trn-complete__modal"
    @update:show="
      (v: boolean) => {
        if (!v) emit('close');
      }
    "
  >
    <template v-if="modelValue">
      <HrForm
        :model-value="modelValue"
        :sections="sections"
        @update:model-value="(v: Record<string, any>) => emit('update:modelValue', v)"
      />
      <NButton type="primary" block class="hr-trn-complete__save" @click="emit('save')">保存登记</NButton>
    </template>
  </NModal>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-trn-complete__modal) {
  width: 640px;
}
.hr-trn-complete__save {
  margin-top: 12px;
}
</style>

<script setup lang="ts">
// 20261116-chenweihua：面试评价弹窗（P3 Task 5，interview.vue 超 500 行拆出的子组件）。
// 只承载评价表单（维度评分行项目+评语）与数据门：至少一维、维度非空、得分 0-100 有效数字
// （null/NaN 同拦）、评语非空；写入/状态门/权限门仍由父页面 saveEval 统一执掌（口径唯一）。
// 依赖：hr-form、demo/store（pushToast）。被依赖：recruit/interview.vue。
// 约束：受控组件只 emit 不私改模型；validate 暴露给父页面写入口复核，门禁失败就地弹错。
import { ref } from 'vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { pushToast } from '../demo/store';

const props = defineProps<{ modelValue: Record<string, any> | null }>();
const emit = defineEmits<{
  (e: 'update:modelValue', v: Record<string, any> | null): void;
  (e: 'save'): void;
}>();

const formRef = ref<InstanceType<typeof HrForm>>();
const sections: HrSection[] = [
  {
    title: '面试评价',
    fields: [
      {
        key: 'scores',
        label: '维度评分',
        type: 'rows',
        rowColumns: [
          { key: 'dimension', label: '维度', type: 'text' },
          { key: 'score', label: '得分（0-100）', type: 'number' }
        ]
      },
      { key: 'comment', label: '评语', type: 'textarea', required: true }
    ]
  }
];
// 评价数据门：至少一维、维度非空、得分 0-100 有效数字（null/NaN 同拦）、评语非空。
function evalError(model: Record<string, any>): string {
  const rows = (model.scores ?? []) as { dimension: string; score: number }[];
  if (!rows.length) return '至少一条维度评分';
  if (rows.some(r => !String(r.dimension ?? '').trim())) return '评分维度必填';
  if (rows.some(r => typeof r.score !== 'number' || !Number.isFinite(r.score) || r.score < 0 || r.score > 100)) {
    return '得分须为 0-100 的数字';
  }
  if (!String(model.comment ?? '').trim()) return '评语必填';
  return '';
}
function validate(): boolean {
  const model = props.modelValue;
  if (!model || !formRef.value?.validate()) return false;
  const err = evalError(model);
  if (err) {
    pushToast('error', err);
    return false;
  }
  return true;
}
defineExpose({ validate });
</script>

<template>
  <NModal
    :show="!!modelValue"
    preset="card"
    title="登记面试评价"
    class="hr-interview-eval__modal"
    @update:show="
      (v: boolean) => {
        if (!v) emit('update:modelValue', null);
      }
    "
  >
    <template v-if="modelValue">
      <HrForm
        ref="formRef"
        :model-value="modelValue"
        :sections="sections"
        @update:model-value="(v: Record<string, any>) => emit('update:modelValue', v)"
      />
      <NButton type="primary" block class="hr-interview-eval__save" @click="emit('save')">提交评价</NButton>
    </template>
  </NModal>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-interview-eval__modal) {
  width: 640px;
}
.hr-interview-eval__save {
  margin-top: 12px;
}
</style>

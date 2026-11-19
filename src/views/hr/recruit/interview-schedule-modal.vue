<script setup lang="ts">
// 20261116-chenweihua：面试排期弹窗（P3 Task 5，interview.vue 超 500 行拆出的子组件）。
// 只承载排期表单（候选人/职位/轮次/面试官/日期时刻/地点）与基础字段门：引用存在性、轮次 1-3 整数、
// 日期时刻格式、地点非空；轮次去重/状态门/权限门/写入仍由父页面 saveInterview 统一执掌（口径唯一）。
// 依赖：hr-form、demo/store（hdb/pushToast）。被依赖：recruit/interview.vue。
// 约束：受控组件只 emit 不私改模型；validate 暴露给父页面写入口复核，门禁失败就地弹错。
import { computed, ref } from 'vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, pushToast } from '../demo/store';

const props = defineProps<{ modelValue: Record<string, any> | null; title: string }>();
const emit = defineEmits<{
  (e: 'update:modelValue', v: Record<string, any> | null): void;
  (e: 'save'): void;
}>();

const formRef = ref<InstanceType<typeof HrForm>>();
const candidateOptions = computed(() => hdb.candidates.map(c => ({ label: c.name, value: c.id })));
const postingOptions = computed(() => hdb.jobPostings.map(p => ({ label: p.title, value: p.id })));
const interviewerOptions = computed(() => hdb.employees.map(e => ({ label: e.name, value: e.id })));
const roundOptions = [1, 2, 3].map(r => ({ label: `第${r}轮`, value: r }));
const sections = computed<HrSection[]>(() => [
  {
    title: '面试安排',
    fields: [
      { key: 'candidateId', label: '候选人', type: 'select', required: true, options: candidateOptions.value },
      { key: 'postingId', label: '职位', type: 'select', required: true, options: postingOptions.value },
      { key: 'round', label: '轮次', type: 'select', required: true, options: roundOptions },
      { key: 'interviewerId', label: '面试官', type: 'select', required: true, options: interviewerOptions.value },
      { key: 'date', label: '面试日期', type: 'date', required: true },
      { key: 'clock', label: '开始时间（HH:mm）', type: 'text', required: true },
      { key: 'location', label: '地点', type: 'text', required: true }
    ]
  }
]);
// 日历日/时刻格式门：picker 产出合法日，此门拦残留模型直调的坏串。
function validDate(v: any): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(v ?? ''));
}
function validClock(v: any): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v ?? ''));
}
// 基础字段门：引用存在性、轮次 1-3 整数、日期时刻格式、地点。
function fieldsError(model: Record<string, any>): string {
  if (!hdb.candidates.some(c => c.id === model.candidateId)) return '候选人不存在';
  if (!hdb.jobPostings.some(p => p.id === model.postingId)) return '职位不存在';
  const round = Number(model.round);
  if (!Number.isInteger(round) || round < 1 || round > 3) return '轮次须为 1-3';
  if (!hdb.employees.some(e => e.id === model.interviewerId)) return '面试官不存在';
  if (!validDate(model.date)) return '面试日期须为有效日期';
  if (!validClock(model.clock)) return '时间须为 HH:mm 格式';
  if (!String(model.location ?? '').trim()) return '地点必填';
  return '';
}
function validate(): boolean {
  const model = props.modelValue;
  if (!model || !formRef.value?.validate()) return false;
  const err = fieldsError(model);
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
    :title="title"
    class="hr-interview-schedule__modal"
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
      <NButton type="primary" block class="hr-interview-schedule__save" @click="emit('save')">保存</NButton>
    </template>
  </NModal>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-interview-schedule__modal) {
  width: 640px;
}
.hr-interview-schedule__save {
  margin-top: 12px;
}
</style>

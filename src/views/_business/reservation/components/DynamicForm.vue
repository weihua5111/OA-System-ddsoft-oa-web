<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 动态表单统一渲染组件：包装 FormCreateRenderer，统一处理只读态与取值。
 *
 * 依赖：FormCreateRenderer（form-create 运行时）
 * 被依赖：预约向导 / 订单详情快照区 / 服务执行页
 * 约束：
 *   1. 表单规则一律来自 ServiceRuntimeConfig 的 applyForm/serviceForm/reviewForm，不在此组装。
 *   2. show_rule 由 form-create rule 的显示控制表达，本组件不二次实现条件显隐。
 */
import { ref } from 'vue';
import FormCreateRenderer from '@/views/_business/workflow/workflow/form/components/FormCreateRenderer.vue';

interface Props {
  /** form-create rule 数组（来自运行时配置） */
  rules: unknown[];
  /** 初始值（快照回显用） */
  initialValues?: Record<string, unknown>;
  /** 只读态：订单详情快照展示 */
  readOnly?: boolean;
  /** formId 仅作缓存 key，无后端表单时传业务键即可 */
  formId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  initialValues: () => ({}),
  readOnly: false,
  formId: 'reservation-dynamic'
});

const rendererRef = ref<InstanceType<typeof FormCreateRenderer> | null>(null);

/** 取当前表单值（提交前调用） */
function getFormData(): Record<string, unknown> {
  return rendererRef.value?.getFormData?.() ?? {};
}

defineExpose({ getFormData });
</script>

<template>
  <!-- formId 用 props 注入，避免命中 workflow 表单缓存键 -->
  <FormCreateRenderer
    ref="rendererRef"
    :form-id="props.formId"
    :rules="props.rules as any[]"
    :initial-values="props.initialValues as Record<string, any>"
    :read-only="props.readOnly"
  />
</template>

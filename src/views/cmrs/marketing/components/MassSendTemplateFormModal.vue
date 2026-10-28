<script setup lang="ts">
/**
 * 群发模板新建 / 编辑弹窗
 *
 * 20261028-chenweihua：原型《短信模板》《邮件模板》的工具栏上有「新建模板 / 分类管理」，
 * 但没有单独画出弹窗 —— 这里按表格已有列反推最小表单：
 * 模板内容（邮件模板为「模板标题」）+ 模板分类。
 * 分类取值抄 Axure 注释原文，不自造。
 *
 * <p>表单值走显式 props + emits（不用 defineModel）：defineModel 在 required:false 时
 * 事件载荷是 `T | undefined`，父组件侧 `v => (form = v)` 会把 undefined 写进状态里。
 */
import { computed } from 'vue';
import { NForm, NFormItem, NInput, NSelect } from 'naive-ui';
import type { MassSendTemplateFormValue, MassSendTemplateRow } from './massSendTemplate';
import { MASS_SEND_TEMPLATE_CATEGORY_OPTIONS } from './massSendTemplate';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 正在编辑的模板；为 null 表示新建 */
  template: MassSendTemplateRow | null;
  /** 内容列文案：模板内容 / 模板标题 */
  contentLabel: string;
  /** 表单值 */
  value: MassSendTemplateFormValue;
  /** 提交中 */
  submitting?: boolean;
}

const props = withDefaults(defineProps<Props>(), { submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  'update:value': [value: MassSendTemplateFormValue];
  submit: [payload: MassSendTemplateFormValue];
}>();

/** 分类下拉去掉「全部」——「全部」是筛选项，不是模板自身的分类 */
const categoryOptions = computed(() => MASS_SEND_TEMPLATE_CATEGORY_OPTIONS.filter(item => item.value !== 'all'));

/** 标题：新建 / 编辑 */
const title = computed(() => (props.template ? `编辑${props.contentLabel}` : `新建${props.contentLabel}`));

function patch(partial: Partial<MassSendTemplateFormValue>): void {
  emit('update:value', { ...props.value, ...partial });
}

function onContentChange(value: string | null): void {
  patch({ content: value ?? '' });
}

function handleCancel(): void {
  emit('update:show', false);
}

function handleSubmit(): void {
  const content = props.value.content.trim();
  if (!content) return;
  emit('submit', { content, category: props.value.category });
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    class="crm-template-form"
    :title="title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="emit('update:show', $event)"
  >
    <NForm label-placement="left" label-width="96">
      <NFormItem :label="props.contentLabel" required>
        <NInput
          :value="props.value.content"
          type="textarea"
          :rows="5"
          :placeholder="`请输入${props.contentLabel}`"
          @update:value="onContentChange"
        />
      </NFormItem>
      <NFormItem label="模板分类">
        <NSelect
          :value="props.value.category"
          :options="categoryOptions"
          placeholder="请选择模板分类"
          @update:value="(v: string) => patch({ category: v })"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="props.submitting" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<script setup lang="ts">
/**
 * 模板新建 / 编辑弹窗
 *
 * 20261029-chenweihua：原型《短信模板》《邮件模板》的「新建模板」面板里，
 * 短信档是「模板内容：+ 特别说明 + 变量说明 + 字数统计 + 选择分类 / 管理分类」，
 * 邮件档是「模板标题：+ 模板正文：+ 变量说明 + 选择分类 / 管理分类」，
 * 两档字段不同但结构一样，所以一个组件按 type 分支。
 *
 * <p>表单值走显式 props + emits（不用 defineModel）：defineModel 在 required:false 时
 * 事件载荷是 `T | undefined`，父组件侧 `v => (form = v)` 会把 undefined 写进状态里。
 */
import { computed } from 'vue';
import type { TemplateCategoryRow, TemplateFormValue, TemplateType } from '../template';
import {
  TEMPLATE_EMAIL_TITLE_MAX_LENGTH,
  TEMPLATE_SMS_MAX_LENGTH,
  TEMPLATE_SMS_NOTES,
  TEMPLATE_VARIABLES
} from '../template';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 模板类型：短信 / 邮件 */
  type: TemplateType;
  /** 表单值 */
  value: TemplateFormValue;
  /** 模板分类（选择分类用） */
  categories: TemplateCategoryRow[];
  /** 提交中 */
  submitting?: boolean;
}

const props = withDefaults(defineProps<Props>(), { submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  'update:value': [value: TemplateFormValue];
  manageCategory: [];
  submit: [payload: TemplateFormValue];
}>();

/** 弹窗标题：原型面板的按钮写的是「新建模板」，弹窗沿用同一个说法 */
const MODAL_TITLE = '新建模板';

/** 短信档的字段文案 */
const CONTENT_LABEL = '模板内容：';

/** 邮件档的标题字段文案 */
const TITLE_LABEL = '模板标题：';

/** 邮件档的正文字段文案 */
const BODY_LABEL = '模板正文：';

/** 短信内容的占位文案 */
const CONTENT_PLACEHOLDER = '请输入模板内容';

/** 邮件标题的占位文案 */
const TITLE_PLACEHOLDER = '请填写邮件标题，不能超过20个字';

/** 邮件正文的占位文案 */
const BODY_PLACEHOLDER = '请输入模板正文';

/** 所属分类的下拉占位文案 */
const CATEGORY_PLACEHOLDER = '选择分类';

/** 短信内容已输入字数 */
const contentLength = computed(() => props.value.content.length);

/** 标题已输入字数 */
const titleLength = computed(() => props.value.title.length);

/** 字数统计文案（短信档按 65 字上限，邮件标题按 20 字上限） */
const lengthText = computed(() => {
  if (props.type === 'sms') {
    return `模板内容不能多于${TEMPLATE_SMS_MAX_LENGTH}个字，当前已输入${contentLength.value}个字`;
  }
  return `模板标题不能多于${TEMPLATE_EMAIL_TITLE_MAX_LENGTH}个字，当前已输入${titleLength.value}个字`;
});

/** 字数超限时提示 */
const lengthOver = computed(() => {
  if (props.type === 'sms') return contentLength.value > TEMPLATE_SMS_MAX_LENGTH;
  return titleLength.value > TEMPLATE_EMAIL_TITLE_MAX_LENGTH;
});

/** 分类下拉选项（列真实存在的分类，值是分类 id） */
const categoryOptions = computed(() => props.categories.map(item => ({ label: item.name, value: item.id })));

function patch(partial: Partial<TemplateFormValue>): void {
  emit('update:value', { ...props.value, ...partial });
}

function onContentChange(value: string | null): void {
  patch({ content: value ?? '' });
}

function onTitleChange(value: string | null): void {
  patch({ title: value ?? '' });
}

function onBodyChange(value: string | null): void {
  patch({ body: value ?? '' });
}

function handleCancel(): void {
  emit('update:show', false);
}

function handleSubmit(): void {
  if (props.type === 'sms') {
    if (!props.value.content.trim()) return;
    emit('submit', { ...props.value });
    return;
  }
  if (!props.value.title.trim()) return;
  emit('submit', { ...props.value });
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    class="crm-template-form"
    :title="MODAL_TITLE"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="emit('update:show', $event)"
  >
    <NForm class="crm-form-grid" label-placement="left">
      <template v-if="props.type === 'sms'">
        <NFormItem :label="CONTENT_LABEL" required>
          <NInput
            :value="props.value.content"
            type="textarea"
            :rows="5"
            :placeholder="CONTENT_PLACEHOLDER"
            @update:value="onContentChange"
          />
        </NFormItem>
      </template>

      <template v-else>
        <NFormItem :label="TITLE_LABEL" required>
          <NInput :value="props.value.title" :placeholder="TITLE_PLACEHOLDER" @update:value="onTitleChange" />
        </NFormItem>
        <NFormItem :label="BODY_LABEL" required>
          <NInput
            :value="props.value.body"
            type="textarea"
            :rows="6"
            :placeholder="BODY_PLACEHOLDER"
            @update:value="onBodyChange"
          />
        </NFormItem>
      </template>

      <div class="crm-template-form__counter" :class="{ 'crm-template-form__counter--over': lengthOver }">
        {{ lengthText }}
      </div>

      <NFormItem v-if="props.type === 'sms'" label="特别说明：">
        <ul class="crm-template-form__notes">
          <li v-for="note in TEMPLATE_SMS_NOTES" :key="note">{{ note }}</li>
        </ul>
      </NFormItem>

      <NFormItem label="变量说明：">
        <ul class="crm-template-form__notes">
          <li v-for="(variable, index) in TEMPLATE_VARIABLES" :key="variable.name">
            {{ index + 1 }}、{{ variable.name }} {{ variable.desc }}
          </li>
        </ul>
      </NFormItem>

      <NFormItem label="所属分类：">
        <NSpace :size="8" align="center">
          <NSelect
            :value="props.value.categoryId"
            :options="categoryOptions"
            :placeholder="CATEGORY_PLACEHOLDER"
            class="crm-template-form__category"
            @update:value="(v: string | null) => patch({ categoryId: v })"
          />
          <NButton @click="emit('manageCategory')">管理分类</NButton>
        </NSpace>
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="props.submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-template-form {
  width: 1080px;
}

.crm-template-form__counter {
  margin: -8px 0 12px;
  font-size: 12px;
  color: var(--text-3);
}

.crm-template-form__counter--over {
  color: #d03050;
}

.crm-template-form__notes {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--text-3);
}

.crm-template-form__category {
  width: 220px;
}
</style>

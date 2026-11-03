<script setup lang="ts">
/**
 * 订单详情的通用表单弹窗（按字段定义渲染）
 *
 * 20261029-chenweihua：
 * - 原型在订单详情这一页里画了十来个隐藏弹窗（转移订单 / 添加协作 / 审批通过 / 审批否决 /
 *   驳回审批 / 撤销审批 / 转他人审批 / 写跟进 / 上传附件 / 添加发票记录 / 添加费用记录 /
 *   添加退款记录 / 新建任务），它们的骨架完全一样（标题 + 一列字段 + 确定/取消），
 *   只有字段不同 —— 十几个弹窗各写一遍，字段名一改就是十几处，
 *   所以把骨架收进这一个组件，字段定义放在 detailModalSpecs.ts 里；
 * - 字数计数（「已输入0/300」）按字段的 maxLength 统一渲染，
 *   原型十个弹窗的计数位置都在标题下方右侧。
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NUpload
} from 'naive-ui';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { OrderModalField, OrderModalSpec, OrderModalValues } from '../detailTypes';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 弹窗定义 */
  spec: OrderModalSpec | null;
  /** 人员下拉选项 */
  userOptions?: CrmPickerOption[];
  /** 提交中 */
  submitting?: boolean;
  /** 只读详情弹窗（不给「确定」按钮） */
  readonly?: boolean;
  /** 只读详情弹窗的字段初值 */
  initialValues?: OrderModalValues;
}

const props = withDefaults(defineProps<Props>(), {
  userOptions: () => [],
  submitting: false,
  readonly: false,
  initialValues: () => ({})
});

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 提交表单 */
  submit: [values: OrderModalValues];
}>();

/** 表单值 */
const values = ref<OrderModalValues>({});

/** 弹窗字段（spec 为空时给空数组，模板里就不用判空两处） */
const fields = computed<OrderModalField[]>(() => props.spec?.fields ?? []);

/** 打开时重置表单 */
watch(
  () => props.show,
  () => {
    if (props.show) values.value = { ...props.initialValues };
  }
);

/** 取某字段的当前值 */
function rawValue(field: OrderModalField): string | number | boolean | null | (string | number)[] {
  const current = values.value[field.key];
  if (current === undefined || current === null) return null;
  return current;
}

/** 文本值 */
function textValue(field: OrderModalField): string {
  const current = rawValue(field);
  return typeof current === 'string' ? current : '';
}

/** 数字值 */
function numberValue(field: OrderModalField): number | null {
  const current = rawValue(field);
  return typeof current === 'number' ? current : null;
}

/** 多选值 */
function listValue(field: OrderModalField): string[] {
  const current = rawValue(field);
  return Array.isArray(current) ? (current as string[]) : [];
}

/** 只读值 */
function readonlyValue(field: OrderModalField): string {
  const current = rawValue(field);
  if (current === null) return '—';
  return String(current);
}

/** 字数计数的文案（原型右上角「已输入0/300」） */
function counterText(field: OrderModalField): string {
  const max = field.maxLength ?? 0;
  if (!max) return '';
  return `已输入${textValue(field).length}/${max}`;
}

/** 写入某字段的值 */
function setValue(key: string, value: string | number | boolean | null | (string | number)[]): void {
  values.value = { ...values.value, [key]: value };
}

/** 必填校验没过的字段 */
function missingKeys(): string[] {
  return fields.value
    .filter(field => {
      if (!field.required) return false;
      const current = values.value[field.key];
      if (Array.isArray(current)) return current.length === 0;
      return current === undefined || current === null || current === '';
    })
    .map(field => field.key);
}

/** 提交 */
function handleSubmit(): void {
  const missing = missingKeys();
  if (missing.length) return;
  emit('submit', { ...values.value });
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="order-field-modal"
    :title="props.spec?.title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => emit('update:show', v)"
  >
    <template v-if="props.spec?.description" #header-extra>
      <span class="order-field-modal__desc">{{ props.spec.description }}</span>
    </template>

    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem v-for="field in fields" :key="field.key" :label="field.label" :required="field.required">
        <div class="order-field-modal__control">
          <NInput
            v-if="field.control === 'text'"
            :value="textValue(field)"
            :placeholder="field.placeholder"
            :maxlength="field.maxLength"
            @update:value="v => setValue(field.key, v)"
          />

          <NInput
            v-else-if="field.control === 'textarea'"
            type="textarea"
            :value="textValue(field)"
            :rows="field.rows ?? 3"
            :placeholder="field.placeholder"
            :maxlength="field.maxLength"
            @update:value="v => setValue(field.key, v)"
          />

          <NInputNumber
            v-else-if="field.control === 'number' || field.control === 'money'"
            :value="numberValue(field)"
            :placeholder="field.placeholder"
            :show-button="false"
            @update:value="v => setValue(field.key, v)"
          />

          <NSelect
            v-else-if="field.control === 'select'"
            :value="textValue(field)"
            :options="field.options ?? []"
            :multiple="field.multiple"
            :placeholder="field.placeholder"
            clearable
            @update:value="v => setValue(field.key, v)"
          />

          <NSelect
            v-else-if="field.control === 'person'"
            :value="textValue(field)"
            :options="props.userOptions"
            :multiple="field.multiple"
            :placeholder="field.placeholder"
            filterable
            clearable
            @update:value="v => setValue(field.key, v)"
          />

          <NDatePicker
            v-else-if="field.control === 'date'"
            :formatted-value="textValue(field)"
            value-format="yyyy-MM-dd"
            type="date"
            size="small"
            clearable
            @update:formatted-value="v => setValue(field.key, v)"
          />

          <NUpload
            v-else-if="field.control === 'file'"
            :default-upload="false"
            :max="9"
            :file-list="[]"
            @change="payload => setValue(field.key, payload.file?.name ?? null)"
          >
            <NButton size="small">{{ field.placeholder ?? '选择附件' }}</NButton>
          </NUpload>

          <NCheckbox
            v-else-if="field.control === 'checkbox' && !field.options"
            :checked="rawValue(field) === true"
            @update:checked="v => setValue(field.key, v)"
          />

          <NCheckboxGroup
            v-else-if="field.control === 'checkbox'"
            :value="listValue(field)"
            @update:value="v => setValue(field.key, v)"
          >
            <NSpace>
              <NCheckbox v-for="option in field.options ?? []" :key="option.value" :value="option.value">
                {{ option.label }}
              </NCheckbox>
            </NSpace>
          </NCheckboxGroup>

          <span v-else-if="field.control === 'readonly'" class="order-field-modal__readonly">
            {{ readonlyValue(field) }}
          </span>

          <p v-if="field.tip" class="order-field-modal__tip">{{ field.tip }}</p>
          <p v-if="field.maxLength" class="order-field-modal__counter">{{ counterText(field) }}</p>
        </div>
      </NFormItem>
    </NForm>

    <!--
      20261029-chenweihua：有些弹窗（发起工单的「移动考勤」块）要在字段之外再画一段，
      这里留一个额外的插槽，具体内容由各自的弹窗组件给。
    -->
    <slot name="extra" />

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">{{ props.readonly ? '关闭' : '取消' }}</NButton>
        <NButton v-if="!props.readonly" type="primary" :loading="props.submitting" @click="handleSubmit">
          {{ props.spec?.submitText ?? '确定' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.order-field-modal :deep(.n-form-item) {
  margin-bottom: 12px;
}

.order-field-modal__control {
  width: 100%;
}

.order-field-modal__desc {
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.order-field-modal__tip {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.order-field-modal__counter {
  margin: 4px 0 0;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
  text-align: right;
}

.order-field-modal__readonly {
  font-size: 13px;
  color: rgb(var(--n-text-color-2));
}
</style>

<script setup lang="ts">
/**
 * 办公申请单新建表单
 *
 * 20261029-chenweihua：
 * 五类申请单的表单字段各不相同（请假有「请假天数 + 请假时间」，
 * 借款有「借款金额 + 借款类型」，请示有「紧急状态」…），
 * 所以表单按 approval-fields.ts 的字段定义动态渲染，不写死一套字段。
 *
 * <p><b>附件不真的上传</b>：后端没有文件上传端点，
 * 这里只取文件名放进 form_data，并在控件旁说明「本轮仅记录文件名，未上传文件本体」。
 * 假装上传成功会让用户以为附件已经存上去了。
 *
 * <p><b>审批人员 / 通知人员</b>：后端审批单只有 current_approver_id 一个字段，
 * 这里把选中的人写进 form_data.approvers / notifyUsers，后端透传保存。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDatePicker, NForm, NFormItem, NInput, NInputNumber, NSelect, NSpace, NUpload } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { getApplyKindMeta } from '@/views/crms/components/approval-fields';
import type { CrmApplyFormControl, CrmApplyKind } from '@/views/crms/components/approval-fields';
import type { CrmApprovalCmd } from '@/types/api/crms';

interface Props {
  show: boolean;
  /** 申请类型：决定渲染哪些字段 */
  kind: CrmApplyKind;
  submitting?: boolean;
  /** 人员选择器选项 */
  personOptions?: { label: string; value: string }[];
}

const props = withDefaults(defineProps<Props>(), {
  submitting: false,
  personOptions: () => []
});

const emit = defineEmits<{
  'update:show': [value: boolean];
  submit: [payload: CrmApprovalCmd];
}>();

const meta = computed(() => getApplyKindMeta(props.kind));

/** 表单值：键名与 form_data 一致 */
const form = ref<Record<string, unknown>>({});

/** 附件的文件名列表（NUpload 只做本地选取，不上传） */
const attachNames = ref<string[]>([]);

function resetForm(): void {
  form.value = {};
  attachNames.value = [];
}

watch(
  () => props.show,
  value => {
    if (value) resetForm();
  }
);

watch(
  () => props.kind,
  () => resetForm()
);

function updateValue(key: string, value: unknown): void {
  form.value = { ...form.value, [key]: value };
}

/** 下拉回传可能是 null，统一成空串 */
function onSelectChange(key: string, value: string | null): void {
  updateValue(key, value ?? '');
}

/** 人员多选 */
function onPersonChange(key: string, value: string[]): void {
  updateValue(key, value);
}

/** 日期区间：Naive UI 回传毫秒时间戳对 */
function onRangeChange(key: string, value: [number, number] | null): void {
  updateValue(key, value);
}

function onDateChange(key: string, value: number | null): void {
  updateValue(key, value);
}

/** 附件：只取文件名，不上传 */
function onBeforeUpload(options: { file: UploadFileInfo }): boolean {
  const name = options.file.name;
  attachNames.value = [...attachNames.value, name];
  updateValue('attachments', attachNames.value);
  return false;
}

/** 按控件类型渲染 */
function controlOf(key: string): CrmApplyFormControl {
  const field = meta.value.formFields.find(item => item.key === key);
  return field ? field.control : 'text';
}

function handleCancel(): void {
  emit('update:show', false);
}

/**
 * 表单值 → 提交用的 form_data。
 *
 * 20261103-chenweihua（BP-03）：
 * ① 日期统一存成 **ISO 字符串** —— 原来存的是毫秒数，列的取值口径是 datetime，
 *    拿到数字却按字符串格式化，两处对不上，日期列全是「—」。
 * ② 日期区间额外补 **startTime / endTime** 两个键 ——
 *    列表列（开始时间 / 结束时间）读的是这两个键，而表单控件存的是
 *    leaveTime / travelTime 这样一个键；键名对不上，两列就永远是「—」。
 */
function buildFormData(): Record<string, unknown> {
  const result: Record<string, unknown> = { ...form.value };
  meta.value.formFields.forEach(field => {
    const raw = form.value[field.key];
    if (field.control === 'date' && typeof raw === 'number') {
      result[field.key] = new Date(raw).toISOString();
      return;
    }
    if (field.control === 'dateRange' && Array.isArray(raw) && raw.length === 2) {
      const [start, end] = raw as [number, number];
      result[field.key] = [new Date(start).toISOString(), new Date(end).toISOString()];
      result.startTime = new Date(start).toISOString();
      result.endTime = new Date(end).toISOString();
    }
  });
  return result;
}

function handleSubmit(): void {
  emit('submit', {
    bizType: meta.value.bizType,
    formData: buildFormData()
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="crm-request-create"
    :style="{ width: '760px', maxHeight: '85vh' }"
    @update:show="v => emit('update:show', v)"
  >
    <template #header>发起申请审批</template>

    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem v-for="field in meta.formFields" :key="field.key" :label="field.label" :required="field.required">
        <NSelect
          v-if="field.control === 'select'"
          :value="(form[field.key] as string) || null"
          :options="field.options || []"
          :placeholder="field.placeholder || '选择'"
          clearable
          @update:value="v => onSelectChange(field.key, v)"
        />
        <NSelect
          v-else-if="field.control === 'person'"
          :value="(form[field.key] as string[]) || []"
          :options="personOptions"
          :placeholder="field.placeholder || '选择人员'"
          multiple
          filterable
          clearable
          @update:value="v => onPersonChange(field.key, v)"
        />
        <NSelect
          v-else-if="field.control === 'biz'"
          :value="(form[field.key] as string) || null"
          :options="field.options || []"
          :placeholder="field.placeholder || '选择'"
          clearable
          @update:value="v => onSelectChange(field.key, v)"
        />
        <NDatePicker
          v-else-if="field.control === 'dateRange'"
          :value="(form[field.key] as [number, number]) || null"
          type="daterange"
          clearable
          @update:value="v => onRangeChange(field.key, v)"
        />
        <NDatePicker
          v-else-if="field.control === 'date'"
          :value="(form[field.key] as number) || null"
          type="date"
          clearable
          @update:value="v => onDateChange(field.key, v)"
        />
        <NInputNumber
          v-else-if="field.control === 'number'"
          :value="(form[field.key] as number) || null"
          :placeholder="field.placeholder || '输入数值'"
          clearable
          @update:value="v => updateValue(field.key, v)"
        />
        <NInput
          v-else-if="field.control === 'textarea'"
          :value="(form[field.key] as string) || ''"
          type="textarea"
          :placeholder="field.placeholder || '请输入'"
          :maxlength="field.maxLength || 300"
          show-count
          :autosize="{ minRows: 3, maxRows: 6 }"
          @update:value="v => updateValue(field.key, v)"
        />
        <NUpload v-else-if="field.control === 'file'" :default-upload="false" :max="5" @before-upload="onBeforeUpload">
          <NButton>{{ field.placeholder || '选择附件' }}</NButton>
        </NUpload>
        <NInput
          v-else
          :value="(form[field.key] as string) || ''"
          :placeholder="field.placeholder || '请输入'"
          clearable
          @update:value="v => updateValue(field.key, v)"
        />
      </NFormItem>
    </NForm>

    <NSpace v-if="controlOf('attachments') === 'file'" :size="8" align="center" class="crm-request-create__tip">
      <span>已选附件：{{ attachNames.length ? attachNames.join('、') : '未选择' }}</span>
      <span>本轮仅记录文件名，未上传文件本体</span>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-request-create {
  width: 760px;
}

.crm-request-create__tip {
  color: var(--n-text-color-3);
  font-size: 12px;
}
</style>

<script setup lang="ts">
/**
 * 客户详情 · 新建任务（原型《跟进任务》表单）
 *
 * 20261029-chenweihua：原型的任务表单比办公域《新增任务》多几段
 * （任务提醒 / 参与人员 / 任务标记 / 紧要程度 / 关联业务 / 上传图片），
 * 而任务表里没有对应字段 —— 按仓库既有约定，
 * 这些值随**备注**一起保存（用户能在备注里看到自己选了什么，不是静默丢弃）。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmTaskApi } from '@/service/api/crms';
import { CRM_BIZ_TYPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  show: boolean;
  /** 客户 id（任务默认挂在该客户下） */
  customerId: string;
  /** 客户名称 */
  customerName?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);
const bizTypeOptions = buildCrmOptions(CRM_BIZ_TYPE_LABEL);

const form = reactive({
  title: '',
  startTime: Date.now() as number | null,
  deadline: Date.now() as number | null,
  remindBefore: 'ontime',
  ownerId: null as string | null,
  taskMark: '',
  priority: 'normal',
  content: '',
  bizType: 'customer' as string
});

/** 紧要程度选项（原型：重要 / 紧急 / 普通 / 重要且紧急） */
const PRIORITY_OPTIONS = [
  { label: '重要', value: 'important' },
  { label: '紧急', value: 'urgent' },
  { label: '普通', value: 'normal' },
  { label: '重要且紧急', value: 'important_urgent' }
];

/** 任务标记选项 */
const MARK_OPTIONS = [
  { label: '客户拜访', value: 'visit' },
  { label: '电话沟通', value: 'phone' },
  { label: '方案报价', value: 'quote' },
  { label: '合同签订', value: 'contract' }
];

/** 关联业务类型（原型：选择业务类型） */
const bizOptions = computed(() => bizTypeOptions);

const priorityLabel = computed(() => PRIORITY_OPTIONS.find(item => item.value === form.priority)?.label ?? '普通');
const markLabel = computed(() => MARK_OPTIONS.find(item => item.value === form.taskMark)?.label ?? '—');

function formatDateTime(timestamp: number | null): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
}

/** 备注：把没有独立字段的几项写清楚，用户回看时知道选了什么 */
function buildRemark(): string {
  return [
    `任务提醒：${form.remindBefore === 'ontime' ? '准时' : form.remindBefore}`,
    `任务标记：${markLabel.value}`,
    `紧要程度：${priorityLabel.value}`
  ].join(' · ');
}

async function handleSubmit(): Promise<void> {
  if (!form.title.trim()) {
    message.warning('请输入任务标题');
    return;
  }
  submitting.value = true;
  try {
    await crmTaskApi.create({
      taskNo: `TASK${Date.now()}`,
      title: form.title.trim(),
      taskType: 'normal',
      bizType: form.bizType as 'customer',
      bizId: props.customerId,
      bizName: props.customerName ?? null,
      status: 'not_started',
      startTime: formatDateTime(form.startTime),
      deadline: formatDateTime(form.deadline),
      content: form.content.trim() || null,
      ownerId: form.ownerId,
      remark: buildRemark()
    });
    message.success('任务已创建');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    form.title = '';
    form.startTime = Date.now();
    form.deadline = Date.now();
    form.remindBefore = 'ontime';
    form.ownerId = null;
    form.taskMark = '';
    form.priority = 'normal';
    form.content = '';
    form.bizType = 'customer';
    fetchCrmUserOptions()
      .then(options => {
        userOptions.value = options;
      })
      .catch(() => {
        // 20261029-chenweihua：失败已冒泡。
      });
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 1120px; max-height: 85vh"
    title="新建任务"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="110" size="small">
      <NFormItem label="任务标题：" required>
        <NInput :value="form.title" placeholder="请输入任务标题" @update:value="v => (form.title = v)" />
      </NFormItem>
      <NFormItem label="开始时间：">
        <NDatePicker
          :value="form.startTime"
          type="datetime"
          style="width: 100%"
          @update:value="v => (form.startTime = v)"
        />
      </NFormItem>
      <NFormItem label="结束时间：">
        <NDatePicker
          :value="form.deadline"
          type="datetime"
          style="width: 100%"
          @update:value="v => (form.deadline = v)"
        />
      </NFormItem>
      <NFormItem label="任务提醒：">
        <NSelect
          :value="form.remindBefore"
          :options="[
            { label: '准时', value: 'ontime' },
            { label: '提前5分钟', value: '5m' },
            { label: '提前15分钟', value: '15m' },
            { label: '提前30分钟', value: '30m' }
          ]"
          @update:value="v => (form.remindBefore = v)"
        />
      </NFormItem>
      <NFormItem label="参与人员：">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => (form.ownerId = v)"
        />
        <NText depth="3" class="crm-task-form__hint">任务表只有一个执行人字段</NText>
      </NFormItem>
      <NFormItem label="任务标记：">
        <NSelect
          :value="form.taskMark"
          :options="MARK_OPTIONS"
          clearable
          placeholder="选择任务标记"
          @update:value="v => (form.taskMark = v)"
        />
      </NFormItem>
      <NFormItem label="紧要程度：">
        <NSelect :value="form.priority" :options="PRIORITY_OPTIONS" @update:value="v => (form.priority = v)" />
      </NFormItem>
      <NFormItem label="任务描述：">
        <NInput
          :value="form.content"
          type="textarea"
          :rows="3"
          placeholder="请输入描述信息"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="关联业务：">
        <NSelect :value="form.bizType" :options="bizOptions" @update:value="v => (form.bizType = v)" />
      </NFormItem>
      <NFormItem label="上传图片：">
        <NUpload :default-upload="false" :max="9" accept="image/jpeg,image/png,image/gif">
          <NButton size="small">上传图片</NButton>
        </NUpload>
        <NText depth="3" class="crm-task-form__hint">支持格式：.jpg .png .gif，最多可上传9张图片</NText>
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">完成任务</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-task-form__hint {
  font-size: 12px;
}
</style>

<script setup lang="ts">
/**
 * 日程新增 / 编辑弹窗
 *
 * 20261026-chenweihua：
 * - 「日程类型」与「提醒方式」在契约里没有枚举（DTO 上是自由字符串），
 *   这里用文本输入而不是自造一个下拉 —— 前端造一份枚举、后端不认，
 *   会出现「下拉选的值后端存不进去」的静默失败；
 * - 日程状态不在表单里改，只能由「取消」动作推进。
 */
import { computed, reactive, watch } from 'vue';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import type { CrmSchedule, CrmScheduleCmd } from '@/types/api/cmrs';

interface Props {
  /** 编辑时的原始日程；为 null 表示新增 */
  schedule: CrmSchedule | null;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: CrmScheduleCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  title: '',
  scheduleType: '',
  startTime: null as string | null,
  endTime: null as string | null,
  location: '',
  content: '',
  remindType: '',
  ownerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.schedule !== null);

watch(
  () => [show.value, props.schedule] as const,
  () => {
    if (!show.value) return;
    const source = props.schedule;
    form.title = source?.title ?? '';
    form.scheduleType = source?.scheduleType ?? '';
    form.startTime = source?.startTime ?? null;
    form.endTime = source?.endTime ?? null;
    form.location = source?.location ?? '';
    form.content = source?.content ?? '';
    form.remindType = source?.remindType ?? '';
    form.ownerId = source?.ownerId ?? null;
    form.remark = source?.remark ?? '';
  },
  { immediate: true }
);

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.schedule?.ownerId === ownerId ? (props.schedule.ownerName ?? undefined) : undefined;
}

function handleSubmit(): void {
  if (!form.title.trim() || form.startTime === null) return;
  const payload: CrmScheduleCmd = {
    title: form.title.trim(),
    scheduleType: form.scheduleType.trim() || undefined,
    startTime: form.startTime ?? undefined,
    endTime: form.endTime,
    location: form.location.trim() || undefined,
    content: form.content.trim() || undefined,
    remindType: form.remindType.trim() || undefined,
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    remark: form.remark.trim() || undefined
  };
  if (props.schedule) payload.id = props.schedule.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="office-schedule-form"
    :title="isEdit ? '编辑日程' : '新增日程'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <NFormItem label="日程标题" required>
        <NInput :value="form.title" placeholder="一句话说清日程主题" @update:value="v => (form.title = v)" />
      </NFormItem>
      <NFormItem label="日程类型">
        <NInput
          :value="form.scheduleType"
          placeholder="如 会议 / 拜访 / 内部活动"
          @update:value="v => (form.scheduleType = v)"
        />
      </NFormItem>
      <NFormItem label="开始时间" required>
        <NDatePicker
          :formatted-value="form.startTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="office-schedule-form__field"
          @update:formatted-value="v => (form.startTime = v)"
        />
      </NFormItem>
      <NFormItem label="结束时间">
        <NDatePicker
          :formatted-value="form.endTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="office-schedule-form__field"
          @update:formatted-value="v => (form.endTime = v)"
        />
      </NFormItem>
      <NFormItem label="地点">
        <NInput
          :value="form.location"
          placeholder="如 3 号会议室 / 客户现场"
          @update:value="v => (form.location = v)"
        />
      </NFormItem>
      <NFormItem label="提醒方式">
        <NInput
          :value="form.remindType"
          placeholder="如 提前30分钟 / 提前1小时"
          @update:value="v => (form.remindType = v)"
        />
      </NFormItem>
      <NFormItem label="参与人">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择负责人"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="日程内容">
        <NInput
          :value="form.content"
          type="textarea"
          :rows="4"
          placeholder="议程、准备事项"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.office-schedule-form__field {
  width: 100%;
}
</style>

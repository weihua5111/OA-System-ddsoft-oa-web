<script setup lang="ts">
/**
 * 基础信息表单组件
 */
import { ref, computed } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NDatePicker,
  NInputNumber
} from 'naive-ui';

const props = defineProps<{
  modelValue: {
    title?: string;
    type?: string;
    beginDate?: number;
    endDate?: number;
    deadline?: number;
    roomId?: string;
    noticeText?: string;
    noticeType?: string;
    noticeBeforeMinutes?: number;
    noticeTimes?: number;
    noticeTimeInterval?: number;
  };
  typeList: Array<{ label: string; value: string }>;
  roomList: Array<{ id: string; name: string }>;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: any): void;
}>();

/** 表单数据 */
const formData = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
});

/** 会议类型选项 */
const typeOptions = computed(() =>
  props.typeList.map(t => ({ label: t.label, value: t.value }))
);

/** 会议室选项 */
const roomOptions = computed(() =>
  props.roomList.map(r => ({ label: r.name, value: r.id }))
);

/** 通知类型 */
const noticeTypeList = [
  { label: '发到聊天', value: '1' },
  { label: '系统消息', value: '2,3' },
  { label: '短信通知', value: '4' }
];
</script>

<template>
  <NForm :model="formData" label-placement="left" label-width="100">
    <NFormItem label="会议名称" path="title">
      <NInput
        v-model:value="formData.title"
        placeholder="请输入会议名称"
      />
    </NFormItem>

    <NFormItem label="会议类型" path="type">
      <NSelect
        v-model:value="formData.type"
        :options="typeOptions"
        placeholder="请选择会议类型"
      />
    </NFormItem>

    <NFormItem label="会议室" path="roomId">
      <NSelect
        v-model:value="formData.roomId"
        :options="roomOptions"
        placeholder="请选择会议室"
      />
    </NFormItem>

    <NFormItem label="开始时间" path="beginDate">
      <NDatePicker
        v-model:value="formData.beginDate"
        type="datetime"
        placeholder="选择开始时间"
        style="width: 100%;"
      />
    </NFormItem>

    <NFormItem label="结束时间" path="endDate">
      <NDatePicker
        v-model:value="formData.endDate"
        type="datetime"
        placeholder="选择结束时间"
        style="width: 100%;"
      />
    </NFormItem>

    <NFormItem label="报名截止" path="deadline">
      <NDatePicker
        v-model:value="formData.deadline"
        type="datetime"
        placeholder="选择截止时间"
        style="width: 100%;"
      />
    </NFormItem>

    <NFormItem label="通知文本">
      <NInput
        v-model:value="formData.noticeText"
        type="textarea"
        placeholder="会议标题+将在+会议时间开始，请留意以免错过。"
        :autosize="{ minRows: 2, maxRows: 4 }"
      />
    </NFormItem>

    <NFormItem label="通知设置">
      <div class="notice-settings">
        <NInputNumber
          v-model:value="formData.noticeBeforeMinutes"
          :min="1"
          style="width: 80px;"
        />
        <span>分钟前提醒</span>
        <NInputNumber
          v-model:value="formData.noticeTimes"
          :min="1"
          style="width: 80px; margin-left: 16px;"
        />
        <span>次，间隔</span>
        <NInputNumber
          v-model:value="formData.noticeTimeInterval"
          :min="1"
          style="width: 80px; margin-left: 16px;"
        />
        <span>分钟</span>
      </div>
    </NFormItem>
  </NForm>
</template>

<style scoped lang="scss">
.notice-settings {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
</style>

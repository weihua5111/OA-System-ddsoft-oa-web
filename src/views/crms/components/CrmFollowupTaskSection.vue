<script setup lang="ts">
/**
 * CRM 表单里的「任务提醒」小节
 *
 * 20261028-chenweihua：原型里这一段是「任务提醒：□ 创建跟进任务」，
 * 勾上以后展开「提醒方式 / 准时提醒 / 跟进内容」，取消勾选则收起 ——
 * 四个表单（线索 / 联系人 / 商机 / 客户）共用这一个组件。
 *
 * <p>显式 props + emits（不用 defineModel）：
 * defineModel 在 required:false 时事件载荷是 `T | undefined`，
 * 页面侧 `v => (value = v)` 会把 undefined 写进状态里，类型也报不通过。
 */
import { CRM_REMIND_BEFORE_OPTIONS, CRM_REMIND_WAY_OPTIONS } from '@/views/crms/components/followupTask';
import type { CrmFollowupTaskValue } from '@/views/crms/components/followupTask';

interface Props {
  /** 小节的表单值 */
  value: CrmFollowupTaskValue;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:value': [value: CrmFollowupTaskValue];
}>();

function patch(partial: Partial<CrmFollowupTaskValue>): void {
  emit('update:value', { ...props.value, ...partial });
}

/** 提醒方式勾选变化：Naive UI 回传 (string | number)[] */
function onRemindWaysChange(value: Array<string | number>): void {
  patch({ remindWays: value.map(item => String(item)) });
}
</script>

<template>
  <div class="crm-followup-task">
    <NFormItem label="任务提醒">
      <NCheckbox :checked="props.value.createTask" @update:checked="v => patch({ createTask: v })">
        创建跟进任务
      </NCheckbox>
    </NFormItem>

    <template v-if="props.value.createTask">
      <NFormItem label="提醒方式">
        <NCheckboxGroup :value="props.value.remindWays" @update:value="onRemindWaysChange">
          <NSpace>
            <NCheckbox
              v-for="item in CRM_REMIND_WAY_OPTIONS"
              :key="item.value"
              :value="item.value"
              :disabled="item.disabled"
            >
              {{ item.label }}
            </NCheckbox>
          </NSpace>
        </NCheckboxGroup>
      </NFormItem>

      <NFormItem label="准时提醒">
        <NSelect
          :value="props.value.remindBefore"
          :options="CRM_REMIND_BEFORE_OPTIONS"
          @update:value="v => patch({ remindBefore: v ?? 'ontime' })"
        />
      </NFormItem>

      <NFormItem label="跟进内容">
        <NInput
          :value="props.value.followupContent"
          type="textarea"
          :rows="3"
          placeholder="本次跟进要做什么"
          @update:value="v => patch({ followupContent: v })"
        />
      </NFormItem>
    </template>
  </div>
</template>

<style scoped>
.crm-followup-task {
  width: 100%;
}
</style>

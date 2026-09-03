<script setup lang="ts">
/**
 * TimeLimitConfig - 限时设置组件
 *
 * 功能：
 * 1. 本步骤限办时间设置
 * 2. 限时起算方式
 * 3. 超时提醒设置
 * 4. 超时后提醒人员
 * 5. 周排除日期
 *
 * 与j前端 ProcessDefSet.vue 限时配置 100%对齐
 * 【对齐旧tr ProcessDefSet.vue: setAssignUser方法 - 用户选择器接入】
 */
import { defineOptions } from 'vue';
import { ref, computed } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NInputNumber,
  NRadioGroup,
  NRadio,
  NCheckbox,
  NCheckboxGroup,
  NSelect,
  NInput,
  NSpace,
  NButton,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import type { TimeLimitConfig, StepInfo } from '../types';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({ name: 'TimeLimitConfig' });

interface UserItem {
  id: string | number;
  name: string;
  account?: string;
  organize?: string;
  organizeId?: string;
  headIcon?: string;
  gender?: number;
  enabledMark?: number;
}

interface Props {
  timeLimitConfig: TimeLimitConfig;
  steps: StepInfo[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:timeLimitConfig', value: TimeLimitConfig): void;
}>();

const message = useMessage();

// ==================== 用户选择器 ====================
/** 用户选择器ref */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 指定人列表（多选用户） */
const assignUserList = ref<UserItem[]>([]);

// ==================== 状态 ====================

/** 指定步骤列表 */
const assignStepUserModel = ref<Array<{ label: string; value: string }>>([]);

// ==================== 星期选项 ====================

const weekDayOptions = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 7 }
];

// ==================== 计算属性 ====================

/** 排除的周日期值 */
const weekDayExcludeValue = computed(() => {
  return props.timeLimitConfig.weekDayExclude || [];
});

// ==================== 方法 ====================

/** 更新限时配置 */
function updateConfig(key: keyof TimeLimitConfig, value: unknown) {
  emit('update:timeLimitConfig', { ...props.timeLimitConfig, [key]: value });
}

/** 设置限办时间 */
function setLimitTime(value: number | null) {
  updateConfig('limitTime', value || 0);
}

/** 设置限时起算方式 */
function setLimitTimeCalMode(value: 'submitTime' | 'receiveTime') {
  updateConfig('limitTimeCalMode', value);
}

/** 设置提醒时间 */
function setReminderTime(value: number | null) {
  updateConfig('reminderTime', value || 0);
}

/** 设置提醒次数 */
function setReminderNumber(value: number | null) {
  updateConfig('reminderNumber', value || 0);
}

/** 设置提醒间隔 */
function setReminderInterval(value: number | null) {
  updateConfig('reminderInterval', value || 0);
}

/** 更新布尔值提醒人员 */
function updateRemindUser(key: keyof TimeLimitConfig) {
  const currentValue = props.timeLimitConfig[key] as boolean;
  updateConfig(key, !currentValue);
}

/** 设置指定步骤办理人 */
function setAssignStepUser(value: (string | { value: string })[]) {
  const stepIds = value.map((v: string | { value: string }) => (typeof v === 'string' ? v : v.value));
  updateConfig('assignStepUserList', stepIds);
}

/** 指定人显示文本 */
const assignUserText = computed(() => {
  if (assignUserList.value.length === 0) return '';
  return assignUserList.value.map(u => u.name).join(',');
});

/**
 * 打开用户选择器
 * 【对齐旧tr ProcessDefSet.vue: setAssignUser方法 - assignUserList】
 */
function openUserSelector() {
  userSelectorRef.value?.show(assignUserList.value);
}

/**
 * 用户选择器确认回调
 * 【对齐旧tr ProcessDefSet.vue: setAssignUser方法 - assignUserList回写逻辑】
 */
function handleUserConfirm(users: UserItem[]) {
  assignUserList.value = users;
  // 将用户ID列表存储到timeLimitConfig中
  const userIds = users.map(u => String(u.id)).join(',');
  updateConfig('assignUserList' as any, userIds);
}

/** 设置排除周日期 */
function setWeekDayExclude(values: number[]) {
  updateConfig('weekDayExclude', values);
}
</script>

<template>
  <div class="time-limit-config">
    <NGrid :cols="2" :x-gap="24" :y-gap="16">
      <!-- 限办时间 -->
      <NGi>
        <div class="config-item">
          <div class="item-label">本步骤限办时间:</div>
          <div class="item-content">
            <NInputNumber
              :min="0"
              :value="timeLimitConfig.limitTime"
              @update:value="setLimitTime"
              style="width: 100px"
            />
            <span class="unit">小时</span>
            <div class="tip">按完整小时算，设置0小时表示不限时</div>
          </div>
        </div>
      </NGi>

      <!-- 限时起算方式 -->
      <NGi>
        <div class="config-item">
          <div class="item-label">限时起算方式:</div>
          <div class="item-content">
            <NRadioGroup
              :value="timeLimitConfig.limitTimeCalMode"
              @update:value="setLimitTimeCalMode"
            >
              <NSpace vertical>
                <NRadio value="submitTime">按上一步转交时间起算</NRadio>
                <NRadio value="receiveTime">按接收时间起算</NRadio>
              </NSpace>
            </NRadioGroup>
          </div>
        </div>
      </NGi>

      <!-- 超时提醒 -->
      <NGi :span="2">
        <div class="config-item">
          <div class="item-label">超时提醒:</div>
          <div class="item-content">
            <div class="input-row">
              <span>超时前</span>
              <NInputNumber
                :min="0"
                :value="timeLimitConfig.reminderTime"
                @update:value="setReminderTime"
                style="width: 80px"
              />
              <span>分钟开始提醒，共提醒</span>
              <NInputNumber
                :min="0"
                :value="timeLimitConfig.reminderNumber"
                @update:value="setReminderNumber"
                style="width: 80px"
              />
              <span>次，间隔</span>
              <NInputNumber
                :min="0"
                :value="timeLimitConfig.reminderInterval"
                @update:value="setReminderInterval"
                style="width: 80px"
              />
              <span>分钟</span>
            </div>
          </div>
        </div>
      </NGi>
    </NGrid>

    <!-- 超时后提醒人员 -->
    <div class="config-section">
      <div class="section-title">超时后提醒人员</div>
      <div class="checkbox-wrap">
        <NCheckbox
          :checked="timeLimitConfig.nextStepUser"
          @update:checked="updateRemindUser('nextStepUser')"
        >
          下一步办理人
        </NCheckbox>
        <NCheckbox
          :checked="timeLimitConfig.allStepUser"
          @update:checked="updateRemindUser('allStepUser')"
        >
          全部经办人
        </NCheckbox>
        <NCheckbox
          :checked="timeLimitConfig.flowSponsor"
          @update:checked="updateRemindUser('flowSponsor')"
        >
          发起人
        </NCheckbox>
      </div>

      <div class="row-item">
        <NCheckbox
          :checked="timeLimitConfig.assignStepUser"
          @update:checked="updateRemindUser('assignStepUser')"
        >
          指定步骤办理人
        </NCheckbox>
        <NSelect
          v-if="timeLimitConfig.assignStepUser"
          multiple
          clearable
          label-field="label"
          value-field="key"
          placeholder="请选择指定步骤"
          style="width: 300px; margin-left: 8px"
          :value="assignStepUserModel"
          :options="steps"
          @update:value="setAssignStepUser"
        />
      </div>

      <div class="row-item">
        <NCheckbox
          :checked="timeLimitConfig.assignUser"
          @update:checked="updateRemindUser('assignUser')"
        >
          指定人
        </NCheckbox>
        <NInput
          v-if="timeLimitConfig.assignUser"
          style="width: 300px; margin-left: 8px"
          placeholder="点击选择指定人"
          readonly
          :value="assignUserText"
          @click="openUserSelector"
        >
          <template #prefix>
            <Icon icon="material-symbols:person" aria-hidden="true" />
          </template>
        </NInput>
      </div>
    </div>

    <!-- 周排除日期 -->
    <div class="config-section">
      <div class="section-title">周排除日期</div>
      <NCheckboxGroup
        :value="weekDayExcludeValue"
        @update:value="setWeekDayExclude"
      >
        <NSpace>
          <NCheckbox v-for="item in weekDayOptions" :key="item.value" :value="item.value">
            {{ item.label }}
          </NCheckbox>
        </NSpace>
      </NCheckboxGroup>
    </div>

    <!-- 用户选择器组件 -->
    <!-- 【对齐旧tr ProcessDefSet.vue: $refs.userSelectorModel.show()】 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="0"
      @confirm="handleUserConfirm"
    />
  </div>
</template>

<style scoped>
.time-limit-config {
  padding: 8px 0;
}

.config-item {
  display: flex;
  align-items: flex-start;
}

.item-label {
  min-width: 120px;
  font-weight: 500;
  color: var(--n-text-color-2);
  flex-shrink: 0;
}

.item-content {
  flex: 1;
}

.unit {
  margin-left: 8px;
  color: var(--n-text-color-2);
}

.tip {
  margin-top: 4px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.config-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}

.section-title {
  font-weight: 500;
  color: var(--n-text-color-1);
  margin-bottom: 12px;
}

.checkbox-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.row-item {
  display: flex;
  align-items: center;
  margin-top: 12px;
}
</style>
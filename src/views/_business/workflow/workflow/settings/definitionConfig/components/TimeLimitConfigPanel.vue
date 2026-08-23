<script setup lang="ts">
/**
 * TimeLimitConfigPanel - 限时设置配置面板组件
 *
 * 功能：
 * 1. 限办时间设置
 * 2. 限时起算方式（提交时间/接收时间）
 * 3. 超时提醒配置（提醒时间/次数/间隔）
 * 4. 超时后提醒人员配置
 * 5. 周排除日期设置
 *
 * 与j前端 ProcessDefSet.vue 中的限时设置 100%对齐
 */
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NForm,
  NFormItem,
  NInputNumber,
  NRadio,
  NRadioGroup,
  NCheckbox,
  NCheckboxGroup,
  NButton,
  NAlert,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
import type { TimeLimitConfig } from '../types';

defineOptions({ name: 'TimeLimitConfigPanel' });

interface Props {
  /** 限时配置 */
  timeLimitConfig: TimeLimitConfig;
  /** 步骤列表 */
  steps?: Array<{ key: string; label: string }>;
}

const props = withDefaults(defineProps<Props>(), {
  steps: () => []
});

const emit = defineEmits<{
  (e: 'update:timeLimitConfig', value: TimeLimitConfig): void;
}>();

const message = useMessage();

// ==================== 常量 ====================

/** 限时起算方式选项 */
const timeCalModeOptions = [
  { label: '按上一步转交时间起算', value: 'submitTime' },
  { label: '按接收时间起算', value: 'receiveTime' }
];

/** 周选项 */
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

/** 是否显示指定步骤选择器 */
const showAssignStepSelector = computed(() => props.timeLimitConfig.assignStepUser);

// ==================== 方法 ====================

/** 更新配置 */
function updateConfig(key: keyof TimeLimitConfig, value: any) {
  emit('update:timeLimitConfig', {
    ...props.timeLimitConfig,
    [key]: value
  });
}

/** 切换布尔值 */
function toggleBoolean(key: 'nextStepUser' | 'allStepUser' | 'flowSponsor' | 'assignStepUser' | 'assignUser') {
  updateConfig(key, !props.timeLimitConfig[key]);
}

/** 更新指定步骤列表 */
function updateAssignStepList(values: string[]) {
  updateConfig('assignStepUserList', values);
}

/** 更新指定人列表 */
function updateAssignUserList(values: string[]) {
  updateConfig('assignUserList', values);
}

/** 打开用户选择器 */
function openUserSelector() {
  message.info('用户选择器功能开发中');
}

/** 打开表达式编辑器 */
function openExpressionEditor() {
  message.info('表达式编辑器功能开发中');
}
</script>

<template>
  <div class="time-limit-config-panel">
    <NGrid :cols="1" :x-gap="16" :y-gap="16">
      <!-- 限办时间 -->
      <NGi>
        <NCard title="限办时间设置" size="small">
          <NGrid :cols="2" :x-gap="24">
            <!-- 限办时间 -->
            <NGi>
              <NFormItem label="本步骤限办时间">
                <NInputNumber
                  :value="timeLimitConfig.limitTime"
                  :min="0"
                  :max="999"
                  :precision="0"
                  style="width: 120px"
                  @update:value="val => updateConfig('limitTime', val)"
                />
                <span class="unit-label">小时</span>
              </NFormItem>
              <div class="time-tip">按完整小时算，如：1小时，2小时等。设置0小时表示不限时</div>
            </NGi>

            <!-- 限时起算方式 -->
            <NGi>
              <NFormItem label="限时起算方式">
                <NRadioGroup
                  :value="timeLimitConfig.limitTimeCalMode"
                  @update:value="val => updateConfig('limitTimeCalMode', val)"
                >
                  <NRadio value="submitTime">按上一步转交时间起算</NRadio>
                  <NRadio value="receiveTime">按接收时间起算</NRadio>
                </NRadioGroup>
              </NFormItem>
            </NGi>
          </NGrid>
        </NCard>
      </NGi>

      <!-- 超时提醒 -->
      <NGi>
        <NCard title="超时提醒设置" size="small">
          <NFormItem label="超时提醒">
            <div class="reminder-config">
              <span>超时前</span>
              <NInputNumber
                :value="timeLimitConfig.reminderTime"
                :min="0"
                :precision="0"
                style="width: 100px"
                @update:value="val => updateConfig('reminderTime', val)"
              />
              <span>分钟开始提醒，共提醒</span>
              <NInputNumber
                :value="timeLimitConfig.reminderNumber"
                :min="0"
                :precision="0"
                style="width: 80px"
                @update:value="val => updateConfig('reminderNumber', val)"
              />
              <span>次，间隔提醒时间</span>
              <NInputNumber
                :value="timeLimitConfig.reminderInterval"
                :min="0"
                :precision="0"
                style="width: 80px"
                @update:value="val => updateConfig('reminderInterval', val)"
              />
              <span>分钟</span>
            </div>
          </NFormItem>
        </NCard>
      </NGi>

      <!-- 超时后提醒人员 -->
      <NGi>
        <NCard title="超时后提醒人员" size="small">
          <NFormItem label="超时后提醒人员">
            <div class="reminder-users">
              <div class="checkbox-group">
                <NCheckbox
                  :checked="timeLimitConfig.nextStepUser"
                  @update:checked="() => toggleBoolean('nextStepUser')"
                >
                  下一步办理人
                </NCheckbox>
                <NCheckbox
                  :checked="timeLimitConfig.allStepUser"
                  @update:checked="() => toggleBoolean('allStepUser')"
                >
                  全部经办人
                </NCheckbox>
                <NCheckbox
                  :checked="timeLimitConfig.flowSponsor"
                  @update:checked="() => toggleBoolean('flowSponsor')"
                >
                  发起人
                </NCheckbox>
              </div>

              <div class="user-row">
                <NCheckbox
                  :checked="timeLimitConfig.assignStepUser"
                  @update:checked="() => toggleBoolean('assignStepUser')"
                >
                  指定步骤办理人
                </NCheckbox>
                <NSelect
                  v-if="showAssignStepSelector"
                  :value="timeLimitConfig.assignStepUserList"
                  multiple
                  :options="steps"
                  placeholder="请选择指定步骤"
                  style="width: 300px; margin-left: 8px"
                  @update:value="updateAssignStepList"
                />
              </div>

              <div class="user-row">
                <NCheckbox
                  :checked="timeLimitConfig.assignUser"
                  @update:checked="() => toggleBoolean('assignUser')"
                >
                  指定人
                </NCheckbox>
                <NButton
                  v-if="timeLimitConfig.assignUser"
                  style="margin-left: 8px"
                  @click="openUserSelector"
                >
                  选择人员
                </NButton>
              </div>
            </div>
          </NFormItem>
        </NCard>
      </NGi>

      <!-- 周排除日期 -->
      <NGi>
        <NCard title="工作日设置" size="small">
          <NFormItem label="周排除日期">
            <NCheckboxGroup
              :value="timeLimitConfig.weekDayExclude"
              @update:value="val => updateConfig('weekDayExclude', val)"
            >
              <NCheckbox
                v-for="option in weekDayOptions"
                :key="option.value"
                :value="option.value"
                style="margin-right: 16px"
              >
                {{ option.label }}
              </NCheckbox>
            </NCheckboxGroup>
          </NFormItem>
          <div class="weekday-tip">
            设置后，系统将在计算限办时间时排除所选日期。例如：设置限办时间48小时，排除周六周日后，实际工作时间为4天。
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 说明 -->
    <NAlert type="info" class="tips-alert">
      <template #header>
        <span>限时设置说明</span>
      </template>
      <ul class="tips-list">
        <li><strong>限办时间：</strong>设置步骤的办理时限，超时后将触发提醒</li>
        <li><strong>起算方式：</strong>选择从哪个时间点开始计算时限</li>
        <li><strong>超时提醒：</strong>配置超时前的提醒规则</li>
        <li><strong>排除日期：</strong>设置不计入时限的日期（如周末、节假日）</li>
      </ul>
    </NAlert>
  </div>
</template>

<style scoped>
.time-limit-config-panel {
  padding: 8px 0;
}

.unit-label {
  margin-left: 8px;
  color: var(--n-text-color-2);
}

.time-tip,
.weekday-tip {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-top: 4px;
}

.reminder-config {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.reminder-users {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.checkbox-group {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.user-row {
  display: flex;
  align-items: center;
  margin-top: 8px;
}

.tips-alert {
  margin-top: 16px;
}

.tips-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
}

.tips-list li {
  margin-bottom: 4px;
}
</style>

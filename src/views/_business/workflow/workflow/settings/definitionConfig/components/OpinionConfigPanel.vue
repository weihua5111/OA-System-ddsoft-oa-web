<script setup lang="ts">
/**
 * OpinionConfigPanel - 意见框配置面板组件
 *
 * 功能：
 * 1. 意见框自定义名称和提示
 * 2. 显示选项（快捷意见、同意不同意、评价器等）
 * 3. 反馈时间设置
 * 4. 通知设置
 * 5. 必填设置
 * 6. 自定义标签
 * 7. 显示功能（步骤图、附件、意见编辑等）
 * 8. 意见位置设置
 *
 * 与j前端 ProcessDefSet.vue 意见框配置 100%对齐
 * 【对齐旧tr ProcessDefSet.vue: setAssignUser方法 - 用户选择器接入】
 */
import { defineOptions } from 'vue';
import { ref, computed } from 'vue';
import {
  NCard,
  NInput,
  NInputNumber,
  NCheckbox,
  NButton,
  NSpace,
  NPopover,
  NGrid,
  NGi,
  NFormItem,
  NRadio,
  NRadioGroup,
  NSelect,
  NText,
  useMessage
} from 'naive-ui';
import type { OpinionConfig, BasicOptions, StepInfo } from '../types';
import Icon from '@/components/common/Icon.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import ExpressionEditor from './ExpressionEditor.vue';

defineOptions({ name: 'OpinionConfigPanel' });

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
  opinionConfig: OpinionConfig;
  basicOptions: BasicOptions;
  /** 步骤列表（用于可见性设置） */
  steps?: StepInfo[];
  /** 菜单列表（自定义标签） */
  menuList?: Array<{ id: string; name: string }>;
  /** 当前选中的步骤key */
  currentStepKey?: string;
}

const props = withDefaults(defineProps<Props>(), {
  steps: () => [],
  menuList: () => [],
  currentStepKey: ''
});

const emit = defineEmits<{
  (e: 'update:opinionConfig', value: OpinionConfig): void;
  (e: 'update:basicOptions', value: BasicOptions): void;
}>();

const message = useMessage();

// ==================== 用户选择器 ====================
/** 用户选择器ref */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 用户选择器类型（autoUserList/timeOutFeedbackUserList/assignUserList） */
const userSelectorType = ref<string>('');

/** 自动用户列表（多选用户ID列表） */
const autoUserList = ref<UserItem[]>([]);

/** 超时反馈抄送人列表（多选用户ID列表） */
const timeOutFeedbackUserList = ref<UserItem[]>([]);

// ==================== 表达式编辑器 ====================
/** 表达式编辑器是否显示 */
const expressionEditorVisible = ref(false);

/** 表达式编辑器当前编辑的字段 */
const expressionEditorField = ref<string>('');

/** 表达式编辑器当前值 */
const currentExpression = ref('');

// ==================== 计算属性 ====================

/** 是否显示评价器名称输入 */
const showEvaluateName = computed(() => props.basicOptions.showEvaluate);

/** 是否显示反馈时间文案 */
const showFeedbackCopywriting = computed(() => props.basicOptions.showFeedbackTime);

/** 是否显示通知配置 */
const showNoticeConfig = computed(() => props.basicOptions.enableNotice);

/** 自动@人员显示文本 */
const autoUserText = computed(() => {
  if (autoUserList.value.length === 0) return '';
  return autoUserList.value.map(u => u.name).join(',');
});

/** 超时抄送人显示文本 */
const timeOutFeedbackUserText = computed(() => {
  if (timeOutFeedbackUserList.value.length === 0) return '';
  return timeOutFeedbackUserList.value.map(u => u.name).join(',');
});

// ==================== 方法 ====================

/** 更新意见配置 */
function updateOpinionConfig(key: keyof OpinionConfig, value: string) {
  emit('update:opinionConfig', { ...props.opinionConfig, [key]: value });
}

/** 更新基本选项 */
function updateBasicOptions(key: keyof BasicOptions, value: boolean) {
  emit('update:basicOptions', { ...props.basicOptions, [key]: value });
}

/** 切换基本选项 */
function toggleBasicOption(key: keyof BasicOptions) {
  emit('update:basicOptions', { ...props.basicOptions, [key]: !props.basicOptions[key] });
}

/**
 * 打开用户选择器
 * 【对齐旧tr ProcessDefSet.vue: setAssignUser方法】
 * @param type - 选择器类型: autoUserList(自动@人员) | timeOutFeedbackUserList(超时抄送人) | assignUserList(指定人)
 */
function openUserSelector(type: string) {
  userSelectorType.value = type;
  if (type === 'autoUserList') {
    userSelectorRef.value?.show(autoUserList.value);
  } else if (type === 'timeOutFeedbackUserList') {
    userSelectorRef.value?.show(timeOutFeedbackUserList.value);
  }
}

/**
 * 用户选择器确认回调
 * 【对齐旧tr ProcessDefSet.vue: setAssignUser方法 - 用户选择后回写逻辑】
 */
function handleUserConfirm(users: UserItem[]) {
  if (userSelectorType.value === 'autoUserList') {
    autoUserList.value = users;
    // 将用户ID列表存储到opinionConfig中
    const userIds = users.map(u => String(u.id)).join(',');
    updateOpinionConfig('autoUserList' as any, userIds);
  } else if (userSelectorType.value === 'timeOutFeedbackUserList') {
    timeOutFeedbackUserList.value = users;
    // 将用户ID列表存储到opinionConfig中
    const userIds = users.map(u => String(u.id)).join(',');
    updateOpinionConfig('timeOutFeedbackUserList' as any, userIds);
  }
}

/** 打开表达式编辑器 */
/**
 * 打开表达式编辑器
 * 【对齐旧tr ProcessDefSet.vue: setContentExpression方法】
 * @param field - 表达式字段: noticeExpression(通知表达式) | timeOutNoticeExpression(超时通知表达式)
 */
function openExpressionEditor(field: string) {
  expressionEditorField.value = field;
  // 根据字段获取当前值
  if (field === 'noticeExpression') {
    currentExpression.value = props.opinionConfig.noticeExpression || '';
  } else if (field === 'timeOutNoticeExpression') {
    currentExpression.value = props.opinionConfig.timeOutNoticeExpression || '';
  }
  expressionEditorVisible.value = true;
}

/**
 * 表达式编辑器确认回调
 * 【对齐旧tr ProcessDefSet.vue: setWorkNameExp方法】
 */
function handleExpressionConfirm(expression: string) {
  if (expressionEditorField.value === 'noticeExpression') {
    updateOpinionConfig('noticeExpression', expression);
  } else if (expressionEditorField.value === 'timeOutNoticeExpression') {
    updateOpinionConfig('timeOutNoticeExpression', expression);
  }
  expressionEditorVisible.value = false;
}

/** 处理周排除日期变化 */
function handleWeekDayChange(values: number[]) {
  weekDayExclude.value = values;
}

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

/** 可见性模式选项 */
const visibilityModeOptions = [
  { label: '所有步骤可见', value: 'allStep' },
  { label: '仅本步骤可见', value: 'curStep' },
  { label: '指定步骤可见', value: 'assignStep' },
  { label: '除指定步骤外可见', value: 'noAssignStep' }
];

/** 获取步骤标签 */
function getStepLabel(key: string): string {
  const step = props.steps?.find(s => s.key === key);
  return step?.label || key;
}
</script>

<template>
  <div class="opinion-config-panel">
    <!-- 意见框自定义 -->
    <div class="config-section">
      <div class="section-title">意见框自定义</div>
      <div class="config-row">
        <span class="label">自定义名称:</span>
        <NInput
          style="width: 180px"
          placeholder="输入自定义名称"
          :value="opinionConfig.customOpinionName"
          @update:value="val => updateOpinionConfig('customOpinionName', val)"
        />
      </div>
      <div class="config-row">
        <span class="label">提示文字:</span>
        <NInput
          style="width: 180px"
          placeholder="提示文字"
          :value="opinionConfig.opinionTip"
          @update:value="val => updateOpinionConfig('opinionTip', val)"
        />
      </div>
    </div>

    <!-- 显示选项 -->
    <div class="config-section">
      <div class="section-title">显示选项</div>
      <div class="checkbox-wrap">
        <NCheckbox
          :checked="basicOptions.showQuick"
          @update:checked="val => updateBasicOptions('showQuick', val)"
        >
          显示快捷意见
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showAgree"
          @update:checked="val => updateBasicOptions('showAgree', val)"
        >
          显示同意不同意
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showEvaluate"
          @update:checked="val => updateBasicOptions('showEvaluate', val)"
        >
          显示评价器
        </NCheckbox>
        <NInput
          v-if="basicOptions.showEvaluate"
          style="width: 160px"
          placeholder="评价器名称"
          :value="opinionConfig.evaluateName"
          @update:value="val => updateOpinionConfig('evaluateName', val)"
        />
      </div>
    </div>

    <!-- 反馈时间 -->
    <div class="config-section">
      <div class="section-title">反馈时间</div>
      <div class="checkbox-wrap">
        <NCheckbox
          :checked="basicOptions.showFeedbackTime"
          @update:checked="val => updateBasicOptions('showFeedbackTime', val)"
        >
          显示下次反馈时间
        </NCheckbox>
        <NInput
          v-if="basicOptions.showFeedbackTime"
          style="width: 160px"
          placeholder="反馈文案"
          :value="opinionConfig.feedbackCopywriting"
          @update:value="val => updateOpinionConfig('feedbackCopywriting', val)"
        />
      </div>
    </div>

    <!-- 通知设置 -->
    <div class="config-section">
      <div class="section-title">通知设置</div>
      <div class="checkbox-wrap">
        <NCheckbox
          :checked="basicOptions.enableNotice"
          @update:checked="val => updateBasicOptions('enableNotice', val)"
        >
          启用通知
        </NCheckbox>
      </div>

      <div v-if="basicOptions.enableNotice" class="notice-config">
        <div class="config-row">
          <span class="label">提前通知时间:</span>
          <NInput
            style="width: 160px"
            placeholder="提前通知时间"
            :value="opinionConfig.noticeTime"
            @update:value="val => updateOpinionConfig('noticeTime', val)"
          />
          <NButton text @click="openExpressionEditor('noticeExpression')">
            通知表达式
          </NButton>
        </div>
        <div class="config-row">
          <span class="label">自动@人员:</span>
          <NInput
            style="width: 160px"
            placeholder="点击选择人员"
            readonly
            :value="autoUserText"
            @click="openUserSelector('autoUserList')"
          />
        </div>
        <div class="config-row">
          <span class="label">超时抄送人:</span>
          <NInput
            style="width: 160px"
            placeholder="点击选择人员"
            readonly
            :value="timeOutFeedbackUserText"
            @click="openUserSelector('timeOutFeedbackUserList')"
          />
          <NButton text @click="openExpressionEditor('timeOutNoticeExpression')">
            超时通知表达式
          </NButton>
        </div>
      </div>
    </div>

    <!-- 自定义标签 -->
    <div class="config-section">
      <div class="section-title">自定义标签</div>
      <div class="checkbox-wrap">
        <NCheckbox
          :checked="basicOptions.showCustomLabel"
          @update:checked="val => updateBasicOptions('showCustomLabel', val)"
        >
          显示自定义标签
        </NCheckbox>
        <NSelect
          v-if="basicOptions.showCustomLabel"
          style="width: 200px"
          placeholder="请选择标签类型"
          :options="menuList.map(item => ({ label: item.name, value: item.id }))"
          :value="(basicOptions as any).menuTypeId"
          @update:value="val => updateBasicOptions('menuTypeId' as any, val)"
        />
      </div>
    </div>

    <!-- 显示功能 -->
    <div class="config-section">
      <div class="section-title">显示功能</div>
      <div class="checkbox-wrap">
        <NCheckbox
          :checked="basicOptions.showProcessStepChart"
          @update:checked="val => updateBasicOptions('showProcessStepChart', val)"
        >
          业务步骤图对本步骤可见
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showPublicAtt"
          @update:checked="val => updateBasicOptions('showPublicAtt', val)"
        >
          显示公共附件
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showOpinionEdit"
          @update:checked="val => updateBasicOptions('showOpinionEdit', val)"
        >
          显示意见编辑区
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.backUpOpinionAbled"
          @update:checked="val => updateBasicOptions('backUpOpinionAbled', val)"
        >
          允许后补意见
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showRelatedData"
          @update:checked="val => updateBasicOptions('showRelatedData', val)"
        >
          显示相关数据
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showAutographPhoto"
          @update:checked="val => updateBasicOptions('showAutographPhoto', val)"
        >
          显示意见签名
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showStartTime"
          @update:checked="val => updateBasicOptions('showStartTime', val)"
        >
          显示开始时间
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showConsumeTime"
          @update:checked="val => updateBasicOptions('showConsumeTime', val)"
        >
          显示消耗时间
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.showEditDelOption"
          @update:checked="val => updateBasicOptions('showEditDelOption', val)"
        >
          允许编辑删除意见
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.opinionPosition"
          @update:checked="val => updateBasicOptions('opinionPosition', val)"
        >
          意见在提交
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.userSelectInDetail"
          @update:checked="val => updateBasicOptions('userSelectInDetail', val)"
        >
          选择人员在详情
        </NCheckbox>
      </div>
    </div>

    <!-- 必填设置 -->
    <div class="config-section">
      <div class="section-title">必填设置</div>
      <div class="checkbox-wrap">
        <NCheckbox
          :checked="basicOptions.requiredOpinion"
          @update:checked="val => updateBasicOptions('requiredOpinion', val)"
        >
          意见框必填
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.requiredOption"
          @update:checked="val => updateBasicOptions('requiredOption', val)"
        >
          同意不同意必选
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.agreeRequired"
          @update:checked="val => updateBasicOptions('agreeRequired', val)"
        >
          同意必填
        </NCheckbox>
        <NCheckbox
          :checked="basicOptions.disagreeRequired"
          @update:checked="val => updateBasicOptions('disagreeRequired', val)"
        >
          不同意必填
        </NCheckbox>
      </div>
    </div>

    <!-- 意见位置设置 -->
    <div class="config-section">
      <div class="section-title">意见位置</div>
      <div class="radio-wrap">
        <NRadioGroup
          :value="basicOptions.opinionPosition ? 'submit' : 'normal'"
          @update:value="val => updateBasicOptions('opinionPosition', val === 'submit')"
        >
          <NRadio value="normal">普通模式</NRadio>
          <NRadio value="submit">提交模式（意见在提交按钮附近）</NRadio>
        </NRadioGroup>
      </div>
    </div>

    <!-- 用户选择器组件 -->
    <!-- 【对齐旧tr ProcessDefSet.vue: $refs.userSelectorModel.show()】 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="0"
      @confirm="handleUserConfirm"
    />

    <!-- 表达式编辑器组件 -->
    <!-- 【对齐旧tr ProcessDefSet.vue: setContentExpression方法】 -->
    <ExpressionEditor
      v-model:visible="expressionEditorVisible"
      :title="expressionEditorField === 'noticeExpression' ? '通知表达式' : '超时通知表达式'"
      :expression="currentExpression"
      @confirm="handleExpressionConfirm"
    />
  </div>
</template>

<style scoped>
.opinion-config-panel {
  padding: 8px 0;
}

.config-section {
  padding: 12px 0;
  border-bottom: 1px solid var(--n-border-color);
}

.config-section:last-child {
  border-bottom: none;
}

.section-title {
  font-weight: 500;
  color: var(--n-text-color-1);
  margin-bottom: 12px;
}

.config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.config-row:last-child {
  margin-bottom: 0;
}

.label {
  min-width: 100px;
  color: var(--n-text-color-2);
}

.checkbox-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
}

.notice-config {
  margin-top: 12px;
  padding-left: 16px;
  border-left: 2px solid var(--n-border-color);
}

.radio-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
}

.visibility-section {
  margin-top: 12px;
  padding-left: 16px;
  border-left: 2px solid var(--n-border-color);
}

.visibility-item {
  margin-bottom: 12px;
}

.visibility-item:last-child {
  margin-bottom: 0;
}

.visibility-label {
  font-weight: 500;
  color: var(--n-text-color-2);
  margin-bottom: 8px;
  display: block;
}

.step-select-wrap {
  margin-top: 8px;
}
</style>
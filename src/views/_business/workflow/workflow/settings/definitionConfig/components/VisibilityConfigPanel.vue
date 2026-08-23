<script setup lang="ts">
/**
 * VisibilityConfigPanel - 可见性配置面板组件
 *
 * 功能：
 * 1. 步骤可见性设置（所有步骤可见/仅本步骤可见/指定步骤可见/除指定步骤外可见）
 * 2. 附件可见性设置
 * 3. 意见可见性设置
 *
 * 与j前端 ProcessDefSet.vue 中的可见性设置 100%对齐
 */
import { defineOptions } from 'vue';
import { ref, computed, watch } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NFormItem,
  NRadio,
  NRadioGroup,
  NSelect,
  NCheckboxGroup,
  NCheckbox,
  NText,
  NAlert,
  useMessage
} from 'naive-ui';
import type { VisibilityConfig, StepInfo } from '../types';

defineOptions({ name: 'VisibilityConfigPanel' });

interface Props {
  /** 可见性配置 */
  visibilityConfig: VisibilityConfig;
  /** 步骤列表 */
  steps: StepInfo[];
  /** 当前步骤key */
  currentStepKey: string;
}

const props = withDefaults(defineProps<Props>(), {
  steps: () => [],
  currentStepKey: ''
});

const emit = defineEmits<{
  (e: 'update:visibilityConfig', value: VisibilityConfig): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 可见性模式选项 */
const visibilityModeOptions = [
  { label: '所有步骤可见', value: 'allStep' },
  { label: '仅本步骤可见', value: 'curStep' },
  { label: '指定步骤可见', value: 'assignStep' },
  { label: '除指定步骤外可见', value: 'noAssignStep' }
];

// ==================== 计算属性 ====================

/** 是否显示步骤选择器（本步骤可见性） */
const showStepSelector = computed(() => {
  return props.visibilityConfig.stepShow === 'assignStep' ||
         props.visibilityConfig.stepShow === 'noAssignStep';
});

/** 是否显示附件步骤选择器 */
const showAttStepSelector = computed(() => {
  return props.visibilityConfig.stepAttShow === 'assignStep' ||
         props.visibilityConfig.stepAttShow === 'noAssignStep';
});

/** 是否显示意见步骤选择器 */
const showOpinionStepSelector = computed(() => {
  return props.visibilityConfig.opinionShow === 'assignStep' ||
         props.visibilityConfig.opinionShow === 'noAssignStep';
});

/** 可选择的步骤列表（排除当前步骤） */
const availableSteps = computed(() => {
  return props.steps.filter(s => s.key !== props.currentStepKey);
});

/** 步骤选项（用于Select多选） */
const stepOptions = computed(() => {
  return availableSteps.value.map(s => ({
    label: s.label,
    value: s.key
  }));
});

// ==================== 方法 ====================

/** 更新步骤可见性 */
function updateStepShow(mode: 'allStep' | 'curStep' | 'assignStep' | 'noAssignStep') {
  emit('update:visibilityConfig', {
    ...props.visibilityConfig,
    stepShow: mode,
    showStepList: mode === 'allStep' || mode === 'curStep' ? [] : props.visibilityConfig.showStepList
  });
}

/** 更新附件可见性 */
function updateAttShow(mode: 'allStep' | 'curStep' | 'assignStep' | 'noAssignStep') {
  emit('update:visibilityConfig', {
    ...props.visibilityConfig,
    stepAttShow: mode,
    showAttStepList: mode === 'allStep' || mode === 'curStep' ? [] : props.visibilityConfig.showAttStepList
  });
}

/** 更新意见可见性 */
function updateOpinionShow(mode: 'allStep' | 'curStep' | 'assignStep' | 'noAssignStep') {
  emit('update:visibilityConfig', {
    ...props.visibilityConfig,
    opinionShow: mode,
    showOpinionStepList: mode === 'allStep' || mode === 'curStep' ? [] : props.visibilityConfig.showOpinionStepList
  });
}

/** 更新可见步骤列表（本步骤可见性） */
function updateShowStepList(values: string[]) {
  emit('update:visibilityConfig', {
    ...props.visibilityConfig,
    showStepList: values
  });
}

/** 更新附件可见步骤列表 */
function updateShowAttStepList(values: string[]) {
  emit('update:visibilityConfig', {
    ...props.visibilityConfig,
    showAttStepList: values
  });
}

/** 更新意见可见步骤列表 */
function updateShowOpinionStepList(values: string[]) {
  emit('update:visibilityConfig', {
    ...props.visibilityConfig,
    showOpinionStepList: values
  });
}

/** 获取步骤标签 */
function getStepLabel(key: string): string {
  const step = props.steps.find(s => s.key === key);
  return step?.label || key;
}
</script>

<template>
  <div class="visibility-config-panel">
    <NGrid :cols="2" :x-gap="24" :y-gap="16">
      <!-- 步骤可见性 -->
      <NGi>
        <NCard title="步骤可见性" size="small" class="visibility-card">
          <div class="visibility-item">
            <div class="visibility-title">本步骤对以下步骤可见</div>
            <NRadioGroup
              :value="visibilityConfig.stepShow"
              @update:value="updateStepShow"
              class="radio-group"
            >
              <div v-for="option in visibilityModeOptions" :key="option.value" class="radio-item">
                <NRadio :value="option.value">{{ option.label }}</NRadio>
              </div>
            </NRadioGroup>

            <!-- 指定步骤选择 -->
            <div v-if="showStepSelector" class="step-selector">
              <NSelect
                v-model:value="visibilityConfig.showStepList"
                multiple
                :options="stepOptions"
                placeholder="请选择可见的步骤"
                style="width: 100%"
                @update:value="updateShowStepList"
              />
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 附件可见性 -->
      <NGi>
        <NCard title="附件可见性" size="small" class="visibility-card">
          <div class="visibility-item">
            <div class="visibility-title">本步骤的附件对以下步骤可见</div>
            <NRadioGroup
              :value="visibilityConfig.stepAttShow"
              @update:value="updateAttShow"
              class="radio-group"
            >
              <div v-for="option in visibilityModeOptions" :key="option.value" class="radio-item">
                <NRadio :value="option.value">{{ option.label }}</NRadio>
              </div>
            </NRadioGroup>

            <!-- 指定步骤选择 -->
            <div v-if="showAttStepSelector" class="step-selector">
              <NSelect
                v-model:value="visibilityConfig.showAttStepList"
                multiple
                :options="stepOptions"
                placeholder="请选择附件可见的步骤"
                style="width: 100%"
                @update:value="updateShowAttStepList"
              />
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 意见可见性 -->
      <NGi :span="2">
        <NCard title="意见可见性" size="small" class="visibility-card">
          <div class="visibility-item">
            <div class="visibility-title">审批意见可见</div>
            <NRadioGroup
              :value="visibilityConfig.opinionShow"
              @update:value="updateOpinionShow"
              class="radio-group horizontal"
            >
              <NRadio value="allStep">总是可见</NRadio>
              <NRadio value="curStep">仅本步骤可见</NRadio>
              <NRadio value="assignStep">指定步骤可见</NRadio>
              <NRadio value="noAssignStep">除指定步骤外可见</NRadio>
            </NRadioGroup>

            <!-- 指定步骤选择 -->
            <div v-if="showOpinionStepSelector" class="step-selector">
              <NSelect
                v-model:value="visibilityConfig.showOpinionStepList"
                multiple
                :options="stepOptions"
                placeholder="请选择意见可见的步骤"
                style="width: 100%"
                @update:value="updateShowOpinionStepList"
              />
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 说明提示 -->
    <NAlert type="info" class="tips-alert">
      <template #header>
        <span>可见性说明</span>
      </template>
      <ul class="tips-list">
        <li><strong>所有步骤可见：</strong>所有步骤都可以看到当前步骤的内容</li>
        <li><strong>仅本步骤可见：</strong>只有当前步骤可以看到</li>
        <li><strong>指定步骤可见：</strong>只有选中的步骤可以看到</li>
        <li><strong>除指定步骤外可见：</strong>除选中的步骤外，其他步骤都可以看到</li>
      </ul>
    </NAlert>
  </div>
</template>

<style scoped>
.visibility-config-panel {
  padding: 8px 0;
}

.visibility-card {
  height: 100%;
}

.visibility-card :deep(.n-card__content) {
  padding: 16px;
}

.visibility-item {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.visibility-title {
  font-weight: 500;
  color: var(--n-text-color-1);
  margin-bottom: 8px;
}

.radio-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.radio-group.horizontal {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16px;
}

.radio-item {
  display: flex;
  align-items: center;
}

.step-selector {
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px dashed var(--n-border-color);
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

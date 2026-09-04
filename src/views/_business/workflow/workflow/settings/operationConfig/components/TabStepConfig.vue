/**
 * TabStepConfig - Tab步骤条配置组件
 * @description Tab步骤条配置，包含启用开关、步骤选择、样式选择
 */
<script setup lang="ts">
import { ref, computed } from 'vue';
import { NCheckbox, NSelect, NSpace } from 'naive-ui';


interface StepItem {
  key: string;
  label: string;
  value: boolean;
  editable?: boolean;
}

interface Props {
  modelValue: boolean;
  stepFlag: boolean;
  showTabFlag: boolean;
  tabStepStyle: string;
  tabStepIdList: StepItem[];
  stepList: StepItem[];
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void;
  (e: 'update:stepFlag', value: boolean): void;
  (e: 'update:showTabFlag', value: boolean): void;
  (e: 'update:tabStepStyle', value: string): void;
  (e: 'update:tabStepIdList', value: StepItem[]): void;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  stepFlag: false,
  showTabFlag: false,
  tabStepStyle: '1',
  tabStepIdList: () => [],
  stepList: () => []
});

const emit = defineEmits<Emits>();

// 合并后的步骤列表（包含全部和已完成）
const mergedStepList = computed(() => {
  const steps = [...props.stepList];
  if (!steps.find(s => s.key === 'null')) {
    steps.unshift({ key: 'null', label: '全部', value: true });
  }
  if (!steps.find(s => s.key === 'finish')) {
    steps.push({ key: 'finish', label: '已完成', value: false });
  }
  return steps;
});

// 样式选项
const styleOptions = [
  { id: '1', name: '默认步骤条' },
  { id: '2', name: '迷你步骤条' }
];

// 切换主开关
function toggleMain() {
  emit('update:modelValue', !props.modelValue);
}

// 切换自定义列开关
function toggleStepFlag() {
  emit('update:stepFlag', !props.stepFlag);
}

// 切换显示原Tab开关
function toggleShowTab() {
  emit('update:showTabFlag', !props.showTabFlag);
}

// 切换步骤选中
function toggleStep(index: number) {
  const step = mergedStepList.value[index];
  step.value = !step.value;
  
  const selected = mergedStepList.value.filter(s => s.value);
  emit('update:tabStepIdList', selected.map(s => ({ ...s })));
}

// 更新样式
function updateStyle(value: string) {
  emit('update:tabStepStyle', value);
}
</script>

<template>
  <div class="tab-step-config">
    <div class="config-row">
      <NCheckbox :checked="modelValue" @change="toggleMain" class="mr-2">
        启用Tab步骤条
      </NCheckbox>
      
      <NSpace align="center" :wrap="false">
        <NCheckbox
          v-for="(item, index) in mergedStepList"
          :key="item.key"
          :checked="item.value"
          @change="toggleStep(index)"
          :disabled="index === 0"
          class="mr-2"
        >
          {{ item.label }}
        </NCheckbox>
      </NSpace>
      
      <NSelect
        :value="tabStepStyle"
        :options="styleOptions"
        placeholder="选择样式"
        style="width: 200px; margin-left: 10px"
        @update:value="updateStyle"
      />
      
      <NCheckbox :checked="stepFlag" @change="toggleStepFlag" class="ml-4">
        自定义列
      </NCheckbox>
      
      <NCheckbox :checked="showTabFlag" @change="toggleShowTab" class="ml-4">
        隐藏原Tab
      </NCheckbox>
    </div>
  </div>
</template>

<style scoped>
.tab-step-config {
  padding: 12px 0;
}

.config-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.mr-2 {
  margin-right: 8px;
}

.ml-4 {
  margin-left: 16px;
}
</style>

/**
 * ListStepConfig - 列表步骤条配置组件
 * @description 列表步骤条配置，包含启用开关、步骤选择、样式/角标选择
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
  listStepStyle: string;
  badgeStyle: string;
  listPosition: string;
  listStepIdList: StepItem[];
  stepList: StepItem[];
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void;
  (e: 'update:listStepStyle', value: string): void;
  (e: 'update:badgeStyle', value: string): void;
  (e: 'update:listPosition', value: string): void;
  (e: 'update:listStepIdList', value: StepItem[]): void;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  listStepStyle: '1',
  badgeStyle: '1',
  listPosition: 'top',
  listStepIdList: () => [],
  stepList: () => []
});

const emit = defineEmits<Emits>();

// 合并后的步骤列表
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

// 选项列表
const styleOptions = [
  { id: '1', name: '默认步骤条' },
  { id: '2', name: '卡片步骤条' }
];

const badgeOptions = [
  { id: '1', name: '默认' },
  { id: '2', name: '圆形' }
];

const positionOptions = [
  { id: 'top', name: '上' },
  { id: 'left', name: '左' }
];

// 切换主开关
function toggleMain() {
  emit('update:modelValue', !props.modelValue);
}

// 切换步骤选中
function toggleStep(index: number) {
  const step = mergedStepList.value[index];
  step.value = !step.value;
  
  const selected = mergedStepList.value.filter(s => s.value);
  emit('update:listStepIdList', selected.map(s => ({ ...s })));
}

// 更新样式
function updateStyle(value: string) {
  emit('update:listStepStyle', value);
}

function updateBadge(value: string) {
  emit('update:badgeStyle', value);
}

function updatePosition(value: string) {
  emit('update:listPosition', value);
}
</script>

<template>
  <div class="list-step-config">
    <div class="config-row">
      <NCheckbox :checked="modelValue" @change="toggleMain" class="mr-2">
        启用列表步骤条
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
        :value="listStepStyle"
        :options="styleOptions"
        placeholder="选择样式"
        style="width: 200px; margin-left: 10px"
        @update:value="updateStyle"
      />
      
      <NSelect
        :value="badgeStyle"
        :options="badgeOptions"
        placeholder="角标样式"
        style="width: 150px; margin-left: 10px"
        @update:value="updateBadge"
      />
      
      <NSelect
        :value="listPosition"
        :options="positionOptions"
        placeholder="显示位置"
        style="width: 100px; margin-left: 10px"
        @update:value="updatePosition"
      />
    </div>
  </div>
</template>

<style scoped>
.list-step-config {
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
</style>

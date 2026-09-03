/**
 * FlowKanban - 流程看板视图组件
 * @description 流程任务看板视图，支持步骤Tab切换和统计卡片展示
 */
<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  NCard,
  NGrid,
  NGridItem,
  NSteps,
  NStep,
  NIcon,
  NTag,
  useMessage
} from 'naive-ui';

defineOptions({ name: 'FlowKanban' });

/** 看板步骤项 */
export interface KanbanStepItem {
  key: string;
  label: string;
  num?: number;
}

/** 看板数据项 */
export interface KanbanDataItem {
  name: string;
  value: number;
  company?: string;
  companySize?: number;
  companyColor?: string;
  nameSize?: number;
  nameColor?: string;
  backgroundColor?: string;
  backgroundImg?: string;
  backgroundSize?: number;
  backgroundWidth?: number;
  cardHeight?: number;
  icon?: string;
  iconHeight?: number;
  iconWidth?: number;
  style?: number;
}

const props = withDefaults(defineProps<{
  /** Tab步骤ID列表 */
  tabStepIdList?: KanbanStepItem[];
  /** Tab步骤样式: 1=默认, 2=导航 */
  tabStepStyle?: string;
  /** 看板数据列表 */
  kbDataList?: KanbanDataItem[];
  /** 看板显示标志 */
  tabFlag?: boolean;
  /** 统计显示标志 */
  statisticsFlag?: boolean;
  /** 当前选中的步骤Key */
  activeStep?: string;
}>(), {
  tabStepIdList: () => [],
  kbDataList: () => [],
  tabFlag: true,
  statisticsFlag: false,
  tabStepStyle: '1'
});

const emit = defineEmits<{
  (e: 'changeStep', stepKey: string): void;
}>();

const message = useMessage();

// 当前步骤索引
const currentStep = ref(0);

// 步骤列表（带数量）
const stepListWithNum = computed(() => {
  return props.tabStepIdList?.map((item, index) => ({
    ...item,
    num: item.num || 0
  })) || [];
});

// 处理步骤点击
function handleStepClick(stepKey: string, index: number) {
  currentStep.value = index;
  emit('changeStep', stepKey);
}

// 获取样式配置
function getCardStyle(item: KanbanDataItem): Record<string, string> {
  const style: Record<string, string> = {
    backgroundColor: item.backgroundColor || '#fff',
    minHeight: `${item.cardHeight || 120}px`
  };
  
  if (item.backgroundImg) {
    style.backgroundImage = `url(${item.backgroundImg})`;
    style.backgroundSize = `${item.backgroundSize || 100}%`;
    style.backgroundRepeat = 'no-repeat';
    style.backgroundPosition = 'right bottom';
  }
  
  return style;
}

// 获取数值样式
function getValueStyle(item: KanbanDataItem): Record<string, string> {
  return {
    fontSize: `${item.companySize || 28}px`,
    color: item.companyColor || '#333',
    fontWeight: '700'
  };
}

const formatNumber = (value?: number | string) => {
  return Number(value).toFixed(2);
};

// 获取名称样式
function getNameStyle(item: KanbanDataItem): Record<string, string> {
  return {
    fontSize: `${item.nameSize || 14}px`,
    color: item.nameColor || '#666',
    marginTop: '3px'
  };
}
</script>

<template>
  <div class="flow-kanban">
    <!-- 步骤Tab -->
    <NCard v-if="tabFlag && tabStepIdList?.length" class="step-card">
      <!-- 默认样式 -->
      <NSteps
        v-if="tabStepStyle === '1'"
        v-model:current="currentStep"
        progress-dot
        class="kanban-steps"
      >
        <NStep
          v-for="item in stepListWithNum"
          :key="item.key"
          :title="item.label + (item.num > 0 ? ` (${item.num})` : '')"
          @click="handleStepClick(item.key, stepListWithNum.indexOf(item))"
        />
      </NSteps>

      <!-- 导航样式 -->
      <NSteps
        v-else-if="tabStepStyle === '2'"
        v-model:current="currentStep"
        type="navigation"
        size="small"
        class="kanban-steps"
      >
        <NStep
          v-for="item in stepListWithNum"
          :key="item.key"
          :title="item.label + (item.num > 0 ? ` (${item.num})` : '')"
          @click="handleStepClick(item.key, stepListWithNum.indexOf(item))"
        />
      </NSteps>
    </NCard>

    <!-- 统计卡片 -->
    <NGrid
      v-if="statisticsFlag && kbDataList?.length"
      :cols="4"
      :x-gap="16"
      :y-gap="16"
      :item-responsive="true"
      responsive="screen"
      class="kanban-grid"
    >
      <NGridItem
        v-for="(item, index) in kbDataList"
        :key="index"
        span="0:4 600:2 1200:1"
      >
        <NCard
          :bordered="false"
          class="stat-card"
          :style="getCardStyle(item)"
        >
          <!-- 样式1: 数值在左，名称在右 -->
          <div v-if="item.style === 1" class="stat-layout-1">
            <div class="stat-value-wrapper">
              <div class="stat-value" :style="getValueStyle(item)">
                {{ formatNumber(item.value) }}
              </div>
              <div class="stat-name" :style="getNameStyle(item)">
                {{ item.name }}{{ item.company || '' }}
              </div>
            </div>
            <div v-if="item.icon" class="stat-icon">
              <img
                :src="item.icon"
                :style="{
                  height: `${item.iconHeight || 40}px`,
                  width: `${item.iconWidth || 40}px`
                }"
                alt=""
              />
            </div>
          </div>

          <!-- 样式2: 图标在左，名称和数值在右 -->
          <div v-else-if="item.style === 2" class="stat-layout-2">
            <div v-if="item.icon" class="stat-icon">
              <img
                :src="item.icon"
                :style="{
                  height: `${item.iconHeight || 40}px`,
                  width: `${item.iconWidth || 40}px`
                }"
                alt=""
              />
            </div>
            <div class="stat-value-wrapper">
              <div class="stat-name" :style="getNameStyle(item)">
                {{ item.name }}{{ item.company || '' }}
              </div>
              <div class="stat-value" :style="getValueStyle(item)">
                {{ formatNumber(item.value) }}
              </div>
            </div>
          </div>

          <!-- 默认样式 -->
          <div v-else class="stat-layout-default">
            <div class="stat-value" :style="getValueStyle(item)">
              {{ formatNumber(item.value) }}
            </div>
            <div class="stat-name" :style="getNameStyle(item)">
              {{ item.name }}{{ item.company || '' }}
            </div>
          </div>
        </NCard>
      </NGridItem>
    </NGrid>
  </div>
</template>

<style scoped>
.flow-kanban {
  width: 100%;
}

.step-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.kanban-steps {
  padding: 10px 16px;
}

.kanban-steps :deep(.n-step) {
  cursor: pointer;
}

.kanban-grid {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 12px;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-layout-1,
.stat-layout-2,
.stat-layout-default {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 80px;
}

.stat-layout-1 {
  justify-content: space-between;
  padding: 16px;
}

.stat-layout-2 {
  justify-content: flex-start;
  gap: 16px;
  padding: 16px;
}

.stat-layout-default {
  flex-direction: column;
  text-align: center;
  padding: 16px;
}

.stat-value-wrapper {
  flex: 1;
}

.stat-value {
  line-height: 1.2;
}

.stat-name {
  line-height: 1.4;
}

.stat-icon {
  flex-shrink: 0;
}

.stat-icon img {
  object-fit: contain;
}
</style>

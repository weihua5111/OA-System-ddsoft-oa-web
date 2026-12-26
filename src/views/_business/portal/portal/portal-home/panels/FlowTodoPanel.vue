<script setup lang="ts">
/**
 * 流程待办面板组件
 * 显示待办流程和流程统计的面板
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NGi, NGrid, NIcon, NProgress, NStatistic, NTooltip, useMessage } from 'naive-ui';
import { CaretDownOutline, CaretUpOutline, InformationCircleOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';
import MiniPie from './components/MiniPie.vue';

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

// 状态
const loading = ref(false);

// 流程统计数据
interface FlowData {
  dangQian: number;
  monthAdd: number;
  // 待办明细字段仅 daiBan 使用，已办/待阅统计对象不含这些键，统一可选
  normal?: number;
  earlyWarning?: number;
  timeout?: number;
  progress?: number;
  done?: number;
  yiBan?: number;
  yiBanEfficiency?: number;
}

const daiBan = ref<FlowData>({
  dangQian: 5,
  monthAdd: 3,
  normal: 3,
  earlyWarning: 1,
  timeout: 1
});

const yiBan = ref<FlowData>({
  dangQian: 8,
  monthAdd: 2,
  progress: 3,
  done: 5,
  yiBan: 8,
  yiBanEfficiency: 75
});

const daiYue = ref<FlowData>({
  dangQian: 3,
  monthAdd: 1,
  progress: 1,
  done: 2
});

// 计算属性
const daiBanTrend = computed(() => daiBan.value.monthAdd > 0);
const yiBanTrend = computed(() => yiBan.value.yiBanEfficiency && yiBan.value.yiBanEfficiency > 0);
const daiYueTrend = computed(() => daiYue.value.monthAdd > 0);

// 方法
async function loadFlowData() {
  loading.value = true;
  try {
    // 模拟API调用
    await new Promise(resolve => setTimeout(resolve, 500));

    // 模拟数据
    daiBan.value = {
      dangQian: 12,
      monthAdd: 5,
      normal: 8,
      earlyWarning: 3,
      timeout: 1
    };

    yiBan.value = {
      dangQian: 25,
      monthAdd: 8,
      progress: 10,
      done: 15,
      yiBan: 25,
      yiBanEfficiency: 82
    };

    daiYue.value = {
      dangQian: 7,
      monthAdd: 2,
      progress: 3,
      done: 4
    };
  } catch (error) {
    console.error('Failed to load flow data:', error);
    message.error('加载流程数据失败');
  } finally {
    loading.value = false;
  }
}

function goToBusiness(key: number) {
  // 跳转到流程任务页面
  const routes: Record<number, string> = {
    1: '/workflow/todo', // 待办工作
    2: '/workflow/done', // 已办工作
    4: '/workflow/reading' // 待阅工作
  };

  const url = routes[key] || '/workflow/todo';
  window.open(url, '_blank');
}

function handleRefresh() {
  loading.value = true;
  loadFlowData().finally(() => {
    loading.value = false;
    emit('refresh');
  });
}

onMounted(() => {
  loadFlowData();
});
</script>

<template>
  <PanelContainer title="流程待办" icon="i-carbon:task-complete" :loading="loading" @refresh="handleRefresh">
    <div class="flow-todo-panel">
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="flow-grid">
        <!-- 待办工作 -->
        <NGi>
          <div
            class="flow-card"
            role="button"
            tabindex="0"
            @click="goToBusiness(1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="flow-card-header">
              <span class="flow-card-title">待办工作</span>
              <NTooltip trigger="hover">
                <template #trigger>
                  <NIcon :component="InformationCircleOutline" class="info-icon" aria-hidden="true" />
                </template>
                待办中的工作
              </NTooltip>
            </div>
            <div class="flow-card-value" style="color: #d03050">
              {{ daiBan.dangQian }}
            </div>
            <div class="flow-card-chart">
              <MiniPie :value="daiBan.dangQian" color="#d03050" />
            </div>
            <div class="flow-card-footer">
              <span class="trend" :class="{ positive: daiBanTrend }">
                月增加
                <NIcon :component="daiBanTrend ? CaretUpOutline : CaretDownOutline" aria-hidden="true" />
                {{ daiBan.monthAdd }}
              </span>
            </div>
            <div class="flow-card-stats">
              <span>正常：{{ daiBan.normal }}</span>
              <span>预警：{{ daiBan.earlyWarning }}</span>
              <span>超时：{{ daiBan.timeout }}</span>
            </div>
          </div>
        </NGi>

        <!-- 在办工作 -->
        <NGi>
          <div
            class="flow-card"
            role="button"
            tabindex="0"
            @click="goToBusiness(2)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="flow-card-header">
              <span class="flow-card-title">在办工作</span>
              <NTooltip trigger="hover">
                <template #trigger>
                  <NIcon :component="InformationCircleOutline" class="info-icon" aria-hidden="true" />
                </template>
                已办业务中的进行中的部分
              </NTooltip>
            </div>
            <div class="flow-card-value" style="color: #0094ff">
              {{ (yiBan.yiBan ?? 0) }}
            </div>
            <div class="flow-card-chart">
              <NProgress
                type="line"
                :percentage="yiBan.yiBanEfficiency || 0"
                :height="12"
                :border-radius="6"
                :fill-border-radius="6"
                color="#17d193"
                rail-color="#f0f0f0"
                :show-indicator="false"
              />
            </div>
            <div class="flow-card-footer">
              <span class="trend" :class="{ positive: yiBanTrend }">
                办结率
                <NIcon :component="yiBanTrend ? CaretUpOutline : CaretDownOutline" aria-hidden="true" />
                {{ yiBan.yiBanEfficiency }}%
              </span>
            </div>
            <div class="flow-card-stats">
              <span>进行中：{{ yiBan.progress }}</span>
              <span>已完成：{{ yiBan.done }}</span>
            </div>
          </div>
        </NGi>

        <!-- 待阅工作 -->
        <NGi>
          <div
            class="flow-card"
            role="button"
            tabindex="0"
            @click="goToBusiness(4)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="flow-card-header">
              <span class="flow-card-title">待阅工作</span>
              <NTooltip trigger="hover">
                <template #trigger>
                  <NIcon :component="InformationCircleOutline" class="info-icon" aria-hidden="true" />
                </template>
                待我阅读的数据
              </NTooltip>
            </div>
            <div class="flow-card-value" style="color: #f0a020">
              {{ daiYue.dangQian }}
            </div>
            <div class="flow-card-chart">
              <MiniPie :value="daiYue.dangQian" color="#f0a020" />
            </div>
            <div class="flow-card-footer">
              <span class="trend" :class="{ positive: daiYueTrend }">
                月增加
                <NIcon :component="daiYueTrend ? CaretUpOutline : CaretDownOutline" aria-hidden="true" />
                {{ daiYue.monthAdd }}
              </span>
            </div>
            <div class="flow-card-stats">
              <span>进行中：{{ daiYue.progress }}</span>
              <span>已完成：{{ daiYue.done }}</span>
            </div>
          </div>
        </NGi>

        <!-- 工作数据饼图 -->
        <NGi>
          <div
            class="flow-card pie-card"
            role="button"
            tabindex="0"
            @click="goToBusiness(1)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="flow-card-header">
              <span class="flow-card-title">工作数据</span>
            </div>
            <div class="flow-card-chart">
              <div class="pie-chart-container">
                <svg viewBox="0 0 100 100" class="pie-chart">
                  <!-- 饼图通过CSS实现 -->
                  <circle
                    cx="50"
                    cy="50"
                    r="30"
                    fill="transparent"
                    stroke="#d03050"
                    stroke-width="20"
                    :stroke-dasharray="`${(daiBan.dangQian / (daiBan.dangQian + daiYue.dangQian + (yiBan.yiBan ?? 0))) * 188.5} 188.5`"
                    stroke-dashoffset="0"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="30"
                    fill="transparent"
                    stroke="#18a058"
                    stroke-width="20"
                    :stroke-dasharray="`${((yiBan.yiBan ?? 0) / (daiBan.dangQian + daiYue.dangQian + (yiBan.yiBan ?? 0))) * 188.5} 188.5`"
                    :stroke-dashoffset="`-${(daiBan.dangQian / (daiBan.dangQian + daiYue.dangQian + (yiBan.yiBan ?? 0))) * 188.5}`"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="30"
                    fill="transparent"
                    stroke="#f0a020"
                    stroke-width="20"
                    :stroke-dasharray="`${(daiYue.dangQian / (daiBan.dangQian + daiYue.dangQian + (yiBan.yiBan ?? 0))) * 188.5} 188.5`"
                    :stroke-dashoffset="`-${((daiBan.dangQian + (yiBan.yiBan ?? 0)) / (daiBan.dangQian + daiYue.dangQian + (yiBan.yiBan ?? 0))) * 188.5}`"
                  />
                </svg>
                <div class="pie-center">
                  <span class="pie-total">{{ daiBan.dangQian + daiYue.dangQian + (yiBan.yiBan ?? 0) }}</span>
                  <span class="pie-label">总计</span>
                </div>
              </div>
            </div>
            <div class="pie-legend">
              <div class="legend-item">
                <span class="legend-dot" style="background: #d03050"></span>
                <span>待办 {{ daiBan.dangQian }}</span>
              </div>
              <div class="legend-item">
                <span class="legend-dot" style="background: #18a058"></span>
                <span>已办 {{ (yiBan.yiBan ?? 0) }}</span>
              </div>
              <div class="legend-item">
                <span class="legend-dot" style="background: #f0a020"></span>
                <span>待阅 {{ daiYue.dangQian }}</span>
              </div>
            </div>
          </div>
        </NGi>
      </NGrid>
    </div>
  </PanelContainer>
</template>

<style scoped>
.flow-todo-panel {
  padding: 8px 0;
}

.flow-grid {
  width: 100%;
}

.flow-card {
  background: var(--hover-bg-color);
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  height: 100%;
  min-height: 170px;
}

.flow-card:hover {
  background: var(--fill-3);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.flow-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.flow-card-title {
  font-size: 14px;
  color: #1f1f1f;
  font-weight: 500;
}

.info-icon {
  color: var(--text-3);
  font-size: 14px;
  cursor: help;
}

.flow-card-value {
  font-size: 32px;
  font-weight: 700;
  margin-bottom: 8px;
}

.flow-card-chart {
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}

.flow-card-footer {
  margin-bottom: 8px;
}

.trend {
  font-size: 13px;
  color: #aeaeb2;
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.trend.positive {
  color: #ff9502;
}

.flow-card-stats {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.pie-card {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.pie-card .flow-card-header {
  width: 100%;
}

.pie-chart-container {
  position: relative;
  width: 80px;
  height: 80px;
}

.pie-chart {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.pie-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  display: flex;
  flex-direction: column;
}

.pie-total {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1;
}

.pie-label {
  font-size: 10px;
  color: var(--text-3);
}

.pie-legend {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  margin-top: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--text-2);
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
</style>

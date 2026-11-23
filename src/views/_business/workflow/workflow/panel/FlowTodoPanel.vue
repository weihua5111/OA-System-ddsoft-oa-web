<script setup lang="ts">
/**
 * FlowTodoPanel - 待办工作面板组件
 *
 * 功能：
 * 1. 卡片式布局展示待办/在办/待阅/已办工作统计
 * 2. 迷你柱状图展示趋势
 * 3. 进度条展示办结率
 * 4. 点击卡片标题或统计数字跳转到对应页面
 *
 * 使用方式：
 * ```vue
 * <FlowTodoPanel />
 * ```
 */
import { defineOptions } from 'vue';
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NCard, NGi, NGrid, NProgress, NSpin, NTooltip } from 'naive-ui';
import { fetchDoingWorkData, fetchReadWorkData, fetchTodoWorkData } from '@/service/api/workflow';
import type { DoingWorkCard, ReadWorkCard, TodoWorkCard } from '@/service/api/workflow/types';
import { useEcharts } from '@/hooks/common/echarts';
import Icon from '@/components/common/Icon.vue';

defineOptions({ name: 'FlowTodoPanel' });

const router = useRouter();

// ==================== 状态 ====================

/** 加载状态 */
const loading = ref(true);

/** 待办工作数据 */
const todoWorkData = reactive<TodoWorkCard>({
  current: 0,
  monthAdd: 0,
  normal: 0,
  earlyWarning: 0,
  timeout: 0,
  progress: 0,
  done: 0,
  barData: []
});

/** 在办工作数据 */
const doingWorkData = reactive<DoingWorkCard>({
  doing: 0,
  completed: 0,
  completionRate: 0,
  progress: 0,
  done: 0
});

/** 待阅工作数据 */
const readWorkData = reactive<ReadWorkCard>({
  current: 0,
  monthAdd: 0,
  progress: 0,
  done: 0,
  barData: []
});

/** 已办工作数据 */
const doneWorkData = reactive({
  current: 0,
  monthDone: 0
});

// ==================== 迷你柱状图配置 ====================

/** 待办柱状图 DOM 引用 */
const todoBarRef = ref<HTMLElement | null>(null);
const { domRef: todoBarDomRef, updateOptions: updateTodoBarOptions } = useEcharts(() => ({
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    formatter: '{b}: {c}'
  },
  grid: {
    left: 0,
    right: 0,
    top: 4,
    bottom: 0,
    containLabel: true
  },
  xAxis: {
    type: 'category',
    data: [],
    show: false
  },
  yAxis: {
    type: 'value',
    show: false
  },
  series: [
    {
      type: 'bar',
      data: [],
      itemStyle: {
        color: '#18af92',
        borderRadius: [2, 2, 0, 0]
      },
      barMaxWidth: 12
    }
  ]
}));

/** 待阅柱状图 DOM 引用 */
const readBarRef = ref<HTMLElement | null>(null);
const { domRef: readBarDomRef, updateOptions: updateReadBarOptions } = useEcharts(() => ({
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'shadow' },
    formatter: '{b}: {c}'
  },
  grid: {
    left: 0,
    right: 0,
    top: 4,
    bottom: 0,
    containLabel: true
  },
  xAxis: {
    type: 'category',
    data: [],
    show: false
  },
  yAxis: {
    type: 'value',
    show: false
  },
  series: [
    {
      type: 'bar',
      data: [],
      itemStyle: {
        color: '#ff9502',
        borderRadius: [2, 2, 0, 0]
      },
      barMaxWidth: 12
    }
  ]
}));

// ==================== 计算属性 ====================

/** 卡片颜色映射 */
const cardColors = {
  todo: '#f5222d',
  doing: '#0094ff',
  read: '#faad14',
  done: '#18af92'
};

// ==================== 方法 ====================

/**
 * 加载面板数据
 */
async function loadPanelData() {
  loading.value = true;
  try {
    // 并行加载各项数据
    const [todoRes, doingRes, readRes] = await Promise.all([
      fetchTodoWorkData().catch(() => null),
      fetchDoingWorkData().catch(() => null),
      fetchReadWorkData().catch(() => null)
    ]);

    // 填充待办数据
    if (todoRes?.data) {
      Object.assign(todoWorkData, todoRes.data);
      updateTodoBarOptions(opts => {
        if (opts.xAxis && opts.series?.[0]) {
          opts.xAxis.data = todoWorkData.barData.map(item => item.date);
          opts.series[0].data = todoWorkData.barData.map(item => item.value);
        }
        return opts;
      });
    }

    // 填充在办数据
    if (doingRes?.data) {
      Object.assign(doingWorkData, doingRes.data);
    }

    // 填充待阅数据
    if (readRes?.data) {
      Object.assign(readWorkData, readRes.data);
      updateReadBarOptions(opts => {
        if (opts.xAxis && opts.series?.[0]) {
          opts.xAxis.data = readWorkData.barData.map(item => item.date);
          opts.series[0].data = readWorkData.barData.map(item => item.value);
        }
        return opts;
      });
    }
  } finally {
    loading.value = false;
  }
}

/**
 * 跳转到对应页面
 * @param type 页面类型: 1-待办, 2-在办, 3-已办, 4-待阅
 */
function goToBusiness(type: number) {
  const routes: Record<number, string> = {
    1: '/workflow/task/todo',
    2: '/workflow/task/doing',
    3: '/workflow/task/done',
    4: '/workflow/task/read'
  };
  const route = routes[type];
  if (route) {
    router.push(route);
  }
}

/**
 * 格式化数字
 */
function formatNumber(num: number): string {
  if (num >= 10000) {
    return `${(num / 10000).toFixed(1)}w`;
  }
  return num.toString();
}

/**
 * 获取增长趋势图标
 */
function getTrendIcon(monthAdd: number): string {
  return monthAdd > 0 ? 'material-symbols:trending-up' : 'material-symbols:trending-down';
}

/**
 * 获取增长趋势颜色
 */
function getTrendColor(monthAdd: number): string {
  return monthAdd > 0 ? '#ff4d4f' : '#18af92';
}

onMounted(() => {
  loadPanelData();
});
</script>

<template>
  <NSpin :show="loading" class="flow-todo-panel">
    <NGrid :x-gap="16" :y-gap="16" :cols="4" responsive="screen" :item-responsive="true">
      <!-- 待办工作卡片 -->
      <NGi :span="1">
        <NCard class="todo-card" :bordered="false" hoverable @click="goToBusiness(1)">
          <template #header>
            <div
              class="card-header"
              role="button"
              tabindex="0"
              @click.stop="goToBusiness(1)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="card-title">待办工作</span>
              <NTooltip trigger="hover">
                <template #trigger>
                  <Icon icon="material-symbols:info-outline" class="info-icon" aria-hidden="true" />
                </template>
                待办中的工作
              </NTooltip>
            </div>
          </template>

          <div class="card-content">
            <!-- 数字 -->
            <div class="card-total" :style="{ color: cardColors.todo }">
              {{ formatNumber(todoWorkData.current) }}
            </div>

            <!-- 迷你柱状图 -->
            <div ref="todoBarDomRef" class="mini-bar-chart"></div>

            <!-- 月增加 -->
            <div class="card-right">
              <span class="month-add" :style="{ color: getTrendColor(todoWorkData.monthAdd) }">
                <Icon :icon="getTrendIcon(todoWorkData.monthAdd)" class="trend-icon" aria-hidden="true" />
                {{ todoWorkData.monthAdd }}
              </span>
              <span class="month-label">月增加</span>
            </div>
          </div>

          <template #footer>
            <div class="card-footer">
              <span class="footer-item">
                正常:
                <span class="footer-value">{{ todoWorkData.normal }}</span>
              </span>
              <span class="footer-item warning">
                预警:
                <span class="footer-value">{{ todoWorkData.earlyWarning }}</span>
              </span>
              <span class="footer-item danger">
                超时:
                <span class="footer-value">{{ todoWorkData.timeout }}</span>
              </span>
            </div>
          </template>
        </NCard>
      </NGi>

      <!-- 在办工作卡片 -->
      <NGi :span="1">
        <NCard class="doing-card" :bordered="false" hoverable @click="goToBusiness(2)">
          <template #header>
            <div
              class="card-header"
              role="button"
              tabindex="0"
              @click.stop="goToBusiness(2)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="card-title">在办工作</span>
              <NTooltip trigger="hover">
                <template #trigger>
                  <Icon icon="material-symbols:info-outline" class="info-icon" aria-hidden="true" />
                </template>
                已办业务中的进行中的部分
              </NTooltip>
            </div>
          </template>

          <div class="card-content">
            <!-- 数字 -->
            <div class="card-total" :style="{ color: cardColors.doing }">
              {{ formatNumber(doingWorkData.doing) }}
            </div>

            <!-- 进度条 -->
            <div class="progress-wrapper">
              <NProgress
                type="line"
                :percentage="doingWorkData.completionRate"
                :height="15"
                :border-radius="4"
                :fill-border-radius="4"
                :color="cardColors.doing"
                rail-color="#e8e8e8"
                :show-indicator="false"
              />
            </div>

            <!-- 办结率 -->
            <div class="card-right">
              <span class="month-add" :style="{ color: cardColors.doing }">
                <Icon icon="material-symbols:trending-up" class="trend-icon" aria-hidden="true" />
                {{ doingWorkData.completionRate }}%
              </span>
              <span class="month-label">办结率</span>
            </div>
          </div>

          <template #footer>
            <div class="card-footer">
              <span class="footer-item">
                本月进行中:
                <span class="footer-value">{{ doingWorkData.progress }}</span>
              </span>
              <span class="footer-item">
                本月已完成:
                <span class="footer-value">{{ doingWorkData.done }}</span>
              </span>
            </div>
          </template>
        </NCard>
      </NGi>

      <!-- 待阅工作卡片 -->
      <NGi :span="1">
        <NCard class="read-card" :bordered="false" hoverable @click="goToBusiness(4)">
          <template #header>
            <div
              class="card-header"
              role="button"
              tabindex="0"
              @click.stop="goToBusiness(4)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="card-title">待阅工作</span>
              <NTooltip trigger="hover">
                <template #trigger>
                  <Icon icon="material-symbols:info-outline" class="info-icon" aria-hidden="true" />
                </template>
                待我阅读的数据
              </NTooltip>
            </div>
          </template>

          <div class="card-content">
            <!-- 数字 -->
            <div class="card-total" :style="{ color: cardColors.read }">
              {{ formatNumber(readWorkData.current) }}
            </div>

            <!-- 迷你柱状图 -->
            <div ref="readBarDomRef" class="mini-bar-chart"></div>

            <!-- 月增加 -->
            <div class="card-right">
              <span class="month-add" :style="{ color: getTrendColor(readWorkData.monthAdd) }">
                <Icon :icon="getTrendIcon(readWorkData.monthAdd)" class="trend-icon" aria-hidden="true" />
                {{ readWorkData.monthAdd }}
              </span>
              <span class="month-label">月增加</span>
            </div>
          </div>

          <template #footer>
            <div class="card-footer">
              <span class="footer-item">
                进行中:
                <span class="footer-value">{{ readWorkData.progress }}</span>
              </span>
              <span class="footer-item">
                已完成:
                <span class="footer-value">{{ readWorkData.done }}</span>
              </span>
            </div>
          </template>
        </NCard>
      </NGi>

      <!-- 已办工作卡片 -->
      <NGi :span="1">
        <NCard class="done-card" :bordered="false" hoverable @click="goToBusiness(3)">
          <template #header>
            <div
              class="card-header"
              role="button"
              tabindex="0"
              @click.stop="goToBusiness(3)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="card-title">已办工作</span>
              <NTooltip trigger="hover">
                <template #trigger>
                  <Icon icon="material-symbols:info-outline" class="info-icon" aria-hidden="true" />
                </template>
                我已办理的工作
              </NTooltip>
            </div>
          </template>

          <div class="card-content">
            <!-- 数字 -->
            <div class="card-total" :style="{ color: cardColors.done }">
              {{ formatNumber(doneWorkData.current) }}
            </div>

            <!-- 空图表占位 -->
            <div class="empty-chart-placeholder">
              <Icon icon="material-symbols:check-circle-outline" class="placeholder-icon" aria-hidden="true" />
            </div>

            <!-- 月完成 -->
            <div class="card-right">
              <span class="month-add" :style="{ color: cardColors.done }">
                <Icon icon="material-symbols:trending-up" class="trend-icon" aria-hidden="true" />
                {{ doneWorkData.monthDone }}
              </span>
              <span class="month-label">本月完成</span>
            </div>
          </div>

          <template #footer>
            <div class="card-footer single">
              <span class="footer-item">
                <Icon icon="material-symbols:history" class="footer-icon" aria-hidden="true" />
                查看历史记录
              </span>
            </div>
          </template>
        </NCard>
      </NGi>
    </NGrid>
  </NSpin>
</template>

<style scoped>
.flow-todo-panel {
  width: 100%;
}

:deep(.n-card) {
  border-radius: 12px;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

:deep(.n-card:hover) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

:deep(.n-card__content) {
  padding: 0 16px 8px;
}

:deep(.n-card__footer) {
  padding: 8px 16px;
  border-top: 1px solid var(--n-border-color);
}

:deep(.n-card-header) {
  padding: 12px 16px 8px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
}

.card-title {
  font-size: 14px;
  font-weight: 500;
  color: #1f1f1f;
}

.info-icon {
  font-size: 14px;
  color: var(--text-3);
  cursor: help;
}

.card-content {
  position: relative;
  min-height: 100px;
}

.card-total {
  font-size: 32px;
  font-weight: 600;
  line-height: 1.2;
  margin-bottom: 8px;
}

.mini-bar-chart {
  width: 100%;
  height: 50px;
  margin: 4px 0;
}

.card-right {
  position: absolute;
  right: 0;
  bottom: 0;
  text-align: right;
}

.month-add {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  font-size: 14px;
  font-weight: 500;
  gap: 2px;
}

.trend-icon {
  font-size: 14px;
}

.month-label {
  display: block;
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

.progress-wrapper {
  margin: 8px 0;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.card-footer.single {
  justify-content: center;
}

.footer-item {
  font-size: 12px;
  color: var(--text-3);
}

.footer-value {
  color: #1f1f1f;
  font-weight: 500;
}

.footer-item.warning .footer-value {
  color: #faad14;
}

.footer-item.danger .footer-value {
  color: #f5222d;
}

.footer-icon {
  font-size: 14px;
  margin-right: 4px;
}

.empty-chart-placeholder {
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 4px 0;
}

.placeholder-icon {
  font-size: 32px;
  color: #e8e8e8;
}

/* 响应式适配 */
@media (max-width: 1200px) {
  :deep(.n-grid) {
    --n-grid-item-col-1: 1;
    --n-grid-item-col-2: 1;
    --n-grid-item-col-3: 1;
    --n-grid-item-col-4: 1;
  }
}
</style>

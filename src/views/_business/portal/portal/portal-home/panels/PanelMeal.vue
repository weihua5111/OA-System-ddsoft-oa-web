<script setup lang="ts">
/**
 * 套餐面板组件
 * j前端参考: 旧tr\src\components\CustomLayoutComponents\MealPanels\MealPanel1.vue
 *
 * 功能说明：
 * 1. 今日日期展示（日期+星期）
 * 2. 午餐订餐操作（用餐/不用餐）
 * 3. 晚餐订餐操作（用餐/不用餐）
 * 4. 截止时间自动禁用
 * 5. 已订餐状态显示
 * 6. 用餐统计展示
 *
 * 样式对齐j前端：
 * - 卡片式布局，圆角12px
 * - 午餐图标：橙色背景（#fff1e2）图标色（#ff9743）
 * - 晚餐图标：蓝色背景（#ebf4ff）图标色（#457afe）
 * - 按钮样式：圆角12px，宽70px，高33px
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { NButton, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import { RestaurantOutline, TimeOutline } from '@vicons/ionicons5';
import {
  type MealConfig,
  type MealOrder,
  type MealStatistics,
  fetchMealConfig,
  fetchMealStatistics,
  fetchTodayMealOrder,
  submitMealOrder
} from '@/service/api/portal-panel-enhanced';
import PanelContainer from '../../components/PanelContainer.vue';
import { mockMealConfig, mockMealOrder, mockMealStatistics } from './mock-data';

// Props & Emits

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'orderSuccess', type: 'lunch' | 'dinner'): void;
}>();

// 状态定义

/** 加载状态 */
const loading = ref(false);
/** 提交状态（防重复） */
const submitting = ref(false);
/** 当前时间（用于判断是否在截止时间前） */
const currentTime = ref(new Date());
/** 定时器引用 */
const timerRef = ref<number | null>(null);

/** 订餐配置 */
const mealConfig = shallowRef<MealConfig | null>(null);
/** 今日订餐信息 */
const mealOrder = shallowRef<MealOrder | null>(null);
/** 订餐统计 */
const mealStats = shallowRef<MealStatistics | null>(null);

// 使用Mock数据标志
const useMockData = ref(true);

// 计算属性

/**
 * 今日日期显示
 */
const today = computed(() => {
  const d = currentTime.value;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
});

/**
 * 今日日期简化显示
 */
const todaySimple = computed(() => {
  const d = currentTime.value;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
});

/**
 * 今日星期
 */
const weekDay = computed(() => {
  const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return weeks[currentTime.value.getDay()];
});

/**
 * 是否已报餐
 */
const hasOrderedMeal = computed(() => {
  return mealOrder.value?.haveLunch === 1 || mealOrder.value?.haveDinner === 1;
});

/**
 * 当前分钟数（用于时间比较）
 */
const currentMinutes = computed(() => {
  return currentTime.value.getHours() * 60 + currentTime.value.getMinutes();
});

/**
 * 午餐截止时间分钟数
 */
const lunchDeadlineMinutes = computed(() => {
  if (!mealConfig.value?.lunchDeadline) return 9 * 60 + 30; // 默认 09:30
  const [h, m] = mealConfig.value.lunchDeadline.split(':').map(Number);
  return h * 60 + m;
});

/**
 * 晚餐截止时间分钟数
 */
const dinnerDeadlineMinutes = computed(() => {
  if (!mealConfig.value?.dinnerDeadline) return 16 * 60 + 30; // 默认 16:30
  const [h, m] = mealConfig.value.dinnerDeadline.split(':').map(Number);
  return h * 60 + m;
});

/**
 * 是否可以订午餐
 */
const canOrderLunch = computed(() => {
  if (!mealConfig.value?.enableLunch) return false;
  if (mealOrder.value?.haveLunch !== null && mealOrder.value?.haveLunch !== undefined) return false;
  return currentMinutes.value < lunchDeadlineMinutes.value;
});

/**
 * 是否可以订晚餐
 */
const canOrderDinner = computed(() => {
  if (!mealConfig.value?.enableDinner) return false;
  if (mealOrder.value?.haveDinner !== null && mealOrder.value?.haveDinner !== undefined) return false;
  return currentMinutes.value < dinnerDeadlineMinutes.value;
});

/**
 * 是否已订午餐
 */
const hasOrderedLunch = computed(() => {
  return mealOrder.value?.haveLunch === 1;
});

/**
 * 是否已订晚餐
 */
const hasOrderedDinner = computed(() => {
  return mealOrder.value?.haveDinner === 1;
});

/**
 * 午餐是否已截止
 */
const lunchDisabled = computed(() => {
  if (mealOrder.value?.haveLunch === 1) return currentMinutes.value >= lunchDeadlineMinutes.value;
  return currentMinutes.value >= lunchDeadlineMinutes.value;
});

/**
 * 晚餐是否已截止
 */
const dinnerDisabled = computed(() => {
  if (mealOrder.value?.haveDinner === 1) return currentMinutes.value >= dinnerDeadlineMinutes.value;
  return currentMinutes.value >= dinnerDeadlineMinutes.value;
});

// 方法定义

const message = useMessage();

/**
 * 格式化时间
 */
function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * 订餐操作
 * @param type 餐次类型
 * @param have 是否用餐
 */
async function handleMeal(type: 'lunch' | 'dinner', have: boolean) {
  if (submitting.value) return;

  submitting.value = true;

  try {
    if (useMockData.value) {
      // Mock模式
      await new Promise(resolve => setTimeout(resolve, 500));

      if (type === 'lunch') {
        mealOrder.value = {
          ...mealOrder.value,
          haveLunch: have ? 1 : 0
        } as MealOrder;
      } else {
        mealOrder.value = {
          ...mealOrder.value,
          haveDinner: have ? 1 : 0
        } as MealOrder;
      }

      message.success(have ? '已选择用餐' : '已选择不用餐');

      // 更新统计
      await loadMealStatistics();
    } else {
      // 真实API调用
      const res = await submitMealOrder({ type, have });

      if (!res.error) {
        window.$message?.success(have ? '订餐成功' : '已取消订餐');

        // 重新加载数据
        await Promise.all([loadTodayMealOrder(), loadMealStatistics()]);

        emit('orderSuccess', type);
      } else {
        const backendMsg = (res.error.response?.data as { msg?: string; message?: string } | undefined)?.msg
          || (res.error.response?.data as { msg?: string; message?: string } | undefined)?.message;
        window.$message?.error(backendMsg || '操作失败，请重试');
      }
    }
  } catch (error) {
    console.error('订餐操作失败:', error);
    window.$message?.error('操作失败，请重试');
  } finally {
    submitting.value = false;
  }
}

/**
 * 午餐订餐
 */
async function handleOrderLunch() {
  await handleMeal('lunch', true);
}

/**
 * 午餐取消
 */
async function handleCancelLunch() {
  await handleMeal('lunch', false);
}

/**
 * 晚餐订餐
 */
async function handleOrderDinner() {
  await handleMeal('dinner', true);
}

/**
 * 晚餐取消
 */
async function handleCancelDinner() {
  await handleMeal('dinner', false);
}

/**
 * 加载订餐配置
 */
async function loadMealConfig() {
  try {
    if (useMockData.value) {
      mealConfig.value = mockMealConfig();
    } else {
      const res = await fetchMealConfig();
      if (!res.error && res.data) {
        mealConfig.value = res.data;
      }
    }
  } catch (error) {
    console.error('加载订餐配置失败:', error);
  }
}

/**
 * 加载今日订餐信息
 */
async function loadTodayMealOrder() {
  loading.value = true;
  try {
    if (useMockData.value) {
      await new Promise(resolve => setTimeout(resolve, 300));
      mealOrder.value = mockMealOrder();
    } else {
      const res = await fetchTodayMealOrder();
      if (!res.error && res.data) {
        mealOrder.value = res.data;
      }
    }
  } catch (error) {
    console.error('加载订餐信息失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 加载订餐统计
 */
async function loadMealStatistics() {
  try {
    if (useMockData.value) {
      mealStats.value = mockMealStatistics();
    } else {
      const res = await fetchMealStatistics();
      if (!res.error && res.data) {
        mealStats.value = res.data;
      }
    }
  } catch (error) {
    console.error('加载订餐统计失败:', error);
  }
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await Promise.all([loadMealConfig(), loadTodayMealOrder(), loadMealStatistics()]);
  emit('refresh');
  message.success('刷新成功');
}

// 生命周期

/**
 * 组件挂载
 */
onMounted(() => {
  // 启动时间更新定时器（每秒检查一次）
  timerRef.value = window.setInterval(() => {
    currentTime.value = new Date();
  }, 1000);

  // 加载初始数据
  Promise.all([loadMealConfig(), loadTodayMealOrder(), loadMealStatistics()]);
});

/**
 * 组件卸载前清理
 */
onBeforeUnmount(() => {
  if (timerRef.value !== null) {
    clearInterval(timerRef.value);
    timerRef.value = null;
  }
});
</script>

<template>
  <div class="meal-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px; overflow: hidden">
      <template #header>
        <div class="panel-header">
          <div class="header-left">
            <span class="panel-title">
              <NIcon
                :component="RestaurantOutline"
                :size="18"
                style="margin-right: 8px; color: #ff9743"
                aria-hidden="true"
              />
              今日订餐
            </span>
          </div>
          <div class="header-right">
            <span class="date">{{ today }}</span>
            <span class="day">{{ weekDay }}</span>
            <NTag v-if="hasOrderedMeal" type="success" size="small" round>已报餐</NTag>
            <NTag v-else type="default" size="small" round>未报餐</NTag>
          </div>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="meal-content">
          <!-- 午餐区域 -->
          <div v-if="mealConfig?.enableLunch !== false" class="meal-item">
            <div class="meal-icon lunch-icon">
              <NIcon :size="24" :component="RestaurantOutline" aria-hidden="true" />
            </div>
            <div class="meal-info">
              <div class="meal-title">午餐</div>
              <div v-if="mealStats?.lunch" class="meal-stats">
                <span class="stat-ordered">{{ mealStats.lunch.ordered }}人已订</span>
                <span class="stat-not-ordered">{{ mealStats.lunch.notOrdered }}人未订</span>
              </div>
              <div v-if="mealConfig?.lunchDeadline" class="meal-deadline">
                <NIcon :size="12" :component="TimeOutline" aria-hidden="true" />
                <span>截止 {{ formatTime(lunchDeadlineMinutes) }}</span>
              </div>
            </div>
            <div class="meal-action">
              <!-- 已订餐状态 -->
              <template v-if="hasOrderedLunch">
                <div
                  class="btn ordered"
                  role="button"
                  tabindex="0"
                  @click="handleCancelLunch"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  不用餐
                </div>
              </template>

              <!-- 未订餐状态 -->
              <template v-else>
                <div
                  class="btn"
                  :class="[{ disabled: lunchDisabled }]"
                  role="button"
                  tabindex="0"
                  @click="!lunchDisabled && handleOrderLunch()"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  用餐
                </div>
              </template>
            </div>
          </div>

          <!-- 晚餐区域 -->
          <div v-if="mealConfig?.enableDinner !== false" class="meal-item">
            <div class="meal-icon dinner-icon">
              <NIcon :size="24" :component="RestaurantOutline" aria-hidden="true" />
            </div>
            <div class="meal-info">
              <div class="meal-title">晚餐</div>
              <div v-if="mealStats?.dinner" class="meal-stats">
                <span class="stat-ordered">{{ mealStats.dinner.ordered }}人已订</span>
                <span class="stat-not-ordered">{{ mealStats.dinner.notOrdered }}人未订</span>
              </div>
              <div v-if="mealConfig?.dinnerDeadline" class="meal-deadline">
                <NIcon :size="12" :component="TimeOutline" aria-hidden="true" />
                <span>截止 {{ formatTime(dinnerDeadlineMinutes) }}</span>
              </div>
            </div>
            <div class="meal-action">
              <!-- 已订餐状态 -->
              <template v-if="hasOrderedDinner">
                <div
                  class="btn ordered"
                  role="button"
                  tabindex="0"
                  @click="handleCancelDinner"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  不用餐
                </div>
              </template>

              <!-- 未订餐状态 -->
              <template v-else>
                <div
                  class="btn"
                  :class="[{ disabled: dinnerDisabled }]"
                  role="button"
                  tabindex="0"
                  @click="!dinnerDisabled && handleOrderDinner()"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  用餐
                </div>
              </template>
            </div>
          </div>

          <!-- 订餐说明 -->
          <div v-if="mealConfig?.remarks" class="meal-tips">
            <span class="tips-text">{{ mealConfig.remarks }}</span>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.meal-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
}

.header-left {
  display: flex;
  align-items: center;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.date {
  color: var(--text-1);
  font-weight: 500;
}

.day {
  color: #96999e;
}

/* 餐次内容 */
.meal-content {
  padding: 16px 20px;
}

/* 餐次项 */
.meal-item {
  display: flex;
  align-items: center;
  height: 78px;
  border: 1px solid var(--line-color);
  border-radius: 12px;
  margin-bottom: 14px;
  padding: 12px 19px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.meal-item:last-of-type {
  margin-bottom: 0;
}

.meal-item:hover {
  border-color: #ddd;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

/* 图标区域 */
.meal-icon {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 54px;
  height: 54px;
  border-radius: 12px;
  flex-shrink: 0;
}

.lunch-icon {
  background: #fff1e2;
  color: #ff9743;
}

.dinner-icon {
  background: #ebf4ff;
  color: #457afe;
}

/* 信息区域 */
.meal-info {
  flex: 1;
  margin-left: 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meal-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.meal-stats {
  display: flex;
  gap: 12px;
  font-size: 12px;
}

.stat-ordered {
  color: #18a058;
}

.stat-not-ordered {
  color: #f0a020;
}

.meal-deadline {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

/* 操作按钮 */
.meal-action {
  margin-left: auto;
}

.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 70px;
  height: 33px;
  background: #f3f3f3;
  color: var(--text-1);
  border: 1px solid #e5e5e5;
  border-radius: 12px;
  font-size: 13px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  user-select: none;
}

.btn:hover:not(.disabled) {
  background: #457afe;
  color: #ffffff;
  border-color: #457afe;
}

.btn.ordered {
  background: #457afe;
  color: #ffffff;
  border-color: #457afe;
}

.btn.ordered:hover {
  background: #f5212d;
  border-color: #f5212d;
}

.btn.disabled {
  background: #e5e5e5;
  color: var(--text-3);
  border-color: #e5e5e5;
  cursor: not-allowed;
  opacity: 0.7;
}

/* 订餐提示 */
.meal-tips {
  margin-top: 14px;
  padding: 10px 12px;
  background: #f0f9f4;
  border-radius: 8px;
  border: 1px solid #e0f0e8;
}

.tips-text {
  font-size: 12px;
  color: #18a058;
  line-height: 1.5;
}

:deep(.n-card) {
  border-radius: 8px;
}

/* 响应式适配 */
@media (max-width: 480px) {
  .meal-item {
    flex-wrap: wrap;
    height: auto;
    padding: 14px;
    gap: 12px;
  }

  .meal-info {
    flex: 1 1 calc(100% - 68px);
    margin-left: 0;
  }

  .meal-action {
    margin-left: auto;
  }
}
</style>

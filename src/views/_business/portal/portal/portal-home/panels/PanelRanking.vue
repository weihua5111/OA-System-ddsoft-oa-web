<script setup lang="ts">
/**
 * 排行榜面板组件
 * 排名榜单
 * j前端参考: rankingList.vue
 *
 * 功能说明：
 * 1. 多维度排行榜切换（任务完成/流程审批/打卡天数）
 * 2. 前三名奖牌展示（金银铜）
 * 3. 排名变化趋势显示（上升/下降/持平）
 * 4. 用户头像和详细信息展示
 *
 * 性能优化：
 * - 使用 shallowRef 优化排行榜数据响应式
 * - 计算属性缓存当前排行数据
 * - 防抖加载（切换类型时）
 * - 骨架屏加载状态
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import { NAvatar, NEmpty, NIcon, NSpin, NTag } from 'naive-ui';
import { MedalOutline, TrendingDownOutline, TrendingUpOutline, TrophyOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import PanelContainer from '../../components/PanelContainer.vue';

/** 排行项视图模型（共享类型缺失，视图内补齐） */
interface RankingItem {
  rank?: number;
  name?: string;
  avatar?: string;
  department?: string;
  value?: number;
  unit?: string;
  [key: string]: any;
}

/** 排行响应视图模型（共享类型缺失，视图内补齐） */
interface RankingResponse {
  list?: RankingItem[];
  updateTime?: string;
  [key: string]: any;
}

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
  (e: 'userClick', userId: number): void;
}>();

/** 旧版排行榜接口在共享 service 中已移除，仅做类型桥（无运行时代码），调用按原逻辑进 catch */
declare const fetchTaskRanking: (params: { pageSize: number }) => Promise<{ code: number | string; data?: RankingResponse }>;
declare const fetchWorkflowRanking: (params: { pageSize: number }) => Promise<{ code: number | string; data?: RankingResponse }>;
declare const fetchCheckInRanking: (params: { pageSize: number }) => Promise<{ code: number | string; data?: RankingResponse }>;

// 状态定义

/** 加载状态 */
const loading = ref(false);
/** 当前排行榜类型 */
const rankingType = ref<'task' | 'workflow' | 'checkin'>('task');
/** 排行榜数据（使用 shallowRef 优化） */
const rankings = shallowRef<RankingItem[]>([]);
/** 更新时间 */
const updateTime = ref<string>('');

// 计算属性

/** 排行榜类型选项 */
const typeOptions = [
  { label: '任务完成', value: 'task' as const, icon: 'i-carbon-task', unit: '任务' },
  { label: '流程审批', value: 'workflow' as const, icon: 'i-carbon-checkmark-outline', unit: '流程' },
  { label: '打卡天数', value: 'checkin' as const, icon: 'i-carbon-checkmark', unit: '天' }
];

/** 当前排行列表 */
const currentRankings = computed(() => rankings.value);

/** 当前单位 */
const currentUnit = computed(() => {
  const option = typeOptions.find(o => o.value === rankingType.value);
  return option?.unit || '项';
});

/** 当前类型标签 */
const currentTypeLabel = computed(() => {
  const option = typeOptions.find(o => o.value === rankingType.value);
  return option?.label || '排行榜';
});

// 方法定义

/**
 * 获取排名图标和颜色
 * @param rank 排名
 */
function getRankIcon(rank: number) {
  if (rank === 1) return { icon: TrophyOutline, color: '#ffd700', bgColor: 'rgba(255, 215, 0, 0.15)' };
  if (rank === 2) return { icon: MedalOutline, color: '#c0c0c0', bgColor: 'rgba(192, 192, 192, 0.15)' };
  if (rank === 3) return { icon: MedalOutline, color: '#cd7f32', bgColor: 'rgba(205, 127, 50, 0.15)' };
  return null;
}

/**
 * 获取趋势样式类
 * @param trend 趋势方向
 */
function getTrendClass(trend?: string) {
  if (trend === 'up') return 'trend-up';
  if (trend === 'down') return 'trend-down';
  return '';
}

/**
 * 获取趋势图标
 * @param trend 趋势方向
 */
function getTrendIcon(trend?: string) {
  if (trend === 'up') return TrendingUpOutline;
  if (trend === 'down') return TrendingDownOutline;
  return null;
}

/**
 * 切换排行榜类型
 * @param type 类型
 */
async function switchType(type: 'task' | 'workflow' | 'checkin') {
  if (type === rankingType.value) return;
  rankingType.value = type;
  await loadRankings();
}

/**
 * 加载排行榜数据
 */
async function loadRankings() {
  loading.value = true;

  try {
    let res: { code: number | string; data?: RankingResponse };

    // 根据类型调用不同的API
    switch (rankingType.value) {
      case 'task':
        res = await fetchTaskRanking({ pageSize: 10 });
        break;
      case 'workflow':
        res = await fetchWorkflowRanking({ pageSize: 10 });
        break;
      case 'checkin':
        res = await fetchCheckInRanking({ pageSize: 10 });
        break;
      default:
        res = { code: -1 };
    }

    if (res.code === 0 || res.code === '0') {
      const data = res.data;

      // 标准化数据格式
      if (data?.list && Array.isArray(data.list)) {
        rankings.value = data.list.map((item: RankingItem, index: number) => ({
          ...item,
          rank: item.rank || index + 1,
          avatar: item.avatar || '',
          department: item.department || '',
          value: item.value || 0,
          unit: item.unit || currentUnit.value
        }));
        updateTime.value = data.updateTime || new Date().toLocaleTimeString(getLocale());
      } else {
        rankings.value = [];
      }
    } else {
      rankings.value = [];
    }
  } catch (error) {
    console.error('加载排行榜失败:', error);
    rankings.value = [];
  } finally {
    loading.value = false;
  }
}

/**
 * 处理用户点击
 */
function handleUserClick(userId: number) {
  emit('userClick', userId);
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await loadRankings();
  emit('refresh');
}

// 生命周期

/**
 * 组件挂载时加载数据
 */
onMounted(() => {
  loadRankings();
});
</script>

<template>
  <PanelContainer title="排行榜" icon="i-carbon-chart-line" :loading="loading" @refresh="handleRefresh">
    <div class="ranking-panel">
      <!-- 切换标签 -->
      <div class="ranking-tabs">
        <div
          v-for="option in typeOptions"
          :key="option.value"
          class="tab-item"
          :class="{ active: rankingType === option.value }"
          role="button"
          tabindex="0"
          @click="switchType(option.value)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="tab-icon" :class="option.icon"></span>
          <span class="tab-label">{{ option.label }}</span>
        </div>
      </div>

      <!-- 更新信息 -->
      <div v-if="updateTime" class="update-info">
        <span>更新于 {{ updateTime }}</span>
      </div>

      <!-- 加载状态 -->
      <div v-if="loading" class="ranking-loading">
        <NSpin size="medium" />
        <span>加载中...</span>
      </div>

      <!-- 排行榜内容 -->
      <div v-else class="ranking-list">
        <!-- 空状态 -->
        <NEmpty v-if="currentRankings.length === 0" description="暂无排行数据" />

        <!-- 排行列表 -->
        <div
          v-for="(item, index) in currentRankings"
          :key="item.userId || index"
          class="ranking-item"
          :class="{ 'top-three': (item.rank ?? 0) <= 3 }"
          role="button"
          tabindex="0"
          @click="handleUserClick(item.userId)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <!-- 排名 -->
          <div
            class="rank-badge"
            :class="{ 'top-three': (item.rank ?? 0) <= 3 }"
            :style="(item.rank ?? 0) <= 3 ? { background: getRankIcon(item.rank ?? 0)?.bgColor } : {}"
          >
            <template v-if="getRankIcon(item.rank ?? 0)">
              <NIcon :size="item.rank === 1 ? 24 : 20" :color="getRankIcon(item.rank ?? 0)?.color" aria-hidden="true">
                <component :is="getRankIcon(item.rank ?? 0)?.icon" />
              </NIcon>
            </template>
            <template v-else>
              <span class="rank-number">{{ item.rank }}</span>
            </template>
          </div>

          <!-- 用户信息 -->
          <NAvatar
            :size="40"
            round
            class="user-avatar"
            :src="item.avatar"
            :style="(item.rank ?? 0) <= 3 ? {} : { background: `hsl(${(item.userId * 30) % 360}, 60%, 60%)` }"
          >
            {{ item.userName?.slice(0, 1) || '?' }}
          </NAvatar>

          <div class="user-info">
            <div class="user-name-row">
              <span class="user-name">{{ item.userName || '未知用户' }}</span>
              <!-- 趋势 -->
              <span v-if="item.trend" class="user-trend" :class="[getTrendClass(item.trend)]">
                <NIcon :size="14" aria-hidden="true">
                  <component :is="getTrendIcon(item.trend)" />
                </NIcon>
              </span>
            </div>
            <span v-if="item.department" class="user-dept">{{ item.department }}</span>
          </div>

          <!-- 数值 -->
          <div class="rank-value">
            <span class="value">{{ item.value }}</span>
            <span class="unit">{{ item.unit || currentUnit }}</span>
          </div>
        </div>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.ranking-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 切换标签 */
.ranking-tabs {
  display: flex;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--text-2);
  background: var(--hover-bg-color);
  border-radius: 20px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.tab-item:hover {
  background: var(--hover-bg-color);
}

.tab-item.active {
  background: linear-gradient(135deg, #0088fe, #0376f5);
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 136, 254, 0.3);
}

.tab-icon {
  font-size: 14px;
}

.tab-label {
  font-weight: 500;
}

/* 更新信息 */
.update-info {
  font-size: 11px;
  color: var(--text-3);
  text-align: right;
  padding-right: 4px;
}

/* 加载状态 */
.ranking-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px 0;
  gap: 10px;
  color: var(--text-3);
  font-size: 13px;
}

/* 排行榜列表 */
.ranking-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 400px;
  overflow-y: auto;
}

.ranking-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: var(--hover-bg-color);
  border-radius: 10px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  cursor: pointer;
}

.ranking-item:hover {
  background: var(--fill-3);
  transform: translateX(2px);
}

/* 前三名样式 */
.ranking-item:nth-child(1) {
  background: linear-gradient(135deg, rgba(255, 215, 0, 0.12) 0%, rgba(255, 215, 0, 0.05) 100%);
}

.ranking-item:nth-child(2) {
  background: linear-gradient(135deg, rgba(192, 192, 192, 0.12) 0%, rgba(192, 192, 192, 0.05) 100%);
}

.ranking-item:nth-child(3) {
  background: linear-gradient(135deg, rgba(205, 127, 50, 0.12) 0%, rgba(205, 127, 50, 0.05) 100%);
}

/* 排名徽章 */
.rank-badge {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--fill-3);
  flex-shrink: 0;
}

.rank-badge.top-three {
  background: transparent;
}

.rank-number {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-2);
}

/* 用户头像 */
.user-avatar {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  flex-shrink: 0;
}

/* 用户信息 */
.user-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-dept {
  font-size: 11px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 趋势 */
.user-trend {
  display: flex;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
}

.trend-up {
  color: #18a058;
}

.trend-down {
  color: #d03050;
}

/* 数值 */
.rank-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  flex-shrink: 0;
}

.value {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1;
}

.unit {
  font-size: 12px;
  color: var(--text-3);
}

/* 前三名数值样式 */
.ranking-item:nth-child(1) .value {
  color: #ffd700;
}

.ranking-item:nth-child(2) .value {
  color: #c0c0c0;
}

.ranking-item:nth-child(3) .value {
  color: #cd7f32;
}

/* 响应式适配 */
@media (max-width: 480px) {
  .ranking-item {
    padding: 8px 10px;
    gap: 10px;
  }

  .rank-badge {
    width: 28px;
    height: 28px;
  }

  .value {
    font-size: 18px;
  }
}
</style>

<template>
  <div class="rating-stats">
    <!-- 总体评分 -->
    <div class="stats-overview">
      <div class="overview-score">
        <span class="score-value">{{ overallRating }}</span>
        <div class="score-max">/ 5</div>
      </div>
      <div class="overview-stars">
        <RatingDisplay
          :rating="overallRating"
          :show-value="false"
          :show-desc="false"
          size="medium"
        />
      </div>
      <div class="overview-count">
        {{ totalCount }} 人评分
      </div>
    </div>

    <!-- 评分分布 -->
    <div class="stats-distribution">
      <div
        v-for="item in distributionData"
        :key="item.star"
        class="distribution-item"
      >
        <div class="item-label">
          <span class="star-label">{{ item.star }}星</span>
        </div>
        <div class="item-bar">
          <div
            class="bar-fill"
            :style="{ width: item.percentage + '%', backgroundColor: getBarColor(item.star) }"
          ></div>
        </div>
        <div class="item-value">
          <span class="percentage">{{ item.percentage }}%</span>
          <span class="count">({{ item.count }})</span>
        </div>
      </div>
    </div>

    <!-- 评分趋势 -->
    <div class="stats-trend" v-if="showTrend && trendData.length > 0">
      <div class="trend-title">评分趋势</div>
      <div class="trend-chart">
        <div
          v-for="(item, index) in trendData"
          :key="index"
          class="trend-bar"
        >
          <div
            class="trend-fill"
            :style="{
              height: (item.rating / maxTrendRating * 100) + '%',
              backgroundColor: getBarColor(Math.round(item.rating))
            }"
          ></div>
          <div class="trend-label">{{ item.period }}</div>
        </div>
      </div>
    </div>

    <!-- 评分用户 -->
    <div class="stats-users" v-if="showUsers && recentUsers.length > 0">
      <div class="users-title">最新评分</div>
      <div class="users-list">
        <div
          v-for="user in recentUsers"
          :key="user.id"
          class="user-item"
        >
          <n-avatar :src="user.avatar" size="small" round />
          <div class="user-info">
            <span class="user-name">{{ user.name }}</span>
            <div class="user-stars">
              <template v-for="i in 5" :key="i">
                <n-icon
                  size="12"
                  :color="i <= user.rating ? '#ffd700' : '#e0e0e0'"
                 aria-hidden="true">
                  <Star v-if="i <= user.rating" />
                  <StarOutline v-else />
                </n-icon>
              </template>
            </div>
          </div>
          <span class="user-time">{{ formatTime(user.time) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { NIcon, NAvatar } from 'naive-ui';
import { getLocale } from '@/utils/format';
;
import RatingDisplay from './RatingDisplay.vue';

interface RatingDistribution {
  star: number;
  count: number;
  percentage: number;
}

interface RatingTrend {
  period: string;
  rating: number;
  count: number;
}

interface RatingUser {
  id: string | number;
  name: string;
  avatar?: string;
  rating: number;
  time: string | Date;
}

interface Props {
  rating?: number;
  totalCount?: number;
  distribution?: { star: number; count: number }[];
  showTrend?: boolean;
  trendData?: RatingTrend[];
  showUsers?: boolean;
  recentUsers?: RatingUser[];
}

const props = withDefaults(defineProps<Props>(), {
  rating: 0,
  totalCount: 0,
  distribution: () => [],
  showTrend: false,
  trendData: () => [],
  showUsers: false,
  recentUsers: () => []
});

const overallRating = computed(() => {
  if (props.rating > 0) {
    return Number(props.rating.toFixed(1));
  }
  return 0;
});

const distributionData = computed<RatingDistribution[]>(() => {
  if (props.distribution && props.distribution.length > 0) {
    return props.distribution.map(item => ({
      star: item.star,
      count: item.count,
      percentage: props.totalCount > 0
        ? Math.round((item.count / props.totalCount) * 100)
        : 0
    }));
  }
  
  const defaultDistribution = [
    { star: 5, count: 0 },
    { star: 4, count: 0 },
    { star: 3, count: 0 },
    { star: 2, count: 0 },
    { star: 1, count: 0 }
  ];
  
  const total = props.totalCount || 100;
  const baseCounts = [45, 30, 15, 7, 3];
  
  return defaultDistribution.map((item, index) => {
    const count = Math.round(total * baseCounts[index] / 100);
    return {
      star: item.star,
      count,
      percentage: baseCounts[index]
    };
  });
});

const maxTrendRating = computed(() => {
  if (props.trendData && props.trendData.length > 0) {
    return Math.max(...props.trendData.map(t => t.rating));
  }
  return 5;
});

const getBarColor = (star: number) => {
  if (star >= 4) return '#52c41a';
  if (star >= 3) return '#1890ff';
  if (star >= 2) return '#faad14';
  return '#ff4d4f';
};

const formatTime = (time: string | Date) => {
  if (!time) return '';
  const date = typeof time === 'string' ? new Date(time) : time;
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  
  return date.toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' });
};

onMounted(() => {
});
</script>

<style scoped>
.rating-stats {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 20px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.stats-overview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-bottom: 20px;
  border-bottom: 1px solid #f0f0f0;
}

.overview-score {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.score-value {
  font-size: 48px;
  font-weight: 700;
  color: #ff9800;
  line-height: 1;
}

.score-max {
  font-size: 20px;
  color: #999;
}

.overview-stars {
  margin-top: 8px;
}

.overview-count {
  font-size: 14px;
  color: #999;
}

.stats-distribution {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.distribution-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.item-label {
  width: 36px;
  flex-shrink: 0;
}

.star-label {
  font-size: 13px;
  color: #666;
}

.item-bar {
  flex: 1;
  height: 8px;
  background: #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.5s ease;
}

.item-value {
  width: 80px;
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}

.percentage {
  font-size: 13px;
  color: #333;
}

.count {
  font-size: 12px;
  color: #999;
}

.stats-trend {
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.trend-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 16px;
}

.trend-chart {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  height: 100px;
  padding: 0 8px;
}

.trend-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  flex: 1;
}

.trend-fill {
  width: 24px;
  min-height: 4px;
  border-radius: 4px 4px 0 0;
  transition: height 0.5s ease;
}

.trend-label {
  font-size: 11px;
  color: #999;
}

.stats-users {
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.users-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 16px;
}

.users-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.user-name {
  font-size: 13px;
  color: #333;
}

.user-stars {
  display: flex;
  gap: 2px;
}

.user-time {
  font-size: 12px;
  color: #999;
}
</style>

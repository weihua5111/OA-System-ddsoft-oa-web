<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { $t } from '@/locales';

defineOptions({
  name: 'RankingPanel'
});

interface RankingItem {
  id: number;
  name: string;
  department: string;
  avatar: string;
  score: number;
  change: number;
}

const loading = ref(false);
const rankingList = ref<RankingItem[]>([]);

const mockRanking: RankingItem[] = [
  { id: 1, name: '李娜', department: '财务部', avatar: '', score: 98, change: 2 },
  { id: 2, name: '王莉', department: '技术部', avatar: '', score: 95, change: -1 },
  { id: 3, name: '郑敏', department: '市场部', avatar: '', score: 92, change: 3 },
  { id: 4, name: '张华', department: '销售部', avatar: '', score: 89, change: 0 },
  { id: 5, name: '马超', department: '人力资源部', avatar: '', score: 87, change: 1 },
  { id: 6, name: '赵刚', department: '产品部', avatar: '', score: 85, change: -2 },
  { id: 7, name: '陈琳', department: '运营部', avatar: '', score: 82, change: 0 }
];

onMounted(() => {
  loadRanking();
});

function loadRanking() {
  loading.value = true;
  setTimeout(() => {
    rankingList.value = mockRanking;
    loading.value = false;
  }, 300);
}

function getRankClass(index: number) {
  if (index === 0) return 'rank-gold';
  if (index === 1) return 'rank-silver';
  if (index === 2) return 'rank-bronze';
  return '';
}

function getRankIcon(index: number) {
  if (index === 0) return '🥇';
  if (index === 1) return '🥈';
  if (index === 2) return '🥉';
  return `${index + 1}`;
}

const formatAbs = (value: number) => {
  return Math.abs(value);
};
</script>

<template>
  <NCard :bordered="false" class="card-wrapper">
    <template #header>
      <div class="card-header">
        <span class="header-title">{{ $t('page.home.rankingList') }}</span>
      </div>
    </template>

    <NSpace vertical :size="12" :loading="loading">
      <div
        v-for="(item, index) in rankingList"
        :key="item.id"
        class="ranking-item"
        :class="getRankClass(index)"
      >
        <div class="rank-badge" :class="getRankClass(index)">
          {{ getRankIcon(index) }}
        </div>
        <NAvatar :size="40" round class="avatar">
          {{ item.name.charAt(0) }}
        </NAvatar>
        <div class="user-info">
          <div class="user-name">{{ item.name }}</div>
          <div class="user-dept">{{ item.department }}</div>
        </div>
        <div class="score-section">
          <div class="score-value">{{ item.score }}</div>
          <div class="score-label">评分</div>
        </div>
        <div class="change-indicator" :class="{ positive: item.change > 0, negative: item.change < 0 }">
          <SvgIcon
            :icon="item.change > 0 ? 'ant-design:arrow-up-outlined' : item.change < 0 ? 'ant-design:arrow-down-outlined' : 'ant-design:minus-outlined'"
            class="change-icon"
          />
          <span>{{ formatAbs(item.change) }}</span>
        </div>
      </div>
    </NSpace>
  </NCard>
</template>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.ranking-item {
  display: flex;
  align-items: center;
  padding: 12px;
  background: #fafafa;
  border-radius: 12px;
  transition: all 0.3s;
  gap: 12px;
}

.ranking-item:hover {
  background: #f0f9f4;
  transform: translateX(4px);
}

.ranking-item.rank-gold {
  background: linear-gradient(135deg, #fff9e6 0%, #ffffff 100%);
  border: 1px solid #ffd700;
}

.ranking-item.rank-silver {
  background: linear-gradient(135deg, #f5f5f5 0%, #ffffff 100%);
  border: 1px solid #c0c0c0;
}

.ranking-item.rank-bronze {
  background: linear-gradient(135deg, #fff5e6 0%, #ffffff 100%);
  border: 1px solid #cd7f32;
}

.rank-badge {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  background: #eee;
  color: #666;
  flex-shrink: 0;
}

.rank-badge.rank-gold {
  background: linear-gradient(135deg, #ffd700 0%, #ffb700 100%);
  color: #fff;
}

.rank-badge.rank-silver {
  background: linear-gradient(135deg, #c0c0c0 0%, #a8a8a8 100%);
  color: #fff;
}

.rank-badge.rank-bronze {
  background: linear-gradient(135deg, #cd7f32 0%, #b8722e 100%);
  color: #fff;
}

.avatar {
  flex-shrink: 0;
  background: linear-gradient(135deg, #1890ff 0%, #70b8ff 100%);
  color: #fff;
  font-weight: 600;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.user-dept {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
}

.score-section {
  text-align: center;
  margin-right: 12px;
}

.score-value {
  font-size: 20px;
  font-weight: 700;
  color: #1890ff;
}

.score-label {
  font-size: 10px;
  color: #999;
}

.change-indicator {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: #999;
  min-width: 40px;
  justify-content: center;
}

.change-indicator.positive {
  color: #52c41a;
}

.change-indicator.negative {
  color: #ff4d4f;
}

.change-icon {
  font-size: 12px;
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { NSpin, NTab, NTabs } from 'naive-ui';

const activePeriod = ref('week');

const weekStats = {
  readTime: '12.5h',
  bookCount: '5',
  chapterCount: '23',
  collectCount: '8'
};

const monthStats = {
  readTime: '56.2h',
  bookCount: '18',
  chapterCount: '89',
  collectCount: '32'
};

const currentStats = computed(() => {
  return activePeriod.value === 'week' ? weekStats : monthStats;
});

const achievements = ref([
  { id: 1, name: '初出茅庐', desc: '完成第一本书', icon: '🌱', unlocked: true },
  { id: 2, name: '阅读达人', desc: '阅读10本书', icon: '📚', unlocked: true },
  { id: 3, name: '书虫', desc: '阅读50本书', icon: '🐛', unlocked: false },
  { id: 4, name: '博学多才', desc: '阅读100本书', icon: '🎓', unlocked: false },
  { id: 5, name: '阅读王者', desc: '阅读500本书', icon: '👑', unlocked: false }
]);
</script>

<template>
  <div class="read-stat">
    <div class="stat-header">
      <div class="section-title">
        <span class="icon">📊</span>
        <span>阅读统计</span>
      </div>
      <NTabs v-model:value="activePeriod" type="line" size="small">
        <NTab name="week">本周</NTab>
        <NTab name="month">本月</NTab>
      </NTabs>
    </div>

    <div class="stat-content">
      <!-- 左侧统计卡片 -->
      <div class="stat-cards">
        <div class="stat-card">
          <div class="stat-icon">
            <span>⏱️</span>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ currentStats.readTime }}</span>
            <span class="stat-label">阅读时长</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">
            <span>📖</span>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ currentStats.bookCount }}</span>
            <span class="stat-label">阅读本书</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">
            <span>📑</span>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ currentStats.chapterCount }}</span>
            <span class="stat-label">阅读章节</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">
            <span>⭐</span>
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ currentStats.collectCount }}</span>
            <span class="stat-label">收藏图书</span>
          </div>
        </div>
      </div>

      <!-- 右侧图表区域 -->
      <div class="stat-charts">
        <!-- 环形图 -->
        <div class="chart-card">
          <h4 class="chart-title">阅读时长分布</h4>
          <div class="donut-wrapper">
            <NSpin size="large" description="图表加载中" />
            <!-- 
              实际图表实现说明:
              使用 n-progress 的 type="circle" 或 vue-echarts 实现环形图
              数据结构: [
                { name: '技术类', value: 45 },
                { name: '文学类', value: 25 },
                { name: '历史类', value: 15 },
                { name: '其他', value: 15 }
              ]
            -->
          </div>
        </div>

        <!-- 趋势图 -->
        <div class="chart-card">
          <h4 class="chart-title">阅读趋势</h4>
          <div class="trend-wrapper">
            <NSpin size="large" description="图表加载中" />
            <!-- 
              实际图表实现说明:
              使用 n-chart 或 vue-echarts 实现折线图
              X轴: 日期 (近7天或近30天)
              Y轴: 阅读时长或阅读章节数
              数据点: 每日阅读数据
            -->
          </div>
        </div>
      </div>
    </div>

    <!-- 阅读成就 -->
    <div class="achievements">
      <h4 class="achievement-title">阅读成就</h4>
      <div class="achievement-list">
        <div
          v-for="achievement in achievements"
          :key="achievement.id"
          class="achievement-item"
          :class="[{ unlocked: achievement.unlocked }]"
        >
          <div class="achievement-icon">{{ achievement.icon }}</div>
          <div class="achievement-info">
            <span class="achievement-name">{{ achievement.name }}</span>
            <span class="achievement-desc">{{ achievement.desc }}</span>
          </div>
          <div v-if="achievement.unlocked" class="achievement-badge">✓</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.read-stat {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 24px;
  margin-top: 24px;
}

.stat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.icon {
  font-size: 22px;
}

.stat-content {
  display: flex;
  gap: 24px;
  margin-bottom: 24px;
}

.stat-cards {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.stat-card:hover {
  background: #f0f0f0;
  transform: translateY(-2px);
}

.stat-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea, #764ba2);
  border-radius: 12px;
  font-size: 24px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: #333;
}

.stat-label {
  font-size: 12px;
  color: #999;
}

.stat-charts {
  width: 400px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chart-card {
  flex: 1;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
}

.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 0 0 16px;
}

.donut-wrapper,
.trend-wrapper {
  height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.achievements {
  padding-top: 20px;
  border-top: 1px solid #f0f0f0;
}

.achievement-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
  margin: 0 0 16px;
}

.achievement-list {
  display: flex;
  gap: 12px;
  overflow-x: auto;
  padding: 4px 0;
}

.achievement-list::-webkit-scrollbar {
  height: 4px;
}

.achievement-list::-webkit-scrollbar-thumb {
  background: #d9d9d9;
  border-radius: 2px;
}

.achievement-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  min-width: 200px;
  opacity: 0.5;
  filter: grayscale(1);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.achievement-item.unlocked {
  opacity: 1;
  filter: grayscale(0);
  background: linear-gradient(135deg, #f5f7ff, #e8eaff);
}

.achievement-icon {
  font-size: 28px;
}

.achievement-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.achievement-name {
  font-size: 13px;
  font-weight: 600;
  color: #333;
}

.achievement-desc {
  font-size: 11px;
  color: #999;
}

.achievement-badge {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #52c41a, #73d13d);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  border-radius: 50%;
}

/* 响应式 */
@media (max-width: 1024px) {
  .stat-content {
    flex-direction: column;
  }

  .stat-charts {
    width: 100%;
    flex-direction: row;
  }

  .chart-card {
    flex: 1;
  }
}

@media (max-width: 768px) {
  .stat-cards {
    grid-template-columns: 1fr;
  }

  .stat-charts {
    flex-direction: column;
  }

  .achievement-list {
    flex-wrap: wrap;
  }

  .achievement-item {
    min-width: calc(50% - 6px);
  }
}
</style>

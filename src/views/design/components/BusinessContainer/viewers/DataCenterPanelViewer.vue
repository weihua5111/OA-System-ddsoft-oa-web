<script setup lang="ts">
import { ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const currentDate = ref([new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), new Date()]);
const chartType = ref('line');
const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

const stats = ref([
  { id: 1, type: 'users', label: '总用户数', value: '12,845', trend: 12.5, color: '#1890ff', bgColor: '#e6f7ff' },
  { id: 2, type: 'money', label: '总收入', value: '¥258.6万', trend: 8.2, color: '#52c41a', bgColor: '#f6ffed' },
  { id: 3, type: 'order', label: '总订单', value: '3,567', trend: -3.1, color: '#fa8c16', bgColor: '#fff7e6' },
  { id: 4, type: 'file', label: '文件数量', value: '1,234', trend: 5.7, color: '#722ed1', bgColor: '#f9f0ff' }
]);

const dataList = ref([
  { id: 1, name: '产品A', value: '8,234', percent: 85, color: '#1890ff' },
  { id: 2, name: '产品B', value: '4,567', percent: 62, color: '#52c41a' },
  { id: 3, name: '产品C', value: '2,890', percent: 45, color: '#fa8c16' },
  { id: 4, name: '产品D', value: '1,234', percent: 28, color: '#722ed1' },
  { id: 5, name: '其他', value: '890', percent: 15, color: '#d9d9d9' }
]);

const formatAbs = (value: number) => {
  return Math.abs(value);
};
</script>

<template>
  <div class="data-center-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '数据中心' }}</span>
      <ElDatePicker
        v-model="currentDate"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        size="small"
      />
    </div>
    <div class="panel-content">
      <div class="stats-grid">
        <div v-for="stat in stats" :key="stat.id" class="stat-card" :style="{ background: stat.bgColor }">
          <div class="stat-icon" :style="{ color: stat.color }">
            <svg
              v-if="stat.type === 'users'"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <svg
              v-else-if="stat.type === 'money'"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
            <svg
              v-else-if="stat.type === 'order'"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <svg
              v-else-if="stat.type === 'file'"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stat.value }}</div>
            <div class="stat-label">{{ stat.label }}</div>
          </div>
          <div class="stat-trend" :class="stat.trend > 0 ? 'up' : 'down'">
            <svg
              v-if="stat.trend > 0"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
              <polyline points="17 6 23 6 23 12" />
            </svg>
            <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="23 18 13.5 8.5 8.5 13.5 1 6" />
              <polyline points="17 18 23 18 23 12" />
            </svg>
            <span>{{ formatAbs(stat.trend) }}%</span>
          </div>
        </div>
      </div>

      <div class="chart-section">
        <div class="section-header">
          <span class="section-title">数据趋势</span>
          <ElRadioGroup v-model="chartType" size="small">
            <ElRadioButton value="line">折线图</ElRadioButton>
            <ElRadioButton value="bar">柱状图</ElRadioButton>
          </ElRadioGroup>
        </div>
        <div class="chart-container">
          <div class="chart-placeholder">
            <div class="placeholder-bars">
              <div
                v-for="i in 7"
                :key="i"
                class="placeholder-bar"
                :style="{ height: 30 + Math.random() * 60 + '%' }"
              ></div>
            </div>
          </div>
          <div class="chart-labels">
            <span v-for="day in weekDays" :key="day">{{ day }}</span>
          </div>
        </div>
      </div>

      <div class="data-list">
        <div class="list-header">
          <span>排名</span>
          <span>项目</span>
          <span>数值</span>
          <span>占比</span>
        </div>
        <div v-for="(item, index) in dataList" :key="item.id" class="list-item">
          <span class="item-rank" :class="'rank-' + (index + 1)">{{ index + 1 }}</span>
          <span class="item-name">{{ item.name }}</span>
          <span class="item-value">{{ item.value }}</span>
          <div class="item-bar">
            <div class="bar-fill" :style="{ width: item.percent + '%', background: item.color }"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.data-center-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: var(--fill-2, rgb(247, 248, 250));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.panel-content {
  padding: 16px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.stat-card {
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  background: rgba(255, 255, 255, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
}

.stat-label {
  font-size: 12px;
  color: #666;
}

.stat-trend {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  padding: 4px 8px;

  &.up {
    background: rgba(82, 196, 26, 0.1);
    color: #52c41a;
  }

  &.down {
    background: rgba(245, 34, 45, 0.1);
    color: #f5222d;
  }
}

.chart-section {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 16px;
  margin-bottom: 16px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.chart-container {
  height: 160px;
}

.chart-placeholder {
  height: 140px;
  display: flex;
  align-items: flex-end;
  padding-bottom: 8px;
}

.placeholder-bars {
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  height: 100%;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.placeholder-bar {
  width: 40px;
  background: linear-gradient(to top, #1890ff, #69c0ff);
  opacity: 0.8;
}

.chart-labels {
  display: flex;
  justify-content: space-around;
  padding-top: 8px;

  span {
    font-size: 12px;
    color: #999;
  }
}

.data-list {
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}

.list-header {
  display: grid;
  grid-template-columns: 50px 1fr 80px 100px;
  padding: 12px 16px;
  background: var(--fill-2, rgb(247, 248, 250));
  font-size: 12px;
  font-weight: 600;
  color: #666;
}

.list-item {
  display: grid;
  grid-template-columns: 50px 1fr 80px 100px;
  padding: 12px 16px;
  align-items: center;
  border-bottom: 1px solid #f5f5f5;

  &:last-child {
    border-bottom: none;
  }
}

.item-rank {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: #fff;

  &.rank-1 {
    background: #ffc53d;
  }
  &.rank-2 {
    background: #d9d9d9;
  }
  &.rank-3 {
    background: #d48806;
    color: #fff;
  }
  &.rank-4,
  &.rank-5 {
    background: var(--fill-3, rgb(240, 241, 245));
    color: #666;
  }
}

.item-name {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}

.item-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: right;
}

.item-bar {
  height: 8px;
  background: var(--fill-3, rgb(240, 241, 245));
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  transition: width 0.3s;
}
</style>

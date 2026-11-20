<script setup lang="ts">
import { computed, ref } from 'vue';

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
    builtinMore: () => ({ enabled: true }),
    title: '统计图表'
  }
);
const chartType = ref('bar');

const stats = ref([
  { id: 1, label: '总收入', value: '¥258.6万', change: 12.5, color: '#1890ff' },
  { id: 2, label: '总订单', value: '3,567笔', change: 8.2, color: '#52c41a' },
  { id: 3, label: '转化率', value: '23.5%', change: -2.1, color: '#fa8c16' },
  { id: 4, label: '用户数', value: '1.28万', change: 15.8, color: '#722ed1' }
]);

const chartData = ref([
  { label: '1月', value: 120, color: 'primary' },
  { label: '2月', value: 145, color: 'primary' },
  { label: '3月', value: 132, color: 'primary' },
  { label: '4月', value: 168, color: 'success' },
  { label: '5月', value: 156, color: 'success' },
  { label: '6月', value: 189, color: 'success' },
  { label: '7月', value: 210, color: 'success' }
]);

const maxValue = computed(() => Math.max(...chartData.value.map(d => d.value)));

const pieData = ref([
  { label: '产品A', value: 45, color: '#1890ff', style: { '--percent': '45%', '--color': '#1890ff' } },
  { label: '产品B', value: 30, color: '#52c41a', style: { '--percent': '30%', '--color': '#52c41a' } },
  { label: '产品C', value: 15, color: '#fa8c16', style: { '--percent': '15%', '--color': '#fa8c16' } },
  { label: '其他', value: 10, color: '#d9d9d9', style: { '--percent': '10%', '--color': '#d9d9d9' } }
]);

const tableData = ref([
  { id: 1, name: '销售额', current: '¥125.8万', target: '¥150万', percent: 84, color: '#1890ff' },
  { id: 2, name: '新客户', current: '234人', target: '300人', percent: 78, color: '#52c41a' },
  { id: 3, name: '订单量', current: '1,567笔', target: '2,000笔', percent: 78, color: '#722ed1' },
  { id: 4, name: '好评率', current: '96.5%', target: '95%', percent: 100, color: '#fa8c16' }
]);

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};

const formatAbs = (value: number) => {
  return Math.abs(value);
};
</script>

<template>
  <div class="statistical-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || title }}</span>
      <div class="header-actions">
        <ElSelect v-model="chartType" size="small" class="chart-select">
          <ElOption value="line" label="折线图" />
          <ElOption value="bar" label="柱状图" />
          <ElOption value="pie" label="饼图" />
          <ElOption value="area" label="面积图" />
        </ElSelect>
        <ElButton size="small">导出</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="stats-row">
        <div v-for="stat in stats" :key="stat.id" class="stat-item">
          <div class="stat-label">{{ stat.label }}</div>
          <div class="stat-value" :style="{ color: stat.color }">{{ stat.value }}</div>
          <div class="stat-change" :class="stat.change > 0 ? 'up' : 'down'">
            <svg
              v-if="stat.change > 0"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <polyline points="18 15 12 9 6 15" />
            </svg>
            <svg v-else width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
            {{ formatAbs(stat.change) }}%
          </div>
        </div>
      </div>

      <div class="chart-container">
        <div class="chart-area" :class="'chart-' + chartType">
          <template v-if="chartType === 'pie'">
            <div class="pie-chart">
              <div v-for="(slice, index) in pieData" :key="index" class="pie-slice" :style="slice.style"></div>
            </div>
            <div class="pie-legend">
              <div v-for="item in pieData" :key="item.label" class="legend-item">
                <span class="legend-color" :style="{ background: item.color }"></span>
                <span class="legend-label">{{ item.label }}</span>
                <span class="legend-value">{{ item.value }}%</span>
              </div>
            </div>
          </template>
          <template v-else>
            <div class="bar-chart">
              <div class="bars">
                <div v-for="(bar, index) in chartData" :key="index" class="bar-item">
                  <div class="bar-wrapper">
                    <div
                      class="bar-fill"
                      :style="{ height: (bar.value / maxValue) * 100 + '%' }"
                      :class="bar.color"
                    ></div>
                  </div>
                  <div class="bar-label">{{ bar.label }}</div>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>

      <div class="data-table">
        <div class="table-header">
          <span>指标</span>
          <span>当前值</span>
          <span>目标值</span>
          <span>完成率</span>
        </div>
        <div v-for="row in tableData" :key="row.id" class="table-row">
          <span class="row-name">{{ row.name }}</span>
          <span class="row-value">{{ row.current }}</span>
          <span class="row-target">{{ row.target }}</span>
          <div class="row-progress">
            <ElProgress :percentage="row.percent" :stroke-width="8" :show-text="false" :color="row.color" />
            <span class="progress-text">{{ row.percent }}%</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.statistical-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1, rgb(26, 26, 26));
  }
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chart-select {
  width: 120px;
}

.panel-content {
  padding: 16px;
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}

.stat-item {
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 8px;
  padding: 16px;
  text-align: center;
}

.stat-label {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  margin-bottom: 4px;
}

.stat-change {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 4px;

  &.up {
    background: rgba(82, 196, 26, 0.1);
    color: #52c41a;
  }

  &.down {
    background: rgba(245, 34, 45, 0.1);
    color: #f5222d;
  }
}

.chart-container {
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 16px;
}

.chart-area {
  height: 200px;
}

.bar-chart {
  height: 100%;
  display: flex;
  align-items: flex-end;
}

.bars {
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  height: 180px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.bar-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.bar-wrapper {
  width: 36px;
  height: 160px;
  background: var(--fill-3, rgb(240, 241, 245));
  border-radius: 4px;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}

.bar-fill {
  width: 100%;
  border-radius: 4px 4px 0 0;
  transition: height 0.3s;

  &.primary {
    background: linear-gradient(to top, #1890ff, #69c0ff);
  }

  &.success {
    background: linear-gradient(to top, #52c41a, #95de64);
  }

  &.warning {
    background: linear-gradient(to top, #fa8c16, #ffd591);
  }
}

.bar-label {
  font-size: 12px;
  color: #666;
}

.pie-chart {
  width: 150px;
  height: 150px;
  border-radius: 50%;
  background: conic-gradient(#1890ff 0deg 162deg, #52c41a 162deg 270deg, #fa8c16 270deg 324deg, #d9d9d9 324deg 360deg);
  position: relative;
  margin: 0 auto;

  &::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 80px;
    height: 80px;
    background: var(--fill-2, rgb(247, 248, 250));
    border-radius: 50%;
  }
}

.pie-legend {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
}

.legend-color {
  width: 12px;
  height: 12px;
  border-radius: 2px;
}

.legend-label {
  color: #666;
}

.legend-value {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.data-table {
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 12px;
  overflow: hidden;
}

.table-header {
  display: grid;
  grid-template-columns: 1fr 100px 100px 150px;
  padding: 12px 16px;
  background: var(--fill-3, rgb(240, 241, 245));
  font-size: 12px;
  font-weight: 600;
  color: #666;
}

.table-row {
  display: grid;
  grid-template-columns: 1fr 100px 100px 150px;
  padding: 12px 16px;
  align-items: center;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));

  &:last-child {
    border-bottom: none;
  }
}

.row-name {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}

.row-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: right;
}

.row-target {
  font-size: 14px;
  color: #999;
  text-align: right;
}

.row-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-text {
  font-size: 12px;
  font-weight: 600;
  color: #666;
  min-width: 36px;
}
</style>

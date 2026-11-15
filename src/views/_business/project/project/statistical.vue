<script setup lang="ts">
/**
 * 项目统计页面
 * 源文件: 旧tr/src/views/project/statistical.vue
 *
 * 功能说明：
 * 1. 雷达图展示统计数据
 * 2. 数据可视化展示
 */
import { onMounted, ref } from 'vue';
import { h } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';

const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 雷达图数据 */
const radarData = ref([
  { name: '个人', value: 80 },
  { name: '团队', value: 65 },
  { name: '部门', value: 45 }
]);

/** 雷达图维度 */
const radarDimensions = ['项目管理', '任务完成', '流程效率', '协作沟通', '创新能力'];

/** 雷达图数据点 */
const radarPoints = ref([
  { dimension: '项目管理', personal: 85, team: 70, department: 55 },
  { dimension: '任务完成', personal: 90, team: 60, department: 50 },
  { dimension: '流程效率', personal: 75, team: 80, department: 65 },
  { dimension: '协作沟通', personal: 80, team: 75, department: 60 },
  { dimension: '创新能力', personal: 70, team: 55, department: 45 }
]);

/** 获取维度颜色 */
function getRadarColor(type: string): string {
  const colors: Record<string, string> = {
    personal: '#1890ff',
    team: '#52c41a',
    department: '#faad14'
  };
  return colors[type] || '#1890ff';
}

/** 获取维度标签 */
function getDimensionLabel(type: string): string {
  const labels: Record<string, string> = {
    personal: '个人',
    team: '团队',
    department: '部门'
  };
  return labels[type] || type;
}

onMounted(() => {
  // 初始化雷达图数据
});
</script>

<template>
  <div class="project-statistical-page">
    <!-- 雷达图卡片 -->
    <NCard title="统计指数" :bordered="false" style="border-radius: 8px">
      <div class="radar-chart-container">
        <div class="radar-chart">
          <!-- 雷达图主体 -->
          <div class="radar-main">
            <!-- 背景网格 -->
            <div class="radar-grid">
              <div
                v-for="level in 5"
                :key="level"
                class="grid-circle"
                :style="{ transform: `scale(${level * 0.2})` }"
              ></div>
            </div>

            <!-- 维度轴 -->
            <div
              v-for="(dim, index) in radarDimensions"
              :key="dim"
              class="radar-axis"
              :style="{ transform: `rotate(${index * 72 - 90}deg)` }"
            >
              <div class="axis-line"></div>
              <div class="axis-label">{{ dim }}</div>
            </div>

            <!-- 数据区域 - 个人 -->
            <div class="radar-data-layer personal">
              <svg viewBox="0 0 200 200" class="radar-svg">
                <polygon
                  :points="
                    radarPoints
                      .map((p, i) => {
                        const angle = ((i * 72 - 90) * Math.PI) / 180;
                        const radius = (p.personal / 100) * 80;
                        return `${100 + radius * Math.cos(angle)},${100 + radius * Math.sin(angle)}`;
                      })
                      .join(' ')
                  "
                  fill="rgba(24, 144, 255, 0.2)"
                  stroke="#1890ff"
                  stroke-width="2"
                />
              </svg>
            </div>

            <!-- 数据区域 - 团队 -->
            <div class="radar-data-layer team">
              <svg viewBox="0 0 200 200" class="radar-svg">
                <polygon
                  :points="
                    radarPoints
                      .map((p, i) => {
                        const angle = ((i * 72 - 90) * Math.PI) / 180;
                        const radius = (p.team / 100) * 80;
                        return `${100 + radius * Math.cos(angle)},${100 + radius * Math.sin(angle)}`;
                      })
                      .join(' ')
                  "
                  fill="rgba(82, 196, 26, 0.2)"
                  stroke="#52c41a"
                  stroke-width="2"
                />
              </svg>
            </div>

            <!-- 数据区域 - 部门 -->
            <div class="radar-data-layer department">
              <svg viewBox="0 0 200 200" class="radar-svg">
                <polygon
                  :points="
                    radarPoints
                      .map((p, i) => {
                        const angle = ((i * 72 - 90) * Math.PI) / 180;
                        const radius = (p.department / 100) * 80;
                        return `${100 + radius * Math.cos(angle)},${100 + radius * Math.sin(angle)}`;
                      })
                      .join(' ')
                  "
                  fill="rgba(250, 173, 20, 0.2)"
                  stroke="#faad14"
                  stroke-width="2"
                />
              </svg>
            </div>

            <!-- 中心点 -->
            <div class="radar-center"></div>
          </div>

          <!-- 图例 -->
          <div class="radar-legend">
            <div class="legend-item">
              <span class="legend-dot" style="background: #1890ff"></span>
              <span>个人</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot" style="background: #52c41a"></span>
              <span>团队</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot" style="background: #faad14"></span>
              <span>部门</span>
            </div>
          </div>
        </div>

        <!-- 数据列表 -->
        <div class="radar-data-list">
          <div v-for="point in radarPoints" :key="point.dimension" class="data-point-item">
            <div class="point-label">{{ point.dimension }}</div>
            <div class="point-bars">
              <div class="bar-row">
                <span class="bar-label">个人</span>
                <div class="bar-track">
                  <div class="bar-fill personal" :style="{ width: `${point.personal}%` }"></div>
                </div>
                <span class="bar-value">{{ point.personal }}</span>
              </div>
              <div class="bar-row">
                <span class="bar-label">团队</span>
                <div class="bar-track">
                  <div class="bar-fill team" :style="{ width: `${point.team}%` }"></div>
                </div>
                <span class="bar-value">{{ point.team }}</span>
              </div>
              <div class="bar-row">
                <span class="bar-label">部门</span>
                <div class="bar-track">
                  <div class="bar-fill department" :style="{ width: `${point.department}%` }"></div>
                </div>
                <span class="bar-value">{{ point.department }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.project-statistical-page {
  padding: 16px;
  min-height: 100%;
}

.radar-chart-container {
  display: flex;
  gap: 40px;
  align-items: flex-start;
}

.radar-chart {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
}

.radar-main {
  position: relative;
  width: 300px;
  height: 300px;
}

.radar-grid {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 160px;
  height: 160px;
}

.grid-circle {
  position: absolute;
  top: 50%;
  left: 50%;
  transform-origin: center;
  width: 100%;
  height: 100%;
  border: 1px dashed var(--line-color);
  border-radius: 50%;
  transform: translate(-50%, -50%);
}

.radar-axis {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 80px;
  transform-origin: left center;
}

.axis-line {
  width: 80px;
  height: 1px;
  background: #e4e7ed;
}

.axis-label {
  position: absolute;
  right: -60px;
  top: -8px;
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
}

.radar-data-layer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

.radar-svg {
  width: 100%;
  height: 100%;
}

.radar-center {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 8px;
  height: 8px;
  background: #333;
  border-radius: 50%;
  transform: translate(-50%, -50%);
}

.radar-legend {
  display: flex;
  gap: 24px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--text-2);
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
}

.radar-data-list {
  flex: 1;
  max-width: 400px;
}

.data-point-item {
  margin-bottom: 20px;
}

.point-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.point-bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bar-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bar-label {
  width: 40px;
  font-size: 12px;
  color: var(--text-3);
}

.bar-track {
  flex: 1;
  height: 8px;
  background: var(--surface-bg-color);
  border-radius: 4px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}

.bar-fill.personal {
  background: rgb(var(--primary-color));
}

.bar-fill.team {
  background: #52c41a;
}

.bar-fill.department {
  background: #faad14;
}

.bar-value {
  width: 30px;
  font-size: 12px;
  color: var(--text-2);
  text-align: right;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>

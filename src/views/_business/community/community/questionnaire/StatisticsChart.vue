/**
 * 问卷统计图表组件
 * FlowEngine 社区问卷模块
 * 功能：展示问卷题目统计结果的图表组件，支持柱状图、饼图、环形图
 * @author chenweihua
 */
<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  NCard,
  NButton,
  NSpace,
  NTag,
  NProgress,
  NEmpty,
  NSpin,
  NGrid,
  NGi
} from 'naive-ui';
import type {
  CommunityQuestionnaireStatisticsResp,
  CommunityQuestionnaireQuestionStat,
  CommunityQuestionnaireOptionStat
} from '@/service/api/community/types';

defineOptions({ name: 'CommunityQuestionnaireStatisticsChart' });

interface Props {
  /** 统计数据 */
  data: CommunityQuestionnaireStatisticsResp | null;
  /** 加载状态 */
  loading?: boolean;
  /** 是否显示图表模式切换 */
  showChartToggle?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  showChartToggle: true
});

/** 当前图表模式：bar-柱状图 pie-饼图 */
const chartMode = ref<'bar' | 'pie'>('bar');

/** 切换图表模式 */
function toggleChartMode() {
  chartMode.value = chartMode.value === 'bar' ? 'pie' : 'bar';
}

/** 获取选项颜色 */
function getOptionColor(index: number): string {
  const colors = [
    '#667eea', '#764ba2', '#f093fb', '#f5576c',
    '#4facfe', '#00f2fe', '#43e97b', '#38f9d7',
    '#fa709a', '#fee140', '#a8edea', '#fed6e3'
  ];
  return colors[index % colors.length];
}

/** 获取饼图颜色数组 */
function getPieColors(count: number): string[] {
  return Array.from({ length: count }, (_, i) => getOptionColor(i));
}

/** 计算饼图扇形角度 */
function getPiePath(index: number, options: CommunityQuestionnaireOptionStat[], total: number) {
  if (total === 0) return { startAngle: 0, endAngle: 0 };

  const percentage = options.reduce((sum, opt, i) => {
    if (i < index) return sum + opt.percent;
    return sum;
  }, 0);

  const startAngle = (percentage / 100) * 360;
  const endAngle = ((percentage + options[index].percent) / 100) * 360;

  return {
    startAngle: startAngle - 90, // 从顶部开始
    endAngle: endAngle - 90
  };
}

/** 生成 SVG 饼图路径 */
function generatePiePath(startAngle: number, endAngle: number, radius: number = 50) {
  const cx = 50;
  const cy = 50;

  const startRad = (startAngle * Math.PI) / 180;
  const endRad = (endAngle * Math.PI) / 180;

  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy + radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy + radius * Math.sin(endRad);

  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  if (endAngle - startAngle >= 360) {
    // 完整的圆
    return `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx - 0.001} ${cy - radius} Z`;
  }

  return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

/** 渲染单选题统计 */
function renderSingleChoiceStat(stat: CommunityQuestionnaireQuestionStat, index: number) {
  const total = stat.optionStats.reduce((sum, opt) => sum + opt.selectCount, 0);
  const options = stat.optionStats;
  const colors = getPieColors(options.length);

  return (
    <div class="stat-card" key={stat.questionId}>
      <div class="stat-header">
        <div class="question-info">
          <span class="question-number">{index + 1}</span>
          <span class="question-content">{stat.questionContent}</span>
        </div>
        <NTag size="small" type="info">单选题</NTag>
      </div>

      <div class="stat-content">
        {/* 柱状图模式 */}
        {chartMode.value === 'bar' && (
          <div class="bar-chart">
            {options.map((opt, optIndex) => (
              <div class="bar-item" key={opt.optionId}>
                <div class="bar-label">
                  <span class="option-name">{opt.optionContent}</span>
                  <span class="option-value">
                    {opt.selectCount}票 ({opt.percent}%)
                  </span>
                </div>
                <div class="bar-track">
                  <div
                    class="bar-fill"
                    style={{
                      width: `${opt.percent}%`,
                      backgroundColor: getOptionColor(optIndex)
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 饼图模式 */}
        {chartMode.value === 'pie' && (
          <div class="pie-chart-container">
            <svg viewBox="0 0 100 100" class="pie-chart">
              {options.map((opt, optIndex) => {
                const angles = getPiePath(optIndex, options, total);
                if (angles.endAngle - angles.startAngle >= 360) {
                  return (
                    <circle
                      key={opt.optionId}
                      cx="50"
                      cy="50"
                      r="40"
                      fill={getOptionColor(optIndex)}
                      class="pie-slice"
                    />
                  );
                }
                return (
                  <path
                    key={opt.optionId}
                    d={generatePiePath(angles.startAngle, angles.endAngle, 40)}
                    fill={getOptionColor(optIndex)}
                    class="pie-slice"
                  />
                );
              })}
              {/* 中心白色圆形形成环形图 */}
              <circle cx="50" cy="50" r="20" fill="white" />
            </svg>

            <div class="pie-legend">
              {options.map((opt, optIndex) => (
                <div class="legend-item" key={opt.optionId}>
                  <span
                    class="legend-color"
                    style={{ backgroundColor: getOptionColor(optIndex) }}
                  />
                  <span class="legend-name">{opt.optionContent}</span>
                  <span class="legend-value">{opt.percent}%</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div class="stat-footer">
        <span class="total-count">共 {total} 人回答</span>
      </div>
    </div>
  );
}

/** 渲染多选题统计 */
function renderMultiChoiceStat(stat: CommunityQuestionnaireQuestionStat, index: number) {
  const total = stat.optionStats.reduce((sum, opt) => sum + opt.selectCount, 0);
  const options = stat.optionStats;

  return (
    <div class="stat-card" key={stat.questionId}>
      <div class="stat-header">
        <div class="question-info">
          <span class="question-number">{index + 1}</span>
          <span class="question-content">{stat.questionContent}</span>
        </div>
        <NTag size="small" type="warning">多选题</NTag>
      </div>

      <div class="stat-content">
        <div class="bar-chart">
          {options.map((opt, optIndex) => (
            <div class="bar-item" key={opt.optionId}>
              <div class="bar-label">
                <span class="option-name">{opt.optionContent}</span>
                <span class="option-value">
                  {opt.selectCount}票 ({opt.percent}%)
                </span>
              </div>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  style={{
                    width: `${opt.percent}%`,
                    backgroundColor: getOptionColor(optIndex)
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div class="stat-footer">
        <span class="total-count">共 {total} 人回答</span>
      </div>
    </div>
  );
}

/** 渲染文本题统计 */
function renderTextStat(stat: CommunityQuestionnaireQuestionStat, index: number) {
  return (
    <div class="stat-card" key={stat.questionId}>
      <div class="stat-header">
        <div class="question-info">
          <span class="question-number">{index + 1}</span>
          <span class="question-content">{stat.questionContent}</span>
        </div>
        <NTag size="small" type="default">文本题</NTag>
      </div>

      <div class="stat-content text-content">
        <NEmpty description="文本题暂不支持统计展示" size="small" />
      </div>
    </div>
  );
}

/** 获取题目类型 */
function getQuestionTypeLabel(type: string): string {
  const typeMap: Record<string, string> = {
    radio: '单选题',
    checkbox: '多选题',
    textarea: '问答题',
    input: '填空题'
  };
  return typeMap[type] || '未知';
}
</script>

<template>
  <div class="statistics-chart">
    <!-- 加载状态 -->
    <NSpin :show="loading">
      <!-- 工具栏 -->
      <div v-if="data && showChartToggle" class="toolbar">
        <span class="toolbar-title">图表展示</span>
        <NSpace>
          <NTag :type="chartMode === 'bar' ? 'primary' : 'default'" size="small">
            柱状图
          </NTag>
          <NTag :type="chartMode === 'pie' ? 'primary' : 'default'" size="small">
            饼图
          </NTag>
        </NSpace>
      </div>

      <!-- 统计数据 -->
      <div v-if="data" class="stats-content">
        <!-- 总体概览 -->
        <NCard class="overview-card" :bordered="false">
          <div class="overview-stats">
            <div class="overview-item">
              <span class="overview-value">{{ data.totalParticipants }}</span>
              <span class="overview-label">总参与人数</span>
            </div>
            <div class="overview-item">
              <span class="overview-value">{{ data.submittedCount }}</span>
              <span class="overview-label">已提交人数</span>
            </div>
            <div class="overview-item">
              <span class="overview-value">{{ data.completionRate }}%</span>
              <span class="overview-label">完成率</span>
            </div>
          </div>
        </NCard>

        <!-- 题目统计 -->
        <div class="question-stats">
          <template v-if="data.questionStats?.length">
            {data.questionStats.map((stat, index) => {
              if (stat.questionType === 'radio') {
                return renderSingleChoiceStat(stat, index);
              } else if (stat.questionType === 'checkbox') {
                return renderMultiChoiceStat(stat, index);
              } else {
                return renderTextStat(stat, index);
              }
            })}
          </template>
          <NEmpty v-else description="暂无统计数据" />
        </div>
      </div>

      <!-- 无数据 -->
      <NEmpty v-else description="暂无统计数据" />
    </NSpin>
  </div>
</template>

<style scoped>
.statistics-chart {
  width: 100%;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  margin-bottom: 16px;
}

.toolbar-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

/* 统计内容 */
.stats-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 概览卡片 */
.overview-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
}

.overview-stats {
  display: flex;
  justify-content: space-around;
  text-align: center;
}

.overview-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.overview-value {
  font-size: 28px;
  font-weight: 700;
  color: white;
}

.overview-label {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
}

/* 题目统计卡片 */
.question-stats {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stat-card {
  background: rgb(var(--container-bg-color));
  border: 1px solid #f0f0f0;
  border-radius: 12px;
  padding: 20px;
  transition: box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.stat-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.question-info {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex: 1;
}

.question-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 50%;
  font-weight: 600;
  font-size: 14px;
  flex-shrink: 0;
}

.question-content {
  font-size: 15px;
  font-weight: 500;
  color: #333;
  line-height: 1.6;
}

/* 柱状图 */
.bar-chart {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.bar-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bar-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.option-name {
  font-size: 14px;
  color: #333;
  max-width: 60%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.option-value {
  font-size: 13px;
  color: #666;
}

.bar-track {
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

/* 饼图 */
.pie-chart-container {
  display: flex;
  align-items: center;
  gap: 24px;
}

.pie-chart {
  width: 160px;
  height: 160px;
  flex-shrink: 0;
}

.pie-slice {
  transition: transform 0.2s;
  transform-origin: center;
}

.pie-slice:hover {
  transform: scale(1.02);
}

.pie-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.legend-color {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  flex-shrink: 0;
}

.legend-name {
  flex: 1;
  font-size: 13px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.legend-value {
  font-size: 13px;
  color: #666;
  font-weight: 500;
}

/* 文本内容 */
.text-content {
  padding: 24px 0;
}

/* 底部 */
.stat-footer {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}

.total-count {
  font-size: 13px;
  color: #999;
}

/* 响应式 */
@media (max-width: 768px) {
  .pie-chart-container {
    flex-direction: column;
  }

  .pie-chart {
    width: 140px;
    height: 140px;
  }

  .overview-value {
    font-size: 22px;
  }
}
</style>

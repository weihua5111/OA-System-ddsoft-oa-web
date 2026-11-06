<script setup lang="ts">
/**
 * 信息平台 - 信息统计页
 * 设计：柱状图（部门发布）+ 饼图（类型分布）+ 折线图（趋势）+ 横向柱状图（点赞/收藏前三）
 * 对接：GET /fe/info-c/manage/stat
 */
import { computed, onMounted, ref } from 'vue';
import { NCard } from 'naive-ui';
import { fetchInfoStat } from '@/service/api/info/manage';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_news_stat），不能用 PascalCase
defineOptions({ name: 'info_news_stat' });

const updateDate = ref('');

/** 栏目发布柱状图数据（后端返回） */
const deptBarData = ref<{ name: string; value: number }[]>([]);
const deptBarMax = computed(() => Math.max(...deptBarData.value.map(d => d.value), 100) * 1.2);

/** 类型分布饼图数据（后端返回 + 前端配色） */
const pieColors = ['#5b6cff', '#5cb8b2', '#7fb069', '#9b59b6', '#f5a623', '#e74c3c'];
const pieData = ref<{ name: string; value: number; color: string }[]>([]);
const pieTotal = computed(() => pieData.value.reduce((s, i) => s + i.value, 0));

/** 发布趋势折线图（后端返回） */
const trendData = ref<{ month: string; value: number }[]>([]);
const trendMax = computed(() => Math.max(...trendData.value.map(d => d.value), 100) * 1.2);

/** 点赞前三横向柱状图（后端返回） */
const likeRank = ref<{ name: string; value: number }[]>([]);
const likeMax = computed(() => Math.max(...likeRank.value.map(d => d.value), 100) * 1.2);

/** 收藏前三横向柱状图（暂用静态，后端无收藏统计） */
const collectRank = ref([
  { name: '集团战略', value: 235 },
  { name: '集团制度', value: 205 },
  { name: '产品研发', value: 185 }
]);
const collectMax = 250;

/** 加载统计数据 */
async function loadStat() {
  try {
    const { data } = await fetchInfoStat();
    if (data) {
      // 栏目分布
      deptBarData.value = data.columnData || [];
      // 趋势
      trendData.value = (data.trendData || []).map((d: any) => ({
        month: d.date?.slice(5) || '',
        value: d.value || 0
      }));
      // 饼图（用栏目数据生成，配颜色）
      pieData.value = (data.columnData || []).slice(0, 6).map((d: any, i: number) => ({
        name: d.name || '',
        value: d.value || 0,
        color: pieColors[i % pieColors.length]
      }));
      // 点赞排行
      likeRank.value = (data.topLike || []).map((d: any) => ({
        name: d.title || '',
        value: d.likeCount || 0
      }));
      // 更新时间
      updateDate.value = new Date().toLocaleDateString('zh-CN');
    }
  } catch {
    // 接口失败时保留空数据
  }
}

onMounted(() => {
  loadStat();
});

/** 计算饼图路径 */
function getPiePath(percent: number, startAngle: number): string {
  const angle = percent * 360;
  const endAngle = startAngle + angle;
  const start = polarToCartesian(100, 100, 80, startAngle);
  const end = polarToCartesian(100, 100, 80, endAngle);
  const largeArc = angle > 180 ? 1 : 0;
  return `M 100 100 L ${start.x} ${start.y} A 80 80 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

function polarToCartesian(cx: number, cy: number, r: number, angle: number) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** 计算饼图标签位置 */
function getPieLabelPos(percent: number, startAngle: number) {
  const midAngle = startAngle + (percent * 360) / 2;
  const pos = polarToCartesian(100, 100, 95, midAngle);
  return { x: pos.x, y: pos.y };
}
</script>

<template>
  <div class="info-news-stat">
    <!-- 部门发布柱状图 -->
    <NCard :bordered="false" class="chart-card">
      <div class="chart-header">
        <span class="chart-title">新闻发布情况</span>
        <span class="chart-date">更新日期：{{ updateDate }}</span>
      </div>
      <div class="bar-chart">
        <div class="bar-y-axis">
          <span>250</span>
          <span>200</span>
          <span>150</span>
          <span>100</span>
          <span>50</span>
          <span>0</span>
        </div>
        <div class="bar-columns">
          <div v-for="item in deptBarData" :key="item.name" class="bar-col">
            <div class="bar" :style="{ height: `${(item.value / deptBarMax) * 100}%` }" />
            <span class="bar-label">{{ item.name }}</span>
          </div>
        </div>
      </div>
    </NCard>

    <div class="grid-2col">
      <!-- 类型分布饼图 -->
      <NCard :bordered="false" class="chart-card">
        <div class="chart-header">
          <span class="chart-title">新闻类型分布</span>
          <span class="chart-date">更新日期：{{ updateDate }}</span>
        </div>
        <div class="pie-chart">
          <svg viewBox="0 0 200 200" class="pie-svg">
            <template v-for="(item, idx) in pieData" :key="item.name">
              <path
                :d="
                  getPiePath(
                    item.value / pieTotal,
                    idx === 0 ? 0 : pieData.slice(0, idx).reduce((s, i) => s + i.value / pieTotal, 0) * 360
                  )
                "
                :fill="item.color"
              />
            </template>
          </svg>
          <div
            v-for="(item, idx) in pieData"
            :key="item.name"
            class="pie-label"
            :style="{
              left: `${getPieLabelPos(item.value / pieTotal, idx === 0 ? 0 : pieData.slice(0, idx).reduce((s, i) => s + i.value / pieTotal, 0) * 360).x}%`,
              top: `${getPieLabelPos(item.value / pieTotal, idx === 0 ? 0 : pieData.slice(0, idx).reduce((s, i) => s + i.value / pieTotal, 0) * 360).y}%`
            }"
          >
            {{ item.name }}
            <br />
            {{ item.value }}
          </div>
        </div>
      </NCard>

      <!-- 发布趋势折线图 -->
      <NCard :bordered="false" class="chart-card">
        <div class="chart-header">
          <span class="chart-title">新闻发布趋势</span>
          <span class="chart-date">更新日期：{{ updateDate }}</span>
        </div>
        <div class="line-chart">
          <svg viewBox="0 0 400 200" class="line-svg">
            <!-- 网格线 -->
            <line
              v-for="i in 5"
              :key="i"
              x1="40"
              :y1="20 + (i - 1) * 36"
              x2="380"
              :y2="20 + (i - 1) * 36"
              stroke="#f0f0f0"
              stroke-width="1"
            />
            <!-- 折线 -->
            <polyline
              :points="trendData.map((d, i) => `${60 + i * 70},${180 - (d.value / trendMax) * 160}`).join(' ')"
              fill="none"
              stroke="#5b9bff"
              stroke-width="2"
            />
            <!-- 数据点 -->
            <circle
              v-for="(d, i) in trendData"
              :key="i"
              :cx="60 + i * 70"
              :cy="180 - (d.value / trendMax) * 160"
              r="4"
              fill="#fff"
              stroke="#5b9bff"
              stroke-width="2"
            />
            <!-- X 轴标签 -->
            <text
              v-for="(d, i) in trendData"
              :key="i"
              :x="60 + i * 70"
              y="195"
              text-anchor="middle"
              font-size="12"
              fill="#999"
            >
              {{ d.month }}
            </text>
            <!-- Y 轴标签 -->
            <text x="30" y="24" text-anchor="end" font-size="11" fill="#999">250</text>
            <text x="30" y="60" text-anchor="end" font-size="11" fill="#999">200</text>
            <text x="30" y="96" text-anchor="end" font-size="11" fill="#999">150</text>
            <text x="30" y="132" text-anchor="end" font-size="11" fill="#999">100</text>
            <text x="30" y="168" text-anchor="end" font-size="11" fill="#999">50</text>
            <text x="30" y="186" text-anchor="end" font-size="11" fill="#999">0</text>
          </svg>
        </div>
      </NCard>
    </div>

    <div class="grid-2col">
      <!-- 点赞前三 -->
      <NCard :bordered="false" class="chart-card">
        <div class="chart-header">
          <span class="chart-title">新闻类型点赞前三</span>
          <span class="chart-date">更新日期：{{ updateDate }}</span>
        </div>
        <div class="hbar-chart">
          <div v-for="item in likeRank" :key="item.name" class="hbar-row">
            <span class="hbar-name">{{ item.name }}</span>
            <div class="hbar-track">
              <div class="hbar-bar" :style="{ width: `${(item.value / likeMax) * 100}%` }" />
            </div>
          </div>
          <div class="hbar-x-axis">
            <span v-for="v in [0, 50, 100, 150, 200, 250, 300]" :key="v">{{ v }}</span>
          </div>
        </div>
      </NCard>

      <!-- 收藏前三 -->
      <NCard :bordered="false" class="chart-card">
        <div class="chart-header">
          <span class="chart-title">新闻类型收藏前三</span>
          <span class="chart-date">更新日期：{{ updateDate }}</span>
        </div>
        <div class="hbar-chart">
          <div v-for="item in collectRank" :key="item.name" class="hbar-row">
            <span class="hbar-name">{{ item.name }}</span>
            <div class="hbar-track">
              <div class="hbar-bar" :style="{ width: `${(item.value / collectMax) * 100}%` }" />
            </div>
          </div>
          <div class="hbar-x-axis">
            <span v-for="v in [0, 50, 100, 150, 200, 250]" :key="v">{{ v }}</span>
          </div>
        </div>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.info-news-stat {
  /* 20261105-去掉自身 padding：外层 page-host 已统一注入 p-16px，
     页面再叠一层会出现双倍边距。 */
  background: #f5f7fa;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chart-card {
  border-radius: 8px;
}

.chart-header {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 16px;
}

.chart-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.chart-date {
  font-size: 12px;
  color: #999;
}

.grid-2col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

/* 柱状图 */
.bar-chart {
  display: flex;
  height: 280px;
  padding: 0 20px;
}

.bar-y-axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  font-size: 11px;
  color: #999;
  padding-right: 8px;
  text-align: right;
  width: 30px;
}

.bar-columns {
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  border-bottom: 1px solid #eee;
  border-left: 1px solid #eee;
  position: relative;
}

.bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  height: 100%;
  justify-content: flex-end;
}

.bar {
  width: 40%;
  background: #5b9bff;
  border-radius: 3px 3px 0 0;
  transition: height 0.3s;
}

.bar-label {
  font-size: 12px;
  color: #666;
  margin-top: 8px;
  white-space: nowrap;
}

/* 饼图 */
.pie-chart {
  position: relative;
  width: 240px;
  margin: 0 auto;
}

.pie-svg {
  width: 100%;
}

.pie-label {
  position: absolute;
  font-size: 11px;
  color: #333;
  transform: translate(-50%, -50%);
  text-align: center;
  line-height: 1.4;
}

/* 折线图 */
.line-chart {
  width: 100%;
}

.line-svg {
  width: 100%;
  height: 200px;
}

/* 横向柱状图 */
.hbar-chart {
  padding: 0 10px;
}

.hbar-row {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
  gap: 12px;
}

.hbar-name {
  width: 80px;
  font-size: 13px;
  color: #666;
  text-align: right;
  flex-shrink: 0;
}

.hbar-track {
  flex: 1;
  height: 20px;
  background: transparent;
}

.hbar-bar {
  height: 100%;
  background: #5b9bff;
  border-radius: 0 3px 3px 0;
}

.hbar-x-axis {
  display: flex;
  justify-content: space-between;
  margin-left: 92px;
  margin-top: 4px;
  font-size: 11px;
  color: #999;
}
</style>

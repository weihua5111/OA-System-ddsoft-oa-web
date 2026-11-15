<script setup lang="ts">
/**
 * 信息平台 - 信息统计页
 * 设计：柱状图（栏目发布）+ 饼图（类型分布）+ 折线图（趋势）+ 横向柱状图（点赞/收藏前五）
 * 对接：GET /fe/info-c/manage/stat
 */
import { computed, onMounted, ref } from 'vue';
import { NCard, NEmpty } from 'naive-ui';
import type {
  InfoStatPoint,
  InfoStatTopCollectItem,
  InfoStatTopItem,
  InfoStatTrendPoint
} from '@/service/api/info/manage';
import { fetchInfoStat } from '@/service/api/info/manage';
import { settleRequest } from '@/utils/info';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_news_stat），不能用 PascalCase
defineOptions({ name: 'info_news_stat' });

const updateDate = ref('');

/** 后端全局 Jackson 开了 write-numbers-as-strings，统计值下发的是字符串；先归一化成数字再算坐标 */
function toNum(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** 坐标轴刻度：5 格，上界向上取整到能被 5 整除，保证最高的柱子不会顶出画布 */
const AXIS_STEPS = 5;
function axisScale(max: number) {
  const step = Math.max(1, Math.ceil(Math.max(max, 1) / AXIS_STEPS));
  const top = step * AXIS_STEPS;
  return {
    top,
    // labels 自上而下读数（Y 轴用），X 轴复用时反序
    labels: Array.from({ length: AXIS_STEPS + 1 }, (_, i) => top - i * step)
  };
}

type StatPoint = { name: string; value: number };

/** 栏目发布柱状图数据（后端返回） */
const columnBarData = ref<StatPoint[]>([]);
const columnBarScale = computed(() => axisScale(Math.max(...columnBarData.value.map(d => d.value))));

/** 类型分布饼图数据（后端 classData + 前端配色） */
const pieColors = ['#5b6cff', '#5cb8b2', '#7fb069', '#9b59b6', '#f5a623', '#e74c3c'];
const pieData = ref<(StatPoint & { color: string })[]>([]);
const pieTotal = computed(() => pieData.value.reduce((s, i) => s + i.value, 0));

/** 发布趋势折线图（后端返回） */
const trendData = ref<{ month: string; value: number }[]>([]);
const trendScale = computed(() => axisScale(Math.max(...trendData.value.map(d => d.value))));

/** 点赞排行横向柱状图（后端返回） */
const likeRank = ref<StatPoint[]>([]);
const likeScale = computed(() => axisScale(Math.max(...likeRank.value.map(d => d.value))));

/** 收藏排行横向柱状图（后端返回） */
const collectRank = ref<StatPoint[]>([]);
const collectScale = computed(() => axisScale(Math.max(...collectRank.value.map(d => d.value))));

/** 加载统计数据 */
async function loadStat() {
  // 失败必须留痕：静默返回会把「接口挂了」画成「最近没数据」，五张图同时变空但没人报错
  const result = await settleRequest(() => fetchInfoStat());
  const data = result.ok ? result.data : null;
  if (!data) {
    // 提示文案由请求层的全局 toast 统一给出（业务失败带后端 msg），这里只补排障痕迹
    console.error('统计数据加载失败', result.ok ? '后端返回体为空' : result.error);
    return;
  }
  columnBarData.value = (data.columnData || []).map((d: InfoStatPoint) => ({
    name: d.name || '',
    value: toNum(d.value)
  }));
  // 饼图取「类型分布」（classData），不是把柱状图的栏目数据重画一遍：两张图讲的是两个口径
  pieData.value = (data.classData || []).slice(0, pieColors.length).map((d: InfoStatPoint, i: number) => ({
    name: d.name || '',
    value: toNum(d.value),
    color: pieColors[i]
  }));
  // 后端 date-format 是 yyyy-MM-dd HH:mm:ss，月日只要第 6~10 位
  trendData.value = (data.trendData || []).map((d: InfoStatTrendPoint) => ({
    month: (d.date || '').slice(5, 10),
    value: toNum(d.value)
  }));
  likeRank.value = (data.topLike || []).map((d: InfoStatTopItem) => ({
    name: d.title || '',
    value: toNum(d.likeCount)
  }));
  collectRank.value = (data.topCollect || []).map((d: InfoStatTopCollectItem) => ({
    name: d.title || '',
    value: toNum(d.collectCount)
  }));
  updateDate.value = new Date().toLocaleDateString('zh-CN');
}

onMounted(() => {
  loadStat();
});

/** 饼图外接圆的圆心（SVG viewBox 200×200 的几何中心），扇区与标签共用 */
const PIE_CENTER = 100;

/** 计算饼图路径 */
function getPiePath(percent: number, startAngle: number): string {
  const angle = percent * 360;
  const start = polarToCartesian(80, startAngle);
  const end = polarToCartesian(80, startAngle + angle);
  const largeArc = angle > 180 ? 1 : 0;
  return `M ${PIE_CENTER} ${PIE_CENTER} L ${start.x} ${start.y} A 80 80 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

function polarToCartesian(r: number, angle: number) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: PIE_CENTER + r * Math.cos(rad), y: PIE_CENTER + r * Math.sin(rad) };
}

/** 计算饼图标签位置 */
function getPieLabelPos(percent: number, startAngle: number) {
  return polarToCartesian(95, startAngle + (percent * 360) / 2);
}

/** 每段扇区的占比与起始角度：一次算完，供路径与标签位置复用，省掉模板里的三侧重复累加 */
const pieSegments = computed(() => {
  let acc = 0;
  return pieData.value.map(item => {
    const startAngle = acc * 360;
    const percent = pieTotal.value ? item.value / pieTotal.value : 0;
    acc += percent;
    return { ...item, percent, startAngle };
  });
});
</script>

<template>
  <div class="info-news-stat">
    <!-- 栏目发布柱状图 -->
    <NCard :bordered="false" class="chart-card">
      <div class="chart-header">
        <span class="chart-title">新闻发布情况</span>
        <span class="chart-date">更新日期：{{ updateDate }}</span>
      </div>
      <div class="bar-chart">
        <div class="bar-y-axis">
          <span v-for="v in columnBarScale.labels" :key="v">{{ v }}</span>
        </div>
        <div class="bar-columns">
          <div v-for="item in columnBarData" :key="item.name" class="bar-col">
            <div class="bar" :style="{ height: `${(item.value / columnBarScale.top) * 100}%` }" />
            <span class="bar-label">{{ item.name }}</span>
          </div>
          <NEmpty v-if="!columnBarData.length" description="暂无栏目发布数据" class="chart-empty" />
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
        <div v-if="pieTotal" class="pie-chart">
          <svg viewBox="0 0 200 200" class="pie-svg">
            <path
              v-for="seg in pieSegments"
              :key="seg.name"
              :d="getPiePath(seg.percent, seg.startAngle)"
              :fill="seg.color"
            />
          </svg>
          <div
            v-for="seg in pieSegments"
            :key="seg.name"
            class="pie-label"
            :style="{
              left: `${getPieLabelPos(seg.percent, seg.startAngle).x}%`,
              top: `${getPieLabelPos(seg.percent, seg.startAngle).y}%`
            }"
          >
            {{ seg.name }}
            <br />
            {{ seg.value }}
          </div>
        </div>
        <NEmpty v-else description="暂无类型分布数据" class="chart-empty-block" />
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
              :points="trendData.map((d, i) => `${60 + i * 70},${180 - (d.value / trendScale.top) * 160}`).join(' ')"
              fill="none"
              stroke="#5b9bff"
              stroke-width="2"
            />
            <!-- 数据点 -->
            <circle
              v-for="(d, i) in trendData"
              :key="i"
              :cx="60 + i * 70"
              :cy="180 - (d.value / trendScale.top) * 160"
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
            <!-- Y 轴标签：与折线同一套刻度，写死数值会让点的高度和读数对不上 -->
            <text
              v-for="(v, i) in trendScale.labels"
              :key="v"
              x="30"
              :y="24 + i * 36"
              text-anchor="end"
              font-size="11"
              fill="#999"
            >
              {{ v }}
            </text>
          </svg>
          <NEmpty v-if="!trendData.length" description="近 7 天没有发布记录" class="chart-empty-block" />
        </div>
      </NCard>
    </div>

    <div class="grid-2col">
      <!-- 点赞排行 -->
      <NCard :bordered="false" class="chart-card">
        <div class="chart-header">
          <span class="chart-title">新闻点赞前五</span>
          <span class="chart-date">更新日期：{{ updateDate }}</span>
        </div>
        <div class="hbar-chart">
          <div v-for="item in likeRank" :key="item.name" class="hbar-row">
            <span class="hbar-name">{{ item.name }}</span>
            <div class="hbar-track">
              <div class="hbar-bar" :style="{ width: `${(item.value / likeScale.top) * 100}%` }" />
            </div>
          </div>
          <div v-if="likeRank.length" class="hbar-x-axis">
            <span v-for="v in likeScale.labels.slice().reverse()" :key="v">{{ v }}</span>
          </div>
          <NEmpty v-else description="暂无点赞数据" class="chart-empty" />
        </div>
      </NCard>

      <!-- 收藏排行 -->
      <NCard :bordered="false" class="chart-card">
        <div class="chart-header">
          <span class="chart-title">新闻收藏前五</span>
          <span class="chart-date">更新日期：{{ updateDate }}</span>
        </div>
        <div class="hbar-chart">
          <div v-for="item in collectRank" :key="item.name" class="hbar-row">
            <span class="hbar-name">{{ item.name }}</span>
            <div class="hbar-track">
              <div class="hbar-bar" :style="{ width: `${(item.value / collectScale.top) * 100}%` }" />
            </div>
          </div>
          <div v-if="collectRank.length" class="hbar-x-axis">
            <span v-for="v in collectScale.labels.slice().reverse()" :key="v">{{ v }}</span>
          </div>
          <NEmpty v-else description="暂无收藏数据" class="chart-empty" />
        </div>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.info-news-stat {
  /* 20261105-去掉自身 padding：外层 page-host 已统一注入 p-16px，
     页面再叠一层会出现双倍边距。
     20261106-同样去掉自设的 #f5f7fa 灰底：底色归主题，页面自己铺一层会和深色主题脱节。 */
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
  color: var(--text-1);
}

.chart-date {
  font-size: 12px;
  color: var(--text-3);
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
  color: var(--text-3);
  padding-right: 8px;
  text-align: right;
  width: 30px;
}

.bar-columns {
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  border-bottom: 1px solid var(--line-color);
  border-left: 1px solid var(--line-color);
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
  color: var(--text-2);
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
  color: var(--text-1);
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
  color: var(--text-2);
  text-align: right;
  flex-shrink: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  color: var(--text-3);
}
</style>

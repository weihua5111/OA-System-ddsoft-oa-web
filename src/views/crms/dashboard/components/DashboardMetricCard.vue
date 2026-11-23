<script setup lang="ts">
/**
 * 工作台指标卡
 *
 * 20261123-chenweihua：按用户提供的参考图改版 ——
 * 白卡细描边，灰色标签在上、大号深色数值居中、副标题（本月新增 / 环比）在下，
 * 右下角一块平滑面积迷你趋势图（sparkline）。
 *
 * 20261123-chenweihua：迷你图用内联 SVG 而不是 ECharts ——
 * 一行 6 张卡若各 init 一个 echarts 实例，初始化 / resize / 销毁的开销
 * 对一条几十像素的曲线完全是浪费；SVG path 由序列直接算出，零依赖零监听。
 * 序列来自 /crm/stat/biz-comprehensive 的真实月度值，缺月按 0 补齐（调用方补）。
 */
import { computed } from 'vue';

interface Props {
  /** 指标名 */
  label: string;
  /** 指标值（已格式化好的文本） */
  value: string;
  /** 副标题（如「+3 本月新增」「环比 +12.5%」），无真实数据时不传 */
  sub?: string;
  /** 副标题色调：up 涨绿 / down 跌红 / flat 灰 */
  tone?: 'up' | 'down' | 'flat';
  /** 迷你趋势图序列（近 6 个月月度值），未取到数时不传则不画图 */
  series?: number[];
  /** 曲线颜色 */
  color?: string;
}

const props = withDefaults(defineProps<Props>(), {
  sub: '',
  tone: 'flat',
  series: undefined,
  color: '#2080f0'
});

/** 渐变 id 全页唯一：同一页 6 张卡各自一个 linearGradient，不能共用 id */
let sparkSeq = 0;
const gradientId = `dash-spark-${(sparkSeq += 1)}`;

/** viewBox 尺寸：宽 100 高 36，preserveAspectRatio=none 拉伸到卡片右下区域 */
const VIEW_W = 100;
const VIEW_H = 36;
/** 曲线上下留白，避免贴边被裁 */
const PAD_TOP = 4;
const PAD_BOTTOM = 2;

/**
 * 序列 → 平滑曲线路径 + 闭合面积路径。
 * 平滑方式：每段三次贝塞尔，两个控制点取水平中点、垂直各随端点，
 * 得到参考图那种 S 形平滑过渡；全 0 序列画底边直线（真实数据，不造假峰值）。
 */
const spark = computed(() => {
  const values = props.series;
  if (!values || values.length === 0) return null;
  // 单点序列复制成两点，画一条水平线
  const vals = values.length === 1 ? [values[0], values[0]] : values;
  const max = Math.max(...vals);
  const usable = VIEW_H - PAD_TOP - PAD_BOTTOM;
  const points = vals.map((v, i) => ({
    x: (i * VIEW_W) / (vals.length - 1),
    y: max > 0 ? VIEW_H - PAD_BOTTOM - (v / max) * usable : VIEW_H - PAD_BOTTOM
  }));

  let line = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) / 2;
    line += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  const area = `${line} L ${VIEW_W} ${VIEW_H} L 0 ${VIEW_H} Z`;
  return { line, area };
});
</script>

<template>
  <div class="dashboard-metric">
    <div class="metric-label">{{ label }}</div>
    <div class="metric-value">{{ value }}</div>
    <div class="metric-sub" :class="`metric-sub--${tone}`">{{ sub }}</div>
    <!-- 迷你趋势图：装饰性图表，数值已在上方文本给出，对读屏隐藏 -->
    <svg
      v-if="spark"
      class="metric-spark"
      :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="color" stop-opacity="0.25" />
          <stop offset="100%" :stop-color="color" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path :d="spark.area" :fill="`url(#${gradientId})`" />
      <path
        :d="spark.line"
        fill="none"
        :stroke="color"
        stroke-width="1.5"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  </div>
</template>

<style scoped>
/* 卡面：CRM 表面色 + 发丝描边 + 8px 圆角 + 轻阴影（暗色自动适配）；
   relative 供右下迷你图绝对定位 */
.dashboard-metric {
  position: relative;
  padding: 14px 16px;
  border: 1px solid var(--crm-hairline);
  border-radius: 8px;
  background: var(--crm-surface);
  box-shadow: 0 1px 2px rgb(0 0 0 / 4%);
}

/* 灰色标签在上 */
.metric-label {
  color: var(--crm-text-secondary);
  font-size: 12px;
}

/* 大号深色数值；等宽数字对齐，超长省略号截断不撑破卡面 */
.metric-value {
  overflow: hidden;
  margin-top: 4px;
  color: var(--crm-text);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}

/* 副标题：涨绿跌红，无方向时灰 */
.metric-sub {
  margin-top: 6px;
  font-size: 12px;
  line-height: 16px;
}

.metric-sub--up {
  color: #18a058;
}

.metric-sub--down {
  color: #d03050;
}

.metric-sub--flat {
  color: var(--crm-text-tertiary);
}

/* 右下迷你图：不拦截鼠标，宽度随卡伸缩 */
.metric-spark {
  position: absolute;
  right: 12px;
  bottom: 10px;
  width: 45%;
  height: 42px;
  pointer-events: none;
}
</style>

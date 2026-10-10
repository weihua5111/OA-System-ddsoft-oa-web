/**
 * OKR · SVG 几何纯函数
 *
 * 20261010-chenweihua:雷达图/进度环的所有路径计算必须走这里，
 * 组件里出现裸 Math.cos/Math.sin 就意味着几何逻辑无法单测，故禁止。
 */

/** 二维点 */
export interface Point {
  x: number;
  y: number;
}

/**
 * 极坐标 → 直角坐标
 * @param cx 中心 x
 * @param cy 中心 y
 * @param radius 半径
 * @param angleDeg 角度（度，0° 指向 +x 轴，正上方为 -90°）
 */
export function polarToCartesian(params: { cx: number; cy: number; radius: number; angleDeg: number }): Point {
  // 20261010-chenweihua:四个数打包成对象，规避 ESLint max-params ≤ 3
  const { cx, cy, radius, angleDeg } = params;
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad)
  };
}

/** 顶点起始角度：正上方（-90°），顺时针均分 */
export const RADAR_START_ANGLE = -90;

/**
 * 生成正 n 边形顶点（等角分布）
 * @param count 顶点数，<3 时返回空数组（避免除零）
 */
export function buildRegularPolygonPoints(params: { cx: number; cy: number; radius: number; count: number }): Point[] {
  const { cx, cy, radius, count } = params;
  if (count < 3) return [];
  const step = 360 / count;
  return Array.from({ length: count }, (_item, index) =>
    polarToCartesian({ cx, cy, radius, angleDeg: RADAR_START_ANGLE + index * step })
  );
}

/** 网格环比例（rings=4 → [0.25, 0.5, 0.75, 1]） */
export function buildRingRatios(rings: number): number[] {
  if (rings <= 0) return [];
  return Array.from({ length: rings }, (_item, index) => (index + 1) / rings);
}

/** 点集 → SVG polygon 的 points 属性串（逗号分隔，无命令字母） */
export function buildPolygonPath(points: Point[]): string {
  return points.map(p => `${round(p.x)},${round(p.y)}`).join(' ');
}

/**
 * 点集 → SVG path 的 d 属性串（闭合多边形路径）
 *
 * 20261010-chenweihua:必须与 buildPolygonPath 分开。
 * polygon 的 points 是「x,y x,y …」无命令字母，而 path 的 d 必须以 M/m 起首，
 * 浏览器解析时会跳过开头的裸数字直到遇到非法 token 才抛
 * "Expected moveto path command"。两者格式互不兼容，绝不能互相顶替。
 */
export function buildClosedPath(points: Point[]): string {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  const lines = rest.map(p => `L${round(p.x)},${round(p.y)}`);
  // 单点集退化为零长度 move，避免产出只有 M 而无闭合命令的半截路径
  return `M${round(first.x)},${round(first.y)}${lines.length ? ` ${lines.join(' ')}` : ''} Z`;
}

/**
 * 数值 → 正 n 边形路径（雷达网格环）
 * ratio 为半径比例（0-1）
 */
export function buildGridPath(params: {
  cx: number;
  cy: number;
  radius: number;
  count: number;
  ratio: number;
}): string {
  const { cx, cy, radius, count, ratio } = params;
  // 输出 d 格式（path 元素用），不是 points 格式
  return buildClosedPath(buildRegularPolygonPoints({ cx, cy, radius: radius * ratio, count }));
}

/**
 * 轴线端点（中心 → 顶点外侧）
 * labelOffset 为标签相对顶点再外移的距离（px）
 */
export function buildAxisPoints(params: {
  cx: number;
  cy: number;
  radius: number;
  count: number;
  labelOffset?: number;
}): { axis: Point[]; label: Point[] } {
  const { cx, cy, radius, count, labelOffset = 0 } = params;
  const outer = buildRegularPolygonPoints({ cx, cy, radius, count });
  return {
    axis: outer,
    label: outer.map(p =>
      polarToCartesian({
        cx: p.x,
        cy: p.y,
        radius: labelOffset,
        angleDeg: Math.atan2(p.y - cy, p.x - cx) * (180 / Math.PI)
      })
    )
  };
}

/** 进度环：圆周长 */
export function calcCircumference(radius: number): number {
  return 2 * Math.PI * radius;
}

/**
 * 进度环 dashoffset（从 12 点方向顺时针填充）
 * value 会被 clamp 到 [0,100]，>100 按 100 渲染
 */
export function calcDashOffset(params: { circumference: number; value: number }): number {
  const { circumference, value } = params;
  const clamped = Math.min(Math.max(value, 0), 100) / 100;
  return circumference * (1 - clamped);
}

/** 保留 2 位小数，减小 SVG 属性体积并让单测断言可精确匹配 */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * sparkline 折线点集（宽度 w / 高度 h 的左上角坐标系）
 * 全等值时居中画水平线，避免除零
 */
export function buildSparklinePoints(data: number[], width: number, height: number): Point[] {
  if (data.length === 0) return [];
  if (data.length === 1) return [{ x: 0, y: height / 2 }];
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min;
  const stepX = width / (data.length - 1);
  return data.map((value, index) => ({
    x: round(index * stepX),
    y: round(span === 0 ? height / 2 : height - ((value - min) / span) * height)
  }));
}

/**
 * 迷你柱图：每根柱的矩形（x / y / width / height）
 * 20261010-chenweihua:同样打包成对象，与本文件其余几何函数保持一致
 */
export function buildMiniBars(params: {
  data: number[];
  width: number;
  height: number;
  /** 柱间距，默认 2px */
  gap?: number;
}): { x: number; y: number; width: number; height: number }[] {
  const { data, width, height, gap = 2 } = params;
  if (data.length === 0) return [];
  const max = Math.max(...data);
  const barWidth = (width - gap * (data.length - 1)) / data.length;
  return data.map((value, index) => {
    // 全为 0 时画 1px 细条（表达"本周无风险"而非整段空白）
    const barHeight = max === 0 ? 1 : (value / max) * height;
    return {
      x: round(index * (barWidth + gap)),
      y: round(height - barHeight),
      width: round(barWidth),
      height: round(barHeight)
    };
  });
}

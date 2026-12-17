/**
 * 20261215-chenweihua：FcDesigner Pro 高阶组件自研实现 —— 图表类。
 *
 * - FcChart：ECharts 封装（折线/体积/柱状/条形/饼/漏斗/仪表盘/雷达/散点 + 自定义 option）。
 *   走仓库统一的按需入口 @/utils/echarts（已注册上述全部图表与 CanvasRenderer），
 *   并且是**动态 import**：只有表单里真的用到图表时才下载 echarts chunk。
 * - FcMermaid：Mermaid 封装（流程图/时序图/类图/状态图/象限图/思维导图/时间线图/数据包图/看板图）。
 *   同样是动态 import；渲染用 mermaid.render 拿 SVG 字符串，不走 startOnLoad 全局扫描。
 */
import { defineComponent, h, onBeforeUnmount, onMounted, ref, watch } from 'vue';

/* ------------------------------------------------------------------ ECharts */

/** 图表类型 → 中文名（设计器属性面板与默认标题共用） */
export const CHART_TYPES = [
  { label: '折线图', value: 'line' },
  { label: '体积图', value: 'area' },
  { label: '柱状图', value: 'bar' },
  { label: '条形图', value: 'barH' },
  { label: '饼图', value: 'pie' },
  { label: '漏斗图', value: 'funnel' },
  { label: '仪表盘', value: 'gauge' },
  { label: '雷达图', value: 'radar' },
  { label: '散点图', value: 'scatter' },
  { label: '自定义图表', value: 'custom' }
];

const names = data => (data || []).map(item => item.name ?? item.label ?? '');
const values = data => (data || []).map(item => Number(item.value ?? item.y ?? 0));

/** 各图种的 option 构造器（拆成映射，避免单函数复杂度过高） */
const itemData = data => (data || []).map(i => ({ name: i.name, value: Number(i.value) }));

const BUILDERS = {
  pie: (base, data) => ({
    ...base,
    tooltip: { trigger: 'item' },
    series: [{ type: 'pie', radius: ['40%', '68%'], data: itemData(data) }]
  }),
  funnel: (base, data) => ({
    ...base,
    tooltip: { trigger: 'item' },
    series: [{ type: 'funnel', left: '10%', width: '80%', data: itemData(data) }]
  }),
  gauge: (base, data) => ({
    ...base,
    series: [
      {
        type: 'gauge',
        progress: { show: true },
        data: [{ value: Number(data[0]?.value ?? 0), name: data[0]?.name ?? '' }]
      }
    ]
  }),
  radar: (base, data, title) => {
    const max = Math.max(1, ...values(data));
    return {
      ...base,
      radar: { indicator: names(data).map(name => ({ name, max })) },
      series: [{ type: 'radar', data: [{ value: values(data), name: title || '数据' }] }]
    };
  },
  scatter: (base, data) => ({
    ...base,
    tooltip: { trigger: 'item' },
    xAxis: { type: 'value' },
    yAxis: { type: 'value' },
    series: [
      { type: 'scatter', data: (data || []).map(i => [Number(i.x ?? i.name ?? 0), Number(i.y ?? i.value ?? 0)]) }
    ]
  }),
  barH: (base, data) => ({
    ...base,
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: names(data) },
    series: [{ type: 'bar', data: values(data) }]
  }),
  area: (base, data) => ({
    ...base,
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: names(data) },
    yAxis: { type: 'value' },
    series: [{ type: 'line', areaStyle: {}, data: values(data) }]
  }),
  bar: (base, data) => ({
    ...base,
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: names(data) },
    yAxis: { type: 'value' },
    series: [{ type: 'bar', data: values(data) }]
  }),
  line: (base, data) => ({
    ...base,
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: names(data) },
    yAxis: { type: 'value' },
    series: [{ type: 'line', data: values(data) }]
  })
};

/** 按类型生成默认 option；custom 直接用传入的 option */
function buildOption(props) {
  const { type, title, showLegend = true } = props;
  // data 可能被配成 null（面板清空/JSON 里写成 null），统一当空数组，避免 gauge 取 data[0] 抛错
  const data = Array.isArray(props.data) ? props.data : [];
  if (type === 'custom') return props.option || {};
  const base = {
    title: title ? { text: title, left: 'center', textStyle: { fontSize: 14 } } : undefined,
    tooltip: {},
    legend: showLegend ? { bottom: 0 } : undefined
  };
  return (BUILDERS[type] || BUILDERS.line)(base, data, title);
}

export const FcChart = defineComponent({
  name: 'FcChart',
  props: {
    type: { type: String, default: 'line' },
    data: { type: Array, default: () => [] },
    title: { type: String, default: '' },
    height: { type: Number, default: 300 },
    showLegend: { type: Boolean, default: true },
    // 自定义图表：直接给完整 ECharts option（JSON，可编辑）
    option: { type: Object, default: null }
  },
  setup(props) {
    const el = ref(null);
    const failed = ref('');
    let chart = null;
    let observer = null;
    // 绘制序号：动态 import 是异步的，期间属性可能又变了或组件已卸载，旧的绘制结果要丢弃
    let seq = 0;

    const draw = async () => {
      seq += 1;
      const ticket = seq;
      const node = el.value;
      if (!node) return;
      // 容器还没有尺寸（藏在未展开的弹窗/标签页里）时不要初始化：
      // ECharts 会报警告并画不出来，等 ResizeObserver 观察到有尺寸再画
      if (!node.clientWidth && !node.clientHeight) return;
      try {
        if (!chart) {
          const echarts = await import('@/utils/echarts');
          // 等待期间已被更新的绘制接管，或容器已卸载 → 放弃这次初始化
          if (ticket !== seq || !el.value) return;
          chart = echarts.init(el.value);
        }
        chart.setOption(buildOption(props), true);
        failed.value = '';
      } catch (e) {
        if (ticket !== seq) return;
        failed.value = e instanceof Error ? e.message : '图表渲染失败';
      }
    };

    onMounted(() => {
      draw();
      // 容器尺寸变化（标签页切换、窗口缩放、栅格重排）时重绘，避免图表被拉伸；
      // 还没初始化过（之前尺寸为 0）时补一次绘制
      if (typeof ResizeObserver !== 'undefined' && el.value) {
        observer = new ResizeObserver(() => {
          if (chart) chart.resize();
          else draw();
        });
        observer.observe(el.value);
      }
    });
    watch(() => [props.type, props.data, props.title, props.height, props.showLegend, props.option], draw, {
      deep: true
    });
    onBeforeUnmount(() => {
      // 让还在路上的异步绘制失效，避免在已卸载的容器上 init
      seq += 1;
      observer?.disconnect();
      chart?.dispose();
      chart = null;
    });

    return () =>
      h('div', { class: 'fc-chart', style: 'width:100%' }, [
        h('div', { ref: el, style: `width:100%;height:${props.height}px` }),
        failed.value ? h('div', { style: 'color:#f56c6c;font-size:12px' }, failed.value) : null
      ]);
  }
});

/* ------------------------------------------------------------------ Mermaid */

/** 图种 → 默认示例代码（设计器拖入即有内容可看） */
export const MERMAID_TEMPLATES = {
  flowchart: 'flowchart TD\n  A[开始] --> B{条件}\n  B -->|是| C[通过]\n  B -->|否| D[驳回]',
  sequence: 'sequenceDiagram\n  用户->>系统: 提交表单\n  系统-->>用户: 返回结果',
  class: 'classDiagram\n  class 表单\n  表单 : +字段\n  表单 : +校验()',
  state: 'stateDiagram-v2\n  [*] --> 草稿\n  草稿 --> 已提交\n  已提交 --> [*]',
  quadrant:
    'quadrantChart\n  title 优先级\n  x-axis 低 --> 高\n  y-axis 低 --> 高\n  需求A: [0.7, 0.8]\n  需求B: [0.3, 0.4]',
  mindmap: 'mindmap\n  root((表单))\n    字段\n    校验\n    联动',
  timeline: 'timeline\n  title 进度\n  2026-01 : 需求\n  2026-02 : 开发',
  packet: 'packet-beta\n  0-15: "头部"\n  16-31: "数据"',
  kanban: 'kanban\n  待办\n    任务A\n  进行中\n    任务B'
};

/** 图种 → 中文名 */
export const MERMAID_TYPES = [
  { label: '流程图', value: 'flowchart' },
  { label: '时序图', value: 'sequence' },
  { label: '类图', value: 'class' },
  { label: '状态图', value: 'state' },
  { label: '象限图', value: 'quadrant' },
  { label: '思维导图', value: 'mindmap' },
  { label: '时间线图', value: 'timeline' },
  { label: '数据包图', value: 'packet' },
  { label: '看板图', value: 'kanban' }
];

let mermaidReady = null;
async function getMermaid() {
  if (!mermaidReady) {
    mermaidReady = import('mermaid').then(({ default: mermaid }) => {
      mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default' });
      return mermaid;
    });
  }
  return mermaidReady;
}

let renderSeq = 0;

export const FcMermaid = defineComponent({
  name: 'FcMermaid',
  props: {
    // 图种：切换时把「还没被改过的模板代码」换成新图种的模板；渲染完全以 code 为准
    type: { type: String, default: 'flowchart' },
    code: { type: String, default: '' },
    height: { type: Number, default: 360 },
    formCreateInject: { type: Object, default: () => ({}) }
  },
  setup(props) {
    const svg = ref('');
    const error = ref('');
    const source = ref('');
    // 渲染是异步的：只有最后一次请求的结果可以落地，避免旧图覆盖新图
    let seq = 0;

    watch(
      () => props.code,
      v => {
        source.value = v || '';
      },
      { immediate: true }
    );

    // 图种切换：代码还是内置模板（或为空）时换成新模板；用户手改过就不覆盖
    watch(
      () => props.type,
      type => {
        const tpl = MERMAID_TEMPLATES[type];
        if (!tpl) return;
        const current = (source.value || '').trim();
        const untouched = !current || Object.values(MERMAID_TEMPLATES).some(item => item.trim() === current);
        if (!untouched) return;
        source.value = tpl;
        // 写回规则，导出/重开设计器后仍是新图种
        const rule = props.formCreateInject?.rule;
        if (rule && rule.props) rule.props.code = tpl;
      }
    );

    const render = async () => {
      seq += 1;
      const ticket = seq;
      const code = (source.value || '').trim();
      if (!code) {
        svg.value = '';
        error.value = '';
        return;
      }
      try {
        const mermaid = await getMermaid();
        if (ticket !== seq) return;
        const id = `fc-mermaid-${(renderSeq += 1)}`;
        const { svg: out } = await mermaid.render(id, code);
        if (ticket !== seq) return;
        svg.value = out;
        error.value = '';
      } catch (e) {
        if (ticket !== seq) return;
        svg.value = '';
        error.value = e instanceof Error ? e.message.split('\n')[0] : '语法错误';
      }
    };

    onMounted(render);
    watch(() => source.value, render);

    return () =>
      h('div', { class: 'fc-mermaid', style: 'width:100%' }, [
        svg.value
          ? h('div', {
              class: 'fc-mermaid-svg',
              innerHTML: svg.value,
              style: `max-height:${props.height}px;overflow:auto`
            })
          : null,
        error.value ? h('div', { style: 'color:#f56c6c;font-size:12px' }, `图表语法有误：${error.value}`) : null
      ]);
  }
});

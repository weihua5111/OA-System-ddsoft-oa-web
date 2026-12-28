/**
 * STUDIO-AI-04-WP1：DSL 叶子组件注册表与可生成 ComponentType 白名单。
 *
 * 口径：
 *   - 每个叶子 DSL 类型映射到既有 `ComponentType`，默认尺寸/样式/props 均取 Catalog 已登记字段，
 *     避免 v2 Catalog 校验收到的 CATALOG_PROP_UNKNOWN / TYPE_MISMATCH；
 *   - `DSL_ALLOWED_COMPONENTS` 为 Catalog 中 generatable=true 的 121 种类型（43 GENERATABLE + 78 BUSINESS），
 *     白板类 / DESIGN_ONLY（vector / group）禁止输出；schema 未注册的 type 在编译器直接拒绝；
 *   - 本文件不改 Catalog、不新增 ComponentType；遇到缺口在交付报告里列出。
 *
 * 20261227-chenweihua
 */

import type { ComponentStyle, Paint } from '../../../types/paint';
import type { ComponentType } from '../../../types/schema';
import type { DslLeafType } from './types';

/** 图表统一组件允许的 12 类 chartType（与 core/chart 白名单一致） */
export const CHART_TYPES = [
  'line',
  'bar',
  'pie',
  'area',
  'scatter',
  'radar',
  'gauge',
  'funnel',
  'heatmap',
  'treemap',
  'sankey',
  'graph'
] as const;

export type ChartType = (typeof CHART_TYPES)[number];

/**
 * Catalog 可生成类型白名单（generatable=true 的 121 种，2026-12-27 Catalog 快照）。
 * 白板类（shape* / sticky / pen / connector / comment / frameBoard / textBoard）与
 * DESIGN_ONLY（vector / group）不在其中，DSL 编译与 widget 校验一律拒绝。
 */
export const DSL_ALLOWED_COMPONENTS: readonly ComponentType[] = [
  'avatar',
  'badge',
  'biz-addressBook',
  'biz-addressBook2',
  'biz-addressBook3',
  'biz-affairsHall',
  'biz-affairsPlatformNav',
  'biz-affairsTopic',
  'biz-app',
  'biz-appsHub',
  'biz-articleList',
  'biz-backlogPanel',
  'biz-backlogPanel2',
  'biz-banShiTong',
  'biz-businessContainer',
  'biz-businessPanel',
  'biz-calendar',
  'biz-calendar1',
  'biz-calendar2',
  'biz-carousel',
  'biz-carouselBanner',
  'biz-carouselPanel',
  'biz-checkIn',
  'biz-checkIn2',
  'biz-checkIn3',
  'biz-checkIn4',
  'biz-checkInPanel1',
  'biz-comment',
  'biz-commonMaterials',
  'biz-conferencePanel',
  'biz-conferencePanel2',
  'biz-dataCenter',
  'biz-dataSelector',
  'biz-dutyManagement',
  'biz-dynamicData',
  'biz-fliePanel',
  'biz-flowReport',
  'biz-folder',
  'biz-keyTask',
  'biz-layoutContainer',
  'biz-loginPage',
  'biz-mealPanel',
  'biz-menu',
  'biz-messagePanel1',
  'biz-messagePanel2',
  'biz-mindmap',
  'biz-newFlow',
  'biz-newsPanel',
  'biz-newsPanel2',
  'biz-noticeColumn',
  'biz-noticePanel',
  'biz-noticePanel2',
  'biz-page',
  'biz-personalPanel',
  'biz-personalPanel2',
  'biz-processStart',
  'biz-projectPanel',
  'biz-projectPanel2',
  'biz-quickApp',
  'biz-quickApp2',
  'biz-quickApp3',
  'biz-quickEntry',
  'biz-rankingList',
  'biz-recentApp',
  'biz-search',
  'biz-slideshow',
  'biz-solidBanner',
  'biz-statistical',
  'biz-systemApps',
  'biz-tableComponent',
  'biz-taskPanel',
  'biz-taskPanel1',
  'biz-taskPanel2',
  'biz-taskPanel3',
  'biz-todoData',
  'biz-userInfoOne',
  'biz-userInfoThree',
  'biz-userInfoTwo',
  'biz-weather',
  'biz-workGroup',
  'button',
  'card',
  'cascader',
  'chart',
  'checkbox',
  'collapse',
  'date',
  'divider',
  'drawer',
  'ellipse',
  'frame',
  'icon',
  'image',
  'input',
  'line',
  'modal',
  'nav',
  'notification',
  'polygon',
  'popover',
  'progress',
  'radio',
  'rate',
  'rect',
  'richText',
  'scroll',
  'select',
  'slider',
  'star',
  'steps',
  'switch',
  'table',
  'tabs',
  'tag',
  'text',
  'textarea',
  'timeline',
  'transfer',
  'tree',
  'treeSelect',
  'upload'
];

/** 可生成 ComponentType 集合（O(1) 校验） */
export const DSL_ALLOWED_COMPONENT_SET: ReadonlySet<string> = new Set(DSL_ALLOWED_COMPONENTS);

/** 单个叶子 DSL 类型的编译规格 */
export interface LeafSpec {
  /** 目标既有 ComponentType */
  component: ComponentType;
  /** 中文语义名（layer name 缺省） */
  label: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultRadius?: number;
  defaultStyle?: Partial<ComponentStyle>;
  defaultProps?: Record<string, unknown>;
  /** 支持 `text` 快捷写法 → props.text */
  textProp?: boolean;
  /** 支持 `src` 快捷写法 → props.src */
  srcProp?: boolean;
}

function solid(color: string): Paint {
  return { type: 'solid', color, opacity: 1 };
}

const FIELD_STYLE: Partial<ComponentStyle> = {
  fill: solid('#ffffff'),
  stroke: { color: '#d1d5db', width: 1 },
  color: '#111827',
  fontSize: 14
};

const CARD_STYLE: Partial<ComponentStyle> = {
  fill: solid('#ffffff'),
  stroke: { color: '#e5e7eb', width: 1 }
};

/** 叶子 DSL 类型 → 编译规格（不含 widget；widget 走 DSL_ALLOWED_COMPONENT_SET 校验） */
export const LEAF_SPECS: Record<Exclude<DslLeafType, 'widget'>, LeafSpec> = {
  text: {
    component: 'text',
    label: '文本',
    defaultWidth: 200,
    defaultHeight: 24,
    defaultRadius: 0,
    defaultStyle: { color: '#1f2937', fontSize: 14 },
    defaultProps: { text: '文字内容' },
    textProp: true
  },
  button: {
    component: 'button',
    label: '按钮',
    defaultWidth: 120,
    defaultHeight: 32,
    defaultRadius: 6,
    defaultStyle: {
      fill: solid('#2563eb'),
      color: '#ffffff',
      fontSize: 14,
      textAlign: 'center',
      vAlign: 'middle'
    },
    defaultProps: { text: '按钮', tone: 'primary', size: 'md' },
    textProp: true
  },
  image: {
    component: 'image',
    label: '图片',
    defaultWidth: 200,
    defaultHeight: 140,
    defaultRadius: 8,
    defaultStyle: { fill: solid('#e5e7eb') },
    defaultProps: { src: '', alt: '图片', fit: 'cover' },
    srcProp: true
  },
  table: {
    component: 'table',
    label: '表格',
    defaultWidth: 480,
    defaultHeight: 240,
    defaultRadius: 8,
    defaultStyle: CARD_STYLE,
    defaultProps: { header: true, colWidths: [0.25, 0.25, 0.25, 0.25] }
  },
  chart: {
    component: 'chart',
    label: '图表',
    defaultWidth: 480,
    defaultHeight: 300,
    defaultRadius: 8,
    defaultStyle: CARD_STYLE,
    defaultProps: { chartType: 'line', title: '图表' }
  },
  input: {
    component: 'input',
    label: '输入框',
    defaultWidth: 220,
    defaultHeight: 38,
    defaultRadius: 6,
    defaultStyle: FIELD_STYLE,
    defaultProps: { placeholder: '请输入' }
  },
  textarea: {
    component: 'textarea',
    label: '多行输入',
    defaultWidth: 260,
    defaultHeight: 96,
    defaultRadius: 6,
    defaultStyle: FIELD_STYLE,
    defaultProps: { placeholder: '请输入' }
  },
  select: {
    component: 'select',
    label: '下拉选择',
    defaultWidth: 220,
    defaultHeight: 38,
    defaultRadius: 6,
    defaultStyle: FIELD_STYLE,
    defaultProps: { placeholder: '请选择' }
  },
  checkbox: {
    component: 'checkbox',
    label: '多选框',
    defaultWidth: 400,
    defaultHeight: 28,
    defaultRadius: 0,
    defaultStyle: { color: '#111827', fontSize: 14 },
    defaultProps: { text: '选项', options: ['选项1', '选项2'], checked: [false, false], direction: 'h', gap: 16 }
  },
  radio: {
    component: 'radio',
    label: '单选框',
    defaultWidth: 400,
    defaultHeight: 28,
    defaultRadius: 0,
    defaultStyle: { color: '#111827', fontSize: 14 },
    defaultProps: { text: '选项1', options: ['选项1', '选项2'], index: 0, direction: 'h', gap: 16 }
  },
  switch: {
    component: 'switch',
    label: '开关',
    defaultWidth: 48,
    defaultHeight: 26,
    defaultRadius: 0,
    defaultProps: { checked: false, disabled: false, size: 'md' }
  },
  date: {
    component: 'date',
    label: '日期选择',
    defaultWidth: 180,
    defaultHeight: 36,
    defaultRadius: 6,
    defaultStyle: FIELD_STYLE,
    defaultProps: { placeholder: '选择日期' }
  },
  divider: {
    component: 'divider',
    label: '分割线',
    defaultWidth: 240,
    defaultHeight: 24,
    defaultRadius: 0,
    defaultProps: { dash: 'solid', direction: 'horizontal', text: '' }
  },
  tag: {
    component: 'tag',
    label: '标签',
    defaultWidth: 80,
    defaultHeight: 28,
    defaultRadius: 4,
    defaultStyle: {
      fill: solid('#eff6ff'),
      color: '#2563eb',
      fontSize: 12,
      textAlign: 'center',
      vAlign: 'middle'
    },
    defaultProps: { text: '标签' },
    textProp: true
  },
  avatar: {
    component: 'avatar',
    label: '头像',
    defaultWidth: 48,
    defaultHeight: 48,
    defaultRadius: 24,
    defaultStyle: {
      fill: solid('#dbeafe'),
      color: '#2563eb',
      fontSize: 16,
      textAlign: 'center',
      vAlign: 'middle'
    },
    defaultProps: { text: '用', src: '' },
    srcProp: true
  },
  badge: {
    component: 'badge',
    label: '徽章',
    defaultWidth: 64,
    defaultHeight: 24,
    defaultRadius: 12,
    defaultProps: { text: 'New', count: 1, variant: 'text' },
    textProp: true
  },
  icon: {
    component: 'icon',
    label: '图标',
    defaultWidth: 48,
    defaultHeight: 48,
    defaultRadius: 0,
    defaultProps: { icon: 'smile', label: '笑脸' }
  },
  progress: {
    component: 'progress',
    label: '进度条',
    defaultWidth: 200,
    defaultHeight: 18,
    defaultRadius: 0,
    defaultProps: { value: 60, status: 'normal', showInfo: true, color: '#2563eb' }
  },
  steps: {
    component: 'steps',
    label: '步骤条',
    defaultWidth: 360,
    defaultHeight: 56,
    defaultRadius: 0,
    defaultProps: { current: 1, items: ['填写信息', '确认订单', '完成'], direction: 'horizontal' }
  },
  timeline: {
    component: 'timeline',
    label: '时间线',
    defaultWidth: 240,
    defaultHeight: 160,
    defaultRadius: 0,
    defaultProps: {
      items: [
        { time: '09:00', title: '创建项目' },
        { time: '11:30', title: '评审通过' },
        { time: '18:00', title: '上线发布' }
      ]
    }
  },
  tree: {
    component: 'tree',
    label: '树形',
    defaultWidth: 200,
    defaultHeight: 140,
    defaultRadius: 0,
    defaultProps: { treeData: [{ label: '根节点', children: '' }, { label: '叶子' }], expanded: [0] }
  },
  richText: {
    component: 'richText',
    label: '富文本',
    defaultWidth: 280,
    defaultHeight: 120,
    defaultRadius: 0,
    defaultProps: { html: '<p>这是一段富文本展示内容。</p>' }
  },
  upload: {
    component: 'upload',
    label: '上传',
    defaultWidth: 200,
    defaultHeight: 100,
    defaultRadius: 8,
    defaultStyle: { fill: solid('#f9fafb'), stroke: { color: '#d1d5db', width: 1, dash: [6, 4] } },
    defaultProps: { text: '点击或拖拽上传', tip: '支持常见图片与文档', disabled: false }
  },
  slider: {
    component: 'slider',
    label: '滑块',
    defaultWidth: 200,
    defaultHeight: 28,
    defaultRadius: 0,
    defaultProps: { min: 0, max: 100, step: 1, value: 40, showValue: true, disabled: false }
  },
  rate: {
    component: 'rate',
    label: '评分',
    defaultWidth: 140,
    defaultHeight: 28,
    defaultRadius: 0,
    defaultProps: { value: 3, count: 5, allowHalf: false, disabled: false }
  },
  cascader: {
    component: 'cascader',
    label: '级联选择',
    defaultWidth: 200,
    defaultHeight: 36,
    defaultRadius: 6,
    defaultStyle: FIELD_STYLE,
    defaultProps: {
      placeholder: '请选择',
      options: [
        { label: '浙江', children: '' },
        { label: '江苏', children: '' }
      ],
      value: ['浙江', '杭州']
    }
  },
  treeSelect: {
    component: 'treeSelect',
    label: '树选择',
    defaultWidth: 200,
    defaultHeight: 36,
    defaultRadius: 6,
    defaultStyle: FIELD_STYLE,
    defaultProps: {
      placeholder: '请选择',
      treeData: [{ label: '产品', children: '' }, { label: '运营' }],
      value: '设计'
    }
  },
  transfer: {
    component: 'transfer',
    label: '穿梭框',
    defaultWidth: 360,
    defaultHeight: 160,
    defaultRadius: 0,
    defaultProps: { source: ['选项 A', '选项 B', '选项 C', '选项 D'], target: ['已选 1'], titles: ['待选', '已选'] }
  },
  popover: {
    component: 'popover',
    label: '气泡提示',
    defaultWidth: 160,
    defaultHeight: 72,
    defaultRadius: 8,
    defaultProps: { title: '提示', content: '气泡说明文案', placement: 'top' }
  },
  notification: {
    component: 'notification',
    label: '通知',
    defaultWidth: 280,
    defaultHeight: 72,
    defaultRadius: 8,
    defaultProps: { title: '通知标题', description: '这是一条通知描述', type: 'info' }
  },
  nav: {
    component: 'nav',
    label: '导航栏',
    defaultWidth: 320,
    defaultHeight: 48,
    defaultRadius: 0,
    defaultProps: {
      active: 0,
      itemWidth: 96,
      items: [{ text: '首页' }, { text: '产品' }, { text: '关于' }],
      optionSource: 'custom'
    }
  },
  scroll: {
    component: 'scroll',
    label: '滚动容器',
    defaultWidth: 280,
    defaultHeight: 180,
    defaultRadius: 0,
    defaultProps: { overflow: 'visible' }
  },
  modal: {
    component: 'modal',
    label: '弹窗',
    defaultWidth: 400,
    defaultHeight: 260,
    defaultRadius: 12,
    defaultStyle: CARD_STYLE,
    defaultProps: { title: '弹窗标题', mask: false, showClose: true }
  },
  drawer: {
    component: 'drawer',
    label: '抽屉',
    defaultWidth: 320,
    defaultHeight: 400,
    defaultRadius: 8,
    defaultStyle: CARD_STYLE,
    defaultProps: { title: '抽屉标题', placement: 'right', showClose: true }
  },
  collapse: {
    component: 'collapse',
    label: '折叠面板',
    defaultWidth: 280,
    defaultHeight: 120,
    defaultRadius: 8,
    defaultStyle: CARD_STYLE,
    defaultProps: {
      active: [0],
      items: [
        { title: '面板一', content: '内容一' },
        { title: '面板二', content: '内容二' }
      ]
    }
  },
  rect: {
    component: 'rect',
    label: '矩形',
    defaultWidth: 160,
    defaultHeight: 100,
    defaultRadius: 0,
    defaultStyle: { fill: solid('#e5e7eb') }
  },
  ellipse: {
    component: 'ellipse',
    label: '椭圆',
    defaultWidth: 120,
    defaultHeight: 120,
    defaultRadius: 0,
    defaultStyle: { fill: solid('#e5e7eb') }
  },
  line: {
    component: 'line',
    label: '线条',
    defaultWidth: 200,
    defaultHeight: 24,
    defaultRadius: 0,
    defaultProps: { dash: 'solid', startCap: 'none', endCap: 'none' }
  }
};

/** widget 通用叶子缺省尺寸（未给 width/height 时） */
export const WIDGET_DEFAULT_WIDTH = 240;
export const WIDGET_DEFAULT_HEIGHT = 120;

/** 语义标签（容器缺省 name 用） */
export const CONTAINER_LABELS: Record<string, string> = {
  page: '页面',
  stack: '堆叠',
  row: '行',
  grid: '网格',
  split: '分栏',
  card: '卡片',
  tabs: '页签'
};

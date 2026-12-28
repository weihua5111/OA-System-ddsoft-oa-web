/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 常用组件的素材元信息与默认 props（Catalog ai.examples / propsSchema 由此推导）。
 *
 * 约束：
 *   1. 全部默认值必须是纯可序列化数据（函数/Symbol/undefined 会被 Catalog 导出拒绝）；
 *   2. basicUiDefaultProps 每次返回全新对象/数组，避免多个素材节点共享引用；
 *   3. 图标类名必须以字面量出现（UnoCSS 静态扫描，拼接会被摇掉）。
 */
import type { ComponentStyle } from '../../types/paint';
import type { B2UiType, BasicUiGroup, BasicUiType } from './types';

export interface BasicUiMaterialMeta {
  type: BasicUiType;
  /** 素材名字段（key = category.name；与 type 一致，便于反查） */
  name: string;
  label: string;
  icon: string;
  category: BasicUiGroup;
  width: number;
  height: number;
  style?: ComponentStyle;
}

export const BASIC_UI_MATERIAL_META: readonly BasicUiMaterialMeta[] = [
  {
    type: 'pagination',
    name: 'pagination',
    label: '分页',
    icon: 'i-lucide-ellipsis',
    category: 'display',
    width: 360,
    height: 40
  },
  {
    type: 'breadcrumb',
    name: 'breadcrumb',
    label: '面包屑',
    icon: 'i-lucide-route',
    category: 'display',
    width: 320,
    height: 32
  },
  {
    type: 'descriptions',
    name: 'descriptions',
    label: '描述列表',
    icon: 'i-lucide-file-text',
    category: 'display',
    width: 480,
    height: 200
  },
  {
    type: 'empty',
    name: 'empty',
    label: '空状态',
    icon: 'i-lucide-inbox',
    category: 'display',
    width: 280,
    height: 160
  },
  {
    type: 'result',
    name: 'result',
    label: '结果页',
    icon: 'i-lucide-circle-check',
    category: 'display',
    width: 400,
    height: 240
  },
  {
    type: 'skeleton',
    name: 'skeleton',
    label: '骨架屏',
    icon: 'i-lucide-loader',
    category: 'display',
    width: 320,
    height: 120
  },
  {
    type: 'alert',
    name: 'alert',
    label: '警告提示',
    icon: 'i-lucide-triangle-alert',
    category: 'display',
    width: 360,
    height: 72
  },
  {
    type: 'statistic',
    name: 'statistic',
    label: '统计数值',
    icon: 'i-lucide-trending-up',
    category: 'display',
    width: 200,
    height: 88
  },
  { type: 'list', name: 'list', label: '列表', icon: 'i-lucide-list', category: 'display', width: 320, height: 180 },
  {
    type: 'pageHeader',
    name: 'pageHeader',
    label: '页头',
    icon: 'i-lucide-layout-template',
    category: 'display',
    width: 420,
    height: 88
  },
  {
    type: 'popconfirm',
    name: 'popconfirm',
    label: '气泡确认框',
    icon: 'i-lucide-message-square',
    category: 'display',
    width: 300,
    height: 120
  },
  {
    type: 'spin',
    name: 'spin',
    label: '加载中',
    icon: 'i-lucide-refresh-cw',
    category: 'display',
    width: 180,
    height: 120
  },
  {
    type: 'tooltip',
    name: 'tooltip',
    label: '文字提示',
    icon: 'i-lucide-info',
    category: 'display',
    width: 260,
    height: 96
  },
  {
    type: 'inputNumber',
    name: 'inputNumber',
    label: '数字输入框',
    icon: 'i-lucide-hash',
    category: 'form',
    width: 200,
    height: 38
  },
  {
    type: 'colorPicker',
    name: 'colorPicker',
    label: '颜色选择器',
    icon: 'i-lucide-palette',
    category: 'form',
    width: 200,
    height: 38
  },
  { type: 'time', name: 'time', label: '时间选择', icon: 'i-lucide-clock', category: 'form', width: 200, height: 38 },
  {
    type: 'dateRange',
    name: 'dateRange',
    label: '日期范围',
    icon: 'i-lucide-calendar-range',
    category: 'form',
    width: 320,
    height: 38
  },
  {
    type: 'autoComplete',
    name: 'autoComplete',
    label: '自动完成',
    icon: 'i-lucide-search',
    category: 'form',
    width: 240,
    height: 38
  },
  {
    type: 'dynamicInput',
    name: 'dynamicInput',
    label: '动态输入',
    icon: 'i-lucide-list-plus',
    category: 'form',
    width: 300,
    height: 140
  },
  {
    type: 'dynamicTags',
    name: 'dynamicTags',
    label: '动态标签',
    icon: 'i-lucide-tags',
    category: 'form',
    width: 320,
    height: 72
  },
  {
    type: 'dropdown',
    name: 'dropdown',
    label: '下拉菜单',
    icon: 'i-lucide-menu',
    category: 'layout',
    width: 220,
    height: 160
  },
  {
    type: 'segmented',
    name: 'segmented',
    label: '分段控制器',
    icon: 'i-lucide-gallery-horizontal',
    category: 'layout',
    width: 280,
    height: 38
  },
  {
    type: 'grid',
    name: 'grid',
    label: '栅格',
    icon: 'i-lucide-layout-grid',
    category: 'layout',
    width: 360,
    height: 160
  },
  {
    type: 'space',
    name: 'space',
    label: '间距',
    icon: 'i-lucide-rows-3',
    category: 'layout',
    width: 280,
    height: 48
  },
  {
    type: 'flex',
    name: 'flex',
    label: '弹性布局',
    icon: 'i-lucide-columns-3',
    category: 'layout',
    width: 280,
    height: 48
  },
  {
    type: 'split',
    name: 'split',
    label: '分割面板',
    icon: 'i-lucide-split-square-horizontal',
    category: 'layout',
    width: 420,
    height: 220
  },
  {
    type: 'codeBlock',
    name: 'codeBlock',
    label: '代码块',
    icon: 'i-lucide-code',
    category: 'display',
    width: 420,
    height: 200
  },
  {
    type: 'markdown',
    name: 'markdown',
    label: 'Markdown',
    icon: 'i-lucide-file-code',
    category: 'display',
    width: 420,
    height: 260
  }
];

const CODE_SAMPLE = [
  'function greet(name: string): string {',
  '  return "Hello, " + name;',
  '}',
  '',
  'console.log(greet("Studio"));'
].join('\n');

const MARKDOWN_SAMPLE = [
  '# Markdown 标题',
  '',
  '支持**加粗**、列表与代码块：',
  '',
  '- 第一项',
  '- 第二项',
  '',
  '```js',
  'const answer = 42;',
  '```'
].join('\n');

/** 每种类型的默认 props（返回全新对象，Catalog propsSchema 与素材 create 共用） */
export function basicUiDefaultProps(type: BasicUiType): Record<string, unknown> {
  switch (type) {
    case 'pagination':
      return { page: 1, pageCount: 5, size: 'medium', disabled: false, showQuickJumper: false, simple: false };
    case 'breadcrumb':
      return { items: ['首页', '组件', '面包屑'], separator: '/' };
    case 'descriptions':
      return {
        title: '描述列表',
        columns: 2,
        bordered: true,
        labelPlacement: 'left',
        size: 'medium',
        items: [
          { label: '姓名', value: '张三' },
          { label: '部门', value: '研发部' },
          { label: '角色', value: '管理员' },
          { label: '状态', value: '启用' }
        ]
      };
    case 'empty':
      return { description: '暂无数据', size: 'medium', showIcon: true };
    case 'result':
      return {
        status: 'info',
        title: '操作成功',
        description: '请根据提示进行后续操作',
        size: 'medium'
      };
    case 'skeleton':
      return { text: true, round: false, circle: false, width: 0, height: 24, count: 3 };
    case 'alert':
      return {
        type: 'info',
        title: '提示',
        content: '这是一条提示信息',
        showIcon: true,
        closable: false,
        bordered: true
      };
    case 'statistic':
      return { label: '用户总数', value: '128,456', prefix: '', suffix: '' };
    case 'list':
      return {
        title: '列表',
        bordered: true,
        showDivider: true,
        size: 'medium',
        items: [
          { title: '待办事项一', description: '处理人：张三' },
          { title: '待办事项二', description: '处理人：李四' },
          { title: '待办事项三', description: '处理人：王五' }
        ]
      };
    case 'pageHeader':
      return {
        title: '页面标题',
        subtitle: '这里是页面副标题或说明文字',
        showBack: false,
        extra: ''
      };
    case 'popconfirm':
      return {
        triggerText: '删除',
        title: '确认删除吗？',
        content: '删除后将无法恢复。',
        positiveText: '确认',
        negativeText: '取消',
        placement: 'bottom'
      };
    case 'spin':
      return { text: '加载中…', size: 'medium' };
    case 'tooltip':
      return { triggerText: '悬停查看', content: '这里是提示内容', placement: 'top' };
    case 'inputNumber':
      return {
        value: 1,
        min: 0,
        max: 100,
        step: 1,
        placeholder: '请输入数字',
        disabled: false,
        showButton: true,
        size: 'medium'
      };
    case 'colorPicker':
      return { value: '#2563eb', showAlpha: false, disabled: false, size: 'medium' };
    case 'time':
      return {
        value: '09:30:00',
        format: 'HH:mm:ss',
        placeholder: '选择时间',
        disabled: false,
        clearable: true,
        size: 'medium'
      };
    case 'dateRange':
      return {
        start: '2026-12-01',
        end: '2026-12-31',
        separator: '至',
        disabled: false,
        clearable: true,
        size: 'medium'
      };
    case 'autoComplete':
      return {
        value: '',
        options: ['北京', '上海', '广州', '深圳'],
        placeholder: '请输入关键词',
        disabled: false,
        clearable: true,
        size: 'medium'
      };
    case 'dynamicInput':
      return { value: ['第一项', '第二项'], min: 1, max: 5, disabled: false };
    case 'dynamicTags':
      return { value: ['标签一', '标签二'], max: 10, disabled: false, size: 'medium', type: 'default' };
    case 'dropdown':
      return {
        triggerText: '更多操作',
        options: ['选项一', '选项二', '选项三'],
        placement: 'bottom',
        disabled: false
      };
    case 'segmented':
      return { value: '日', options: ['日', '周', '月', '年'], disabled: false, size: 'medium' };
    case 'grid':
      return {
        columns: 3,
        xGap: 8,
        yGap: 8,
        items: ['单元格 1', '单元格 2', '单元格 3', '单元格 4', '单元格 5', '单元格 6']
      };
    case 'space':
      return {
        vertical: false,
        size: 'medium',
        align: 'center',
        justify: 'start',
        wrap: true,
        items: ['标签一', '标签二', '标签三']
      };
    case 'flex':
      return {
        vertical: false,
        justify: 'start',
        align: 'center',
        gap: 8,
        wrap: true,
        items: ['A', 'B', 'C']
      };
    case 'split':
      return {
        direction: 'horizontal',
        defaultSize: 0.5,
        disabled: false,
        firstTitle: '左侧面板',
        secondTitle: '右侧面板'
      };
    case 'codeBlock':
      return { code: CODE_SAMPLE, language: 'typescript', showHeader: true, wordWrap: false };
    case 'markdown':
      return { content: MARKDOWN_SAMPLE };
    default:
      return {};
  }
}

/* ==========================================================================
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：B2 剩余 Naive UI 缺件 13 类
 * ========================================================================== */

export interface B2UiMaterialMeta {
  type: B2UiType;
  /** 素材名字段（key = category.name；与 type 一致，便于反查） */
  name: string;
  label: string;
  icon: string;
  category: BasicUiGroup;
  width: number;
  height: number;
  style?: ComponentStyle;
}

/** B2 展示类统一浅色底 + 描边 + 主文字色，拖入画布即与主题协调 */
const B2_SURFACE_STYLE: ComponentStyle = {
  fill: { type: 'solid', color: '#ffffff', opacity: 1 },
  stroke: { color: '#9ca3af', width: 1 },
  color: '#111827',
  fontSize: 14
};

export const B2_UI_MATERIAL_META: readonly B2UiMaterialMeta[] = [
  {
    type: 'popselect',
    name: 'popselect',
    label: '弹出选择',
    icon: 'i-lucide-square-chevron-down',
    category: 'display',
    width: 180,
    height: 40,
    style: {}
  },
  {
    type: 'scrollbar',
    name: 'scrollbar',
    label: '滚动条',
    icon: 'i-lucide-scroll-text',
    category: 'display',
    width: 280,
    height: 140,
    style: B2_SURFACE_STYLE
  },
  {
    type: 'ellipsis',
    name: 'ellipsis',
    label: '文本省略',
    icon: 'i-lucide-ellipsis',
    category: 'display',
    width: 260,
    height: 64,
    style: { color: '#111827', fontSize: 14 }
  },
  {
    type: 'qrcode',
    name: 'qrcode',
    label: '二维码',
    icon: 'i-lucide-qr-code',
    category: 'display',
    width: 160,
    height: 160,
    style: { fill: { type: 'solid', color: '#ffffff', opacity: 1 }, stroke: { color: '#9ca3af', width: 1 } }
  },
  {
    type: 'watermark',
    name: 'watermark',
    label: '水印',
    icon: 'i-lucide-stamp',
    category: 'display',
    width: 280,
    height: 160,
    style: { ...B2_SURFACE_STYLE, color: '#111827', fontSize: 14 }
  },
  {
    type: 'anchor',
    name: 'anchor',
    label: '锚点',
    icon: 'i-lucide-anchor',
    category: 'display',
    width: 180,
    height: 140,
    style: { color: '#111827', fontSize: 13 }
  },
  {
    type: 'backTop',
    name: 'backTop',
    label: '回到顶部',
    icon: 'i-lucide-arrow-up-to-line',
    category: 'display',
    width: 96,
    height: 96,
    style: {}
  },
  {
    type: 'floatButton',
    name: 'floatButton',
    label: '悬浮按钮',
    icon: 'i-lucide-circle-plus',
    category: 'display',
    width: 96,
    height: 96,
    style: {}
  },
  {
    type: 'affix',
    name: 'affix',
    label: '固钉',
    icon: 'i-lucide-pin',
    category: 'display',
    width: 180,
    height: 48,
    style: {}
  },
  {
    type: 'mention',
    name: 'mention',
    label: '提及输入',
    icon: 'i-lucide-at-sign',
    category: 'form',
    width: 260,
    height: 38,
    style: B2_SURFACE_STYLE
  },
  {
    type: 'inputOtp',
    name: 'inputOtp',
    label: '验证码输入',
    icon: 'i-lucide-key-round',
    category: 'form',
    width: 240,
    height: 44,
    style: {}
  },
  {
    type: 'menu',
    name: 'menu',
    label: '菜单',
    icon: 'i-lucide-menu',
    category: 'layout',
    width: 200,
    height: 200,
    style: { ...B2_SURFACE_STYLE, fontSize: 14 }
  },
  {
    type: 'carousel',
    name: 'carousel',
    label: '轮播',
    icon: 'i-lucide-images',
    category: 'layout',
    width: 400,
    height: 220,
    style: { fill: { type: 'solid', color: '#ffffff', opacity: 1 }, stroke: { color: '#9ca3af', width: 1 } }
  }
];

const ELLIPSIS_SAMPLE = '这是一段较长的文本内容，用于演示超出最大行数时的省略效果，支持悬停或点击展开查看完整内容。';

/** 每种 B2 类型的默认 props（返回全新对象，Catalog propsSchema 与素材 create 共用） */
export function b2UiDefaultProps(type: B2UiType): Record<string, unknown> {
  switch (type) {
    case 'popselect':
      return {
        triggerText: '请选择',
        options: ['选项一', '选项二', '选项三'],
        value: '选项一',
        placement: 'bottom',
        disabled: false,
        width: 160
      };
    case 'scrollbar':
      return {
        items: ['第一行内容', '第二行内容', '第三行内容', '第四行内容', '第五行内容', '第六行内容'],
        maxHeight: 120,
        horizontal: false
      };
    case 'ellipsis':
      return { text: ELLIPSIS_SAMPLE, lineClamp: 2, tooltip: true };
    case 'qrcode':
      return {
        value: 'https://example.com/studio',
        size: 128,
        color: '#111827',
        backgroundColor: '#ffffff',
        padding: 8,
        errorCorrectionLevel: 'M',
        type: 'svg'
      };
    case 'watermark':
      return {
        content: '内部资料',
        text: '受保护内容区域',
        fontSize: 14,
        fontColor: 'rgba(15, 23, 42, 0.15)',
        rotate: -22,
        width: 120,
        height: 96,
        cross: false,
        fullscreen: false
      };
    case 'anchor':
      return {
        items: ['基础信息', '扩展配置', '权限设置'],
        type: 'block',
        showRail: true,
        showBackground: true,
        bound: 12
      };
    case 'backTop':
      return { text: '回到顶部', show: true, right: 8, bottom: 8, visibilityHeight: 180 };
    case 'floatButton':
      return {
        label: '新建',
        shape: 'square',
        type: 'primary',
        placement: 'bottom-right',
        width: 64,
        height: 64
      };
    case 'affix':
      return { text: '固顶内容', mode: 'top', top: 12, bottom: 12 };
    case 'mention':
      return {
        value: '',
        options: ['张三', '李四', '王五'],
        prefix: '@',
        separator: ' ',
        placeholder: '输入 @ 提及成员',
        disabled: false,
        size: 'medium'
      };
    case 'inputOtp':
      return {
        value: '',
        length: 4,
        mask: false,
        disabled: false,
        size: 'medium',
        gap: 8,
        placeholder: '请输入验证码'
      };
    case 'menu':
      return {
        items: ['工作台', '项目管理', '系统设置'],
        value: 'menu-1',
        mode: 'vertical',
        collapsed: false,
        indent: 24
      };
    case 'carousel':
      return {
        items: ['轮播图 1', '轮播图 2', '轮播图 3'],
        autoplay: false,
        interval: 3000,
        showArrow: true,
        showDots: true,
        dotPlacement: 'bottom',
        effect: 'slide',
        loop: true
      };
    default:
      return {};
  }
}

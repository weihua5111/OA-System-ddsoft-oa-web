/**
 * 20261215-chenweihua：FcDesigner Pro 高阶组件自研实现 —— 拖拽规则（左侧组件栏 + 右侧属性面板）。
 *
 * 约定（与 config/rule/*.js 一致）：
 *   - name 必须与 rule.type、组件注册 id 完全一致（设计器按 name 登记 dragRuleList）；
 *   - 属性面板规则直接写中文 title：localeProps 依赖 com.<name>.props.* 词条，
 *     新组件没有词条，t() 返回空串会显示原始键名；
 *   - 属性面板的 field 落到 rule.props.<field>（设计器 handleChange 口径）；
 *   - 数组/对象类配置统一用设计器内置的 Struct（JSON 编辑），rule 里只存可序列化数据。
 */
import uniqueId from '@form-create/utils/lib/unique';
import { CHART_TYPES, MERMAID_TEMPLATES, MERMAID_TYPES } from './components/chart';

/** 属性面板配置项的简写工厂（必须定义在 input() 之前） */
const bool = (field, title) => ({ type: 'switch', field, title });
const text = (field, title) => ({ type: 'input', field, title });
const area = (field, title) => ({ type: 'input', field, title, props: { type: 'textarea', rows: 6 } });
const number = (field, title, props = {}) => ({ type: 'inputNumber', field, title, props });
const select = (field, title, options) => ({ type: 'select', field, title, options });
const struct = (field, title) => ({ type: 'Struct', field, title });

/** 展示型：无 field，不参与取值 */
function display({ name, label, icon, menu = 'display', props = {}, config = [] }) {
  return {
    menu,
    icon,
    label,
    name,
    mask: true,
    rule() {
      return { type: name, props: { ...props } };
    },
    props() {
      return config;
    }
  };
}

/** 输入型：带 field/title，值随表单提交 */
function input({ name, label, icon, menu = 'advanced', props = {}, config = [], validate }) {
  return {
    menu,
    icon,
    label,
    name,
    input: true,
    mask: true,
    validate,
    rule() {
      return {
        type: name,
        field: uniqueId(),
        title: label,
        info: '',
        $required: false,
        props: { ...props }
      };
    },
    props() {
      // 每个输入型组件都带联动配置：条件是数据（field/operator/value），运行时由 extra/linkage.js 应用
      return [...config, struct('linkage', '联动配置（JSON：logic/conditions/effect）')];
    }
  };
}

/** 容器型：只负责把子规则渲染进自己的结构 */
function container({
  name,
  label,
  icon,
  menu = 'layout',
  props = {},
  config = [],
  children,
  childrenLen,
  drag = true,
  inside = false
}) {
  return {
    menu,
    icon,
    label,
    name,
    drag,
    inside,
    mask: false,
    children,
    childrenLen,
    rule() {
      return { type: name, props: { ...props }, children: [] };
    },
    props() {
      return config;
    }
  };
}

export const EXTRA_DRAG_RULES = [
  /* ------------------------------------------------------------ 展示组件 */
  display({
    name: 'FcBarcode',
    label: '条形码',
    icon: 'icon-barcode',
    props: { value: 'FORM-2026-0001', format: 'CODE128', height: 60, barWidth: 2, displayValue: true },
    config: [
      text('value', '条码内容'),
      select('format', '编码格式', [
        { label: 'CODE128', value: 'CODE128' },
        { label: 'CODE39', value: 'CODE39' },
        { label: 'EAN13', value: 'EAN13' },
        { label: 'EAN8', value: 'EAN8' },
        { label: 'UPC', value: 'UPC' },
        { label: 'ITF14', value: 'ITF14' },
        { label: 'MSI', value: 'MSI' },
        { label: 'pharmacode', value: 'pharmacode' }
      ]),
      number('height', '条码高度', { min: 20, max: 300 }),
      number('barWidth', '线条宽度', { min: 1, max: 6 }),
      bool('displayValue', '显示内容文字'),
      text('lineColor', '线条颜色'),
      text('background', '背景颜色')
    ]
  }),
  display({
    name: 'FcQrcode',
    label: '二维码',
    icon: 'icon-qrcode',
    props: { value: 'https://www.form-create.com', size: 180, correctLevel: 1 },
    config: [
      text('value', '二维码内容'),
      number('size', '尺寸(px)', { min: 60, max: 600 }),
      // 取值按 beautify-qrcode 的编码表：1=>7% 0=>15% 3=>25% 2=>30%
      select('correctLevel', '容错级别', [
        { label: 'L（7%）', value: 1 },
        { label: 'M（15%）', value: 0 },
        { label: 'Q（25%）', value: 3 },
        { label: 'H（30%）', value: 2 }
      ]),
      text('darkColor', '前景色'),
      text('lightColor', '背景色')
    ]
  }),
  display({
    name: 'FcMarkdown',
    label: 'Markdown',
    icon: 'icon-markdown',
    props: { content: '### 说明\n\n支持 **加粗**、列表与链接。' },
    config: [area('content', 'Markdown 内容')]
  }),
  display({
    name: 'FcAudio',
    label: '音频',
    icon: 'icon-audio',
    props: { src: '', controls: true, allowUpload: false },
    config: [
      text('src', '音频地址'),
      bool('controls', '显示播放控件'),
      bool('autoplay', '自动播放'),
      bool('loop', '循环播放'),
      bool('muted', '静音'),
      bool('allowUpload', '允许上传替换')
    ]
  }),
  display({
    name: 'FcVideo',
    label: '视频',
    icon: 'icon-video',
    props: { src: '', controls: true, height: 360, allowUpload: false },
    config: [
      text('src', '视频地址'),
      text('poster', '封面图地址'),
      number('height', '高度(px)', { min: 120, max: 1200 }),
      bool('controls', '显示播放控件'),
      bool('autoplay', '自动播放'),
      bool('loop', '循环播放'),
      bool('muted', '静音'),
      bool('allowUpload', '允许上传替换')
    ]
  }),
  display({
    name: 'FcIframe',
    label: '内嵌页面',
    icon: 'icon-iframe',
    props: {
      src: '',
      height: 400,
      allowFullscreen: true,
      // 默认沙箱不带 allow-same-origin：同源页面开脚本就能摘掉沙箱
      sandbox: 'allow-scripts allow-forms allow-popups'
    },
    config: [
      text('src', '页面地址（仅 http/https）'),
      text('width', '宽度'),
      number('height', '高度(px)', { min: 100, max: 2000 }),
      bool('allowFullscreen', '允许全屏'),
      text('sandbox', '沙箱权限'),
      text('title', '标题')
    ]
  }),
  display({
    name: 'FcTooltip',
    label: '文字提示',
    icon: 'icon-tooltip',
    props: { text: '提示文字', content: '这里是提示内容', placement: 'top', effect: 'dark' },
    config: [
      text('text', '显示文字'),
      area('content', '提示内容'),
      select('placement', '弹出位置', [
        { label: '上', value: 'top' },
        { label: '下', value: 'bottom' },
        { label: '左', value: 'left' },
        { label: '右', value: 'right' }
      ]),
      select('effect', '主题', [
        { label: '深色', value: 'dark' },
        { label: '浅色', value: 'light' }
      ]),
      select('trigger', '触发方式', [
        { label: '悬停', value: 'hover' },
        { label: '点击', value: 'click' },
        { label: '聚焦', value: 'focus' }
      ])
    ]
  }),
  display({
    name: 'FcDropdown',
    label: '下拉菜单',
    icon: 'icon-dropdown',
    props: {
      buttonText: '下拉菜单',
      type: 'primary',
      options: [
        { label: '编辑', command: 'edit' },
        { label: '删除', command: 'delete', divided: true }
      ]
    },
    config: [
      text('buttonText', '按钮文字'),
      select('type', '按钮类型', [
        { label: '主要', value: 'primary' },
        { label: '默认', value: 'default' },
        { label: '成功', value: 'success' },
        { label: '警告', value: 'warning' },
        { label: '危险', value: 'danger' }
      ]),
      select('trigger', '触发方式', [
        { label: '悬停', value: 'hover' },
        { label: '点击', value: 'click' }
      ]),
      bool('splitButton', '拆分按钮'),
      bool('disabled', '禁用'),
      struct('options', '菜单项（JSON：label/command/disabled/divided）')
    ]
  }),
  display({
    name: 'FcDescriptions',
    label: '描述列表',
    icon: 'icon-descriptions',
    props: {
      title: '详情',
      column: 3,
      border: true,
      items: [
        { label: '申请人', content: '张三' },
        { label: '部门', content: '技术部' },
        { label: '日期', content: '2026-12-15' }
      ]
    },
    config: [
      text('title', '标题'),
      number('column', '每行展示列数', { min: 1, max: 6 }),
      bool('border', '带边框'),
      select('size', '尺寸', [
        { label: '默认', value: 'default' },
        { label: '大', value: 'large' },
        { label: '小', value: 'small' }
      ]),
      select('direction', '方向', [
        { label: '水平', value: 'horizontal' },
        { label: '垂直', value: 'vertical' }
      ]),
      select('labelAlign', '标签对齐', [
        { label: '左', value: 'left' },
        { label: '中', value: 'center' },
        { label: '右', value: 'right' }
      ]),
      struct('items', '条目（JSON：label/content/span）')
    ]
  }),
  display({
    name: 'FcChart',
    label: '图表',
    icon: 'icon-statistics',
    props: {
      type: 'line',
      title: '示例图表',
      height: 300,
      showLegend: true,
      data: [
        { name: '一月', value: 120 },
        { name: '二月', value: 200 },
        { name: '三月', value: 150 }
      ]
    },
    config: [
      select('type', '图表类型', CHART_TYPES),
      text('title', '标题'),
      number('height', '高度(px)', { min: 120, max: 2000 }),
      bool('showLegend', '显示图例'),
      struct('data', '数据（JSON：name/value）'),
      struct('option', '自定义 option（图表类型选「自定义图表」时生效）')
    ]
  }),
  display({
    name: 'FcMermaid',
    label: '流程图',
    icon: 'icon-process',
    props: { type: 'flowchart', code: MERMAID_TEMPLATES.flowchart, height: 360 },
    config: [
      select('type', '图种', MERMAID_TYPES),
      area('code', 'Mermaid 代码'),
      number('height', '最大高度(px)', { min: 120, max: 2000 })
    ]
  }),
  display({
    name: 'FcDataTable',
    label: '数据表格',
    icon: 'icon-data-table',
    props: {
      columns: [
        { prop: 'name', label: '姓名' },
        { prop: 'dept', label: '部门' },
        { prop: 'amount', label: '金额', align: 'right' }
      ],
      data: [
        { name: '张三', dept: '技术部', amount: 1200 },
        { name: '李四', dept: '市场部', amount: 860 }
      ],
      pagination: true,
      pageSize: 10,
      border: true,
      showIndex: true
    },
    config: [
      struct('columns', '列（JSON：prop/label/width/align/sortable）'),
      struct('data', '静态数据（JSON 数组）'),
      text('url', '远程接口地址（填了则忽略静态数据）'),
      struct('params', '远程请求参数（JSON）'),
      bool('pagination', '分页'),
      number('pageSize', '每页条数', { min: 1, max: 200 }),
      bool('border', '带边框'),
      bool('stripe', '斑马纹'),
      bool('showIndex', '显示序号'),
      select('size', '尺寸', [
        { label: '默认', value: 'default' },
        { label: '大', value: 'large' },
        { label: '小', value: 'small' }
      ]),
      number('height', '表格高度(px)', { min: 0, max: 2000 }),
      text('emptyText', '空数据文案')
    ]
  }),

  /* ------------------------------------------------------------ 高阶输入组件 */
  input({
    name: 'FcAmount',
    label: '金额',
    icon: 'icon-balance',
    props: { precision: 2, showUpper: true, showInput: true, unit: '元' },
    validate: ['number'],
    config: [
      number('precision', '小数位数', { min: 0, max: 6 }),
      bool('showUpper', '显示人民币大写'),
      bool('showInput', '显示输入框（关闭则只回显）'),
      text('unit', '单位'),
      text('placeholder', '占位提示'),
      number('min', '最小值'),
      number('max', '最大值'),
      bool('disabled', '禁用')
    ]
  }),
  input({
    name: 'FcDuration',
    label: '时长',
    icon: 'icon-time',
    props: { unit: 'second', showInput: true },
    validate: ['number'],
    config: [
      select('unit', '输入单位（值统一按秒存储）', [
        { label: '秒', value: 'second' },
        { label: '分钟', value: 'minute' }
      ]),
      bool('showInput', '显示输入框（关闭则只回显）'),
      text('placeholder', '占位提示'),
      bool('disabled', '禁用')
    ]
  }),
  input({
    name: 'FcFormula',
    label: '计算公式',
    icon: 'icon-variable',
    props: { formula: '', precision: 2, showFormula: false },
    validate: ['number'],
    config: [
      area('formula', '公式（例：数量 * 单价；支持 SUM/AVG/MIN/MAX/COUNT/ROUND/ABS/CEIL/FLOOR/IF）'),
      number('precision', '小数位数', { min: 0, max: 6 }),
      bool('showFormula', '显示公式原文'),
      text('unit', '单位'),
      text('placeholder', '占位提示')
    ]
  }),
  input({
    name: 'FcDataSelect',
    label: '数据选择器',
    icon: 'icon-data-select',
    props: {
      multiple: false,
      options: [
        { label: '选项一', value: '1' },
        { label: '选项二', value: '2' },
        { label: '选项三', value: '3' }
      ],
      valueKey: 'value',
      labelKey: 'label',
      pageSize: 10,
      searchable: true
    },
    config: [
      bool('multiple', '多选'),
      struct('options', '静态候选（JSON：label/value）'),
      text('url', '远程接口地址（填了则忽略静态候选）'),
      text('valueKey', '取值字段'),
      text('labelKey', '显示字段'),
      number('pageSize', '每页条数', { min: 1, max: 200 }),
      bool('searchable', '可搜索'),
      bool('clearable', '可清空'),
      bool('disabled', '禁用'),
      text('placeholder', '占位提示'),
      text('dialogTitle', '弹窗标题')
    ]
  }),

  /* ------------------------------------------------------------ 进阶字段 */
  input({
    name: 'FcArea',
    label: '省市区',
    icon: 'icon-city',
    props: { level: 'region', showText: false, filterable: true },
    config: [
      select('level', '层级', [
        { label: '省/市/区', value: 'region' },
        { label: '省/市', value: 'city' }
      ]),
      bool('showText', '回显中文地址'),
      bool('filterable', '可搜索'),
      bool('clearable', '可清空'),
      bool('disabled', '禁用'),
      text('placeholder', '占位提示')
    ]
  }),
  input({
    name: 'FcLocation',
    label: '位置选择器',
    icon: 'icon-location',
    props: { apiKey: '', height: 380 },
    config: [
      text('apiKey', '高德地图 API Key（留空则手动录入坐标）'),
      number('height', '地图高度(px)', { min: 200, max: 1200 }),
      bool('clearable', '可清空'),
      bool('disabled', '禁用'),
      text('placeholder', '占位提示'),
      text('dialogTitle', '弹窗标题')
    ]
  }),
  input({
    name: 'FcUnique',
    label: '唯一值',
    icon: 'icon-input-id',
    props: { debounce: 400, message: '该值已存在', valueKey: 'value' },
    config: [
      text('url', '远程查重接口（留空则用本地数据源）'),
      struct('params', '远程请求参数（JSON）'),
      struct('dataSource', '本地数据源（JSON 数组）'),
      text('valueKey', '本地数据源取值字段'),
      text('fieldName', '远程查重字段名（默认当前字段）'),
      number('debounce', '防抖(ms)', { min: 0, max: 3000 }),
      text('message', '重复提示文案'),
      text('placeholder', '占位提示'),
      bool('disabled', '禁用')
    ]
  }),
  input({
    name: 'FcEditTable',
    label: '可编辑表格',
    icon: 'icon-table-form2',
    props: {
      columns: [
        { prop: 'name', label: '姓名', type: 'text' },
        { prop: 'amount', label: '金额', type: 'number', width: 160 },
        { prop: 'date', label: '日期', type: 'date', width: 180 }
      ],
      addable: true,
      deletable: true,
      showIndex: true,
      border: true
    },
    config: [
      struct('columns', '列（JSON：prop/label/width/align/type/options/placeholder）'),
      bool('addable', '可添加行'),
      bool('deletable', '可删除行'),
      number('maxRows', '最大行数（0 不限）', { min: 0 }),
      number('minRows', '最小行数', { min: 0 }),
      bool('showIndex', '显示序号'),
      bool('border', '带边框'),
      bool('stripe', '斑马纹'),
      bool('disabled', '禁用'),
      select('size', '尺寸', [
        { label: '默认', value: 'default' },
        { label: '大', value: 'large' },
        { label: '小', value: 'small' }
      ]),
      text('addText', '添加按钮文案'),
      text('emptyText', '空数据文案')
    ]
  }),

  /* ------------------------------------------------------------ 容器组件 */
  container({
    name: 'FcStepForm',
    label: '分步表单',
    icon: 'icon-step-form',
    drag: false,
    children: 'FcStepPane',
    childrenLen: 2,
    props: { active: 0, showButtons: true },
    config: [
      number('active', '默认步骤序号', { min: 0 }),
      bool('alignCenter', '步骤居中'),
      bool('simple', '简洁风格'),
      bool('showButtons', '显示上一步/下一步'),
      text('prevText', '上一步文案'),
      text('nextText', '下一步文案'),
      text('finishText', '完成文案')
    ]
  }),
  // 步骤面板：只作为分步表单的子项出现（无 menu，不进左侧组件栏）
  {
    label: '步骤',
    name: 'FcStepPane',
    inside: true,
    drag: true,
    dragBtn: false,
    mask: false,
    rule() {
      return { type: 'FcStepPane', props: { title: '步骤', description: '' }, children: [] };
    },
    props() {
      return [text('title', '步骤标题'), text('description', '步骤描述')];
    }
  },
  container({
    name: 'FcFormItem',
    label: '表单项',
    icon: 'icon-form-item',
    props: { label: '表单项', required: false },
    config: [text('label', '标签'), text('labelWidth', '标签宽度'), bool('required', '必填'), text('tip', '提示文字')]
  }),
  container({
    name: 'FcSlotArea',
    label: '插槽区域',
    icon: 'icon-slot',
    props: { title: '区域标题', bordered: true },
    config: [
      text('title', '标题'),
      text('description', '描述'),
      bool('bordered', '显示边框'),
      text('slotName', '宿主插槽名')
    ]
  }),

  /* ------------------------------------------------------------ 布局模板（设计器一键插入） */
  {
    menu: 'template',
    icon: 'icon-column3',
    label: '三列栅格',
    name: 'tplRow3',
    mask: false,
    template: { base: 'fcRow', cols: 3, span: 8 },
    rule() {
      return { type: 'fcRow', props: {}, children: [] };
    },
    props() {
      return [];
    }
  },
  {
    menu: 'template',
    icon: 'icon-column4',
    label: '四列栅格',
    name: 'tplRow4',
    mask: false,
    template: { base: 'fcRow', cols: 4, span: 6 },
    rule() {
      return { type: 'fcRow', props: {}, children: [] };
    },
    props() {
      return [];
    }
  },
  {
    menu: 'template',
    icon: 'icon-grid',
    label: '4×3 表格',
    name: 'tplTable4x3',
    mask: false,
    template: { base: 'fcTable', props: { rule: { row: 4, col: 3, style: {}, class: {}, layout: [] } } },
    rule() {
      return { type: 'fcTable', props: { rule: { row: 4, col: 3, style: {}, class: {}, layout: [] } }, children: [] };
    },
    props() {
      return [];
    }
  }
];

export default EXTRA_DRAG_RULES;

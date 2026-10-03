/**
 * Avue CRUD 配置器常量定义
 * 所有下拉选项使用中文标签，value 为实际 Avue 参数值
 */

// 列类型 - 中文标签
export const COLUMN_TYPES = [
  { label: '输入框', value: 'input' },
  { label: '下拉选择', value: 'select' },
  { label: '单选框', value: 'radio' },
  { label: '多选框', value: 'checkbox' },
  { label: '开关', value: 'switch' },
  { label: '日期', value: 'date' },
  { label: '日期时间', value: 'datetime' },
  { label: '日期范围', value: 'daterange' },
  { label: '日期时间范围', value: 'datetimerange' },
  { label: '时间', value: 'time' },
  { label: '时间范围', value: 'timerange' },
  { label: '数字', value: 'number' },
  { label: '密码', value: 'password' },
  { label: '文本域', value: 'textarea' },
  { label: '图片上传', value: 'upload' },
  { label: '文件上传', value: 'uploadFile' },
  { label: '图片上传(缩略)', value: 'uploadImg' },
  { label: '数组', value: 'array' },
  { label: '动态表单', value: 'dynamic' },
  { label: '树形选择', value: 'tree' },
  { label: '树形下拉', value: 'selectTree' },
  { label: '级联选择', value: 'cascader' },
  { label: '图标选择', value: 'iconfont' },
  { label: '评分', value: 'rate' },
  { label: '滑块', value: 'slider' },
  { label: '颜色选择', value: 'color' },
  { label: '地图', value: 'map' },
  { label: '富文本', value: 'ueditor' }
];

// 对齐方式
export const ALIGN_OPTIONS = [
  { label: '左对齐', value: 'left' },
  { label: '居中', value: 'center' },
  { label: '右对齐', value: 'right' }
];

// 尺寸
export const SIZE_OPTIONS = [
  { label: '大', value: 'large' },
  { label: '默认', value: 'default' },
  { label: '小', value: 'small' }
];

// 标签位置
export const LABEL_POSITION_OPTIONS = [
  { label: '左侧', value: 'right' },
  { label: '顶部', value: 'top' },
  { label: '右侧', value: 'left' }
];

// 操作栏按钮样式
export const MENU_TYPE_OPTIONS = [
  { label: '文字', value: 'text' },
  { label: '图标', value: 'icon' },
  { label: '文字+图标', value: 'textIcon' },
  { label: '菜单', value: 'menu' }
];

// 冻结方式
export const FIXED_OPTIONS = [
  { label: '不冻结', value: false },
  { label: '左侧冻结', value: 'left' },
  { label: '右侧冻结', value: 'right' },
  { label: '默认冻结', value: true }
];

// 排序方式
export const SORTABLE_OPTIONS = [
  { label: '不排序', value: false },
  { label: '本地排序', value: true },
  { label: '远程排序', value: 'custom' }
];

// 弹窗类型
export const DIALOG_TYPE_OPTIONS = [
  { label: '弹窗', value: 'dialog' },
  { label: '抽屉', value: 'drawer' }
];

// 展开触发方式
export const EXPAND_TRIGGER_OPTIONS = [
  { label: '点击', value: 'click' },
  { label: '悬停', value: 'hover' }
];

// 提示位置
export const TIP_PLACEMENT_OPTIONS = [
  { label: '顶部', value: 'top' },
  { label: '底部', value: 'bottom' },
  { label: '左侧', value: 'left' },
  { label: '右侧', value: 'right' }
];

// 搜索类型（searchType 可选值，与 type 独立）
export const SEARCH_TYPE_OPTIONS = [
  { label: '默认', value: '' },
  { label: '输入框', value: 'input' },
  { label: '下拉选择', value: 'select' },
  { label: '日期', value: 'date' },
  { label: '日期时间', value: 'datetime' },
  { label: '日期范围', value: 'daterange' },
  { label: '日期时间范围', value: 'datetimerange' },
  { label: '时间', value: 'time' },
  { label: '时间范围', value: 'timerange' },
  { label: '数字', value: 'number' },
  { label: '文本域', value: 'textarea' },
  { label: '树形下拉', value: 'selectTree' },
  { label: '级联选择', value: 'cascader' }
];

// 数字控件按钮位置
export const CONTROLS_POSITION_OPTIONS = [
  { label: '默认(两侧)', value: '' },
  { label: '右侧', value: 'right' }
];

// 需要字典数据的列类型
export const DIC_TYPES = ['select', 'radio', 'checkbox', 'switch', 'tree', 'selectTree', 'cascader'];

// 需要上传配置的列类型
export const UPLOAD_TYPES = ['upload', 'uploadFile', 'uploadImg'];

// 需要数字范围配置的列类型
export const NUMBER_TYPES = ['number', 'rate', 'slider'];

// 需要日期格式配置的列类型
export const DATE_TYPES = ['date', 'datetime', 'daterange', 'datetimerange', 'time', 'timerange'];

// 列默认值 — 覆盖 Avue CRUD Column 全部官方可表单化配置项
export function createDefaultColumn(idx: number) {
  return {
    // ===== 基础属性 =====
    label: `列${idx}`,
    prop: `field${idx}`,
    type: 'input',
    width: '',
    minWidth: '',
    fixed: false,
    align: 'left',
    headerAlign: '',
    resizable: true,
    sortable: false,
    overHidden: false,
    ellipsis: false,
    // 起始占位符（范围选择时）
    startPlaceholder: '',
    // 结束占位符（范围选择时）
    endPlaceholder: '',
    // 原生属性绑定（JSON 格式，如 {"clearable": true}）
    bind: '',
    // 样式类名
    className: '',
    labelClassName: '',
    cellClassName: '',
    // ===== 搜索配置 =====
    search: false,
    searchValue: '',
    searchPlaceholder: '',
    searchSpan: 6,
    searchRange: false,
    searchClearable: false,
    searchMultiple: false,
    searchLabelWidth: 80,
    // 搜索标签位置
    searchLabelPosition: '',
    // 搜索标签模式（多选时以标签展示）
    searchTags: false,
    // 搜索排序（数字越大越靠前）
    searchOrder: 0,
    // 搜索类型（可独立于 type）
    searchType: '',
    // ===== 表单显隐 =====
    display: true,
    addDisplay: true,
    editDisplay: true,
    viewDisplay: true,
    disabled: false,
    addDisabled: false,
    editDisabled: false,
    viewDisabled: false,
    hide: false,
    // ===== 表单属性 =====
    value: '',
    required: false,
    // 自定义校验规则代码（JS 函数体，如 "return [{ required: true, message: '必填' }]"）
    rulesCode: '',
    span: 12,
    placeholder: '',
    maxlength: 0,
    // 20261003-chenweihua：最小输入长度与正则校验，配合 required/rulesCode 覆盖常规校验场景
    minlength: 0,
    pattern: '',
    // 20261003-chenweihua：列分组名，同名的列在表单内归为一组展示
    group: '',
    // ===== 格式化 =====
    // formatter 函数体代码（如 "return row.name + '-' + row.id"）
    formatterCode: '',
    // 是否以 HTML 渲染单元格内容
    html: false,
    // 显示值格式化（函数体代码，返回显示文本）
    displayAsCode: '',
    // ===== 字典基础 =====
    dicData: '',
    dicMethod: '',
    dicUrl: '',
    dicFlag: false,
    filterable: false,
    multiple: false,
    allowCreate: false,
    // 首选项默认选中
    defaultFirstOption: false,
    checkStrictly: false,
    // 手风琴模式（级联/树形）
    accordion: false,
    // 展开触发方式（级联: hover/click）
    expandTrigger: '',
    showAllLevels: true,
    separator: '/',
    // 可清除
    clearable: false,
    // 折叠标签（多选时）
    collapseTags: false,
    // 是否返回完整路径值
    emitPath: true,
    // ===== 字典高级 =====
    // 字典属性映射（JSON，如 {"label":"name","value":"id"}）
    dicProps: '',
    // 字典请求参数（JSON，如 {"key":"value"}）
    dicQuery: '',
    // 字典请求头（JSON）
    dicHeaders: '',
    // 字典响应格式化函数体代码
    dicFormatterCode: '',
    // ===== 插槽 =====
    // 自定义列插槽名
    slot: '',
    // 表单插槽
    formslot: false,
    // 搜索插槽
    searchSlot: false,
    // ===== 数字 =====
    min: 0,
    max: 999,
    step: 1,
    precision: 0,
    // 是否显示控制按钮
    controls: true,
    // 数字控件按钮位置
    controlsPosition: '',
    // ===== 日期 =====
    format: '',
    valueFormat: '',
    // ===== 开关 =====
    activeText: '',
    inactiveText: '',
    activeValue: 1,
    inactiveValue: 0,
    // ===== 上传 =====
    accept: '',
    fileSize: 10,
    limit: 3,
    fileType: '',
    action: '',
    // 上传列表类型（picture-card / picture / text）
    listType: '',
    // 上传请求头（JSON）
    headers: '',
    // 上传附加数据（JSON）
    uploadData: '',
    // 云存储 OSS 配置（JSON）
    oss: '',
    // 云存储七牛配置（JSON）
    qiniu: '',
    // 云存储阿里配置（JSON）
    ali: '',
    // ===== 文本域 =====
    minRows: 2,
    maxRows: 4,
    // ===== 提示 =====
    tip: '',
    tipPlacement: 'top'
  };
}

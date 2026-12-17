import radio from './rule/radio';
import checkbox from './rule/checkbox';
import input from './rule/input';
import textarea from './rule/textarea';
import password from './rule/password';
import number from './rule/number';
import select from './rule/select';
import _switch from './rule/switch';
import slider from './rule/slider';
import time from './rule/time';
import timeRange from './rule/timeRange';
import date from './rule/date';
import dateRange from './rule/dateRange';
// 20261126-chenweihua：日期时间区间（开始+结束日期时间一起选，复用 datePicker datetimerange）
import dateTimeRange from './rule/dateTimeRange';
import rate from './rule/rate';
import color from './rule/color';
import row from './rule/row';
import col from './rule/col';
import tabPane from './rule/tabPane';
import divider from './rule/divider';
import cascader from './rule/cascader';
import upload from './rule/upload';
import transfer from './rule/transfer';
import tree from './rule/tree';
import alert from './rule/alert';
import text from './rule/text';
import space from './rule/space';
import tabs from './rule/tabs';
import button from './rule/button';
import editor from './rule/editor';
// 20261019-安全整改：原 rule/ckeditor.js（CKEditor 5 Decoupled）已删除——
//   SEC-16-04（P1）：CKEditor 5 全家族为 GPL-2.0-or-later / 商业双授权，前端单一 bundle 无法隔离传染性；
//   SEC-12-06（P2）：CVE-2025-58064（clipboard 粘贴型 XSS）/ CVE-2026-28343（html-support）。
// 替代品 richTextEditor（tiptap 3.32.0 / MIT，原型污染修复线 3.30.4 之上）已注册到下方 ruleList。
// tyeditor/tiptap 对应运行时壳子未接线（FcTiptap 依赖缺失的 ElementTiptapWrapper），维持暂不注册。
// import tyeditor from './rule/tyeditor';
// import tiptap from './rule/tiptap';
// 20260629-陈伟华-新增：专业编辑器（Umo Editor）drag rule 注册。
// Umo Editor 主包 @umoteam/editor 已在 package.json 中，编译期不会报锡。
// FcUmoEditor.vue 已在 form-create-src/index.js 的 addComponent 注册，可正常拖入画布。
import umoEditor from './rule/umoEditor';
// 20261019-安全整改：富文本编辑器（tiptap）drag rule 注册，替代原 ckeditor。
import richTextEditor from './rule/richTextEditor';
import group from './rule/group';
import subForm from './rule/subForm';
import card from './rule/card';
import collapse from './rule/collapse';
import collapseItem from './rule/collapseItem';
import treeSelect from './rule/treeSelect';
import tag from './rule/tag';
import html from './rule/html';
import table from './rule/table';
import tableForm from './rule/tableForm';
import tableFormColumn from './rule/tableFormColumn';
import image from './rule/image';
import signaturePad from './rule/signaturePad';
// 20261126-chenweihua：宏控件（基础组件组，自动取当前时间/用户信息）
import macroField from './rule/macroField';
import title from './rule/title';
// 20261215-chenweihua：自研高阶组件（展示类/图表类/字段类）拖拽规则，组件实现见 extra/components
import { EXTRA_DRAG_RULES } from '../extra/rules';

const ruleList = [
  input,
  textarea,
  password,
  number,
  radio,
  checkbox,
  select,
  _switch,
  rate,
  time,
  timeRange,
  slider,
  date,
  dateRange,
  // 20261126-chenweihua：日期时间区间紧跟日期区间，同属基础组件组
  dateTimeRange,
  color,
  cascader,
  upload,
  transfer,
  tree,
  treeSelect,
  editor,
  signaturePad,
  // 20261126-chenweihua：宏控件排在手写签名之后，同属基础组件（menu:'main'）组
  macroField,
  group,
  subForm,
  tableForm,
  tableFormColumn,
  alert,
  button,
  text,
  title,
  html,
  divider,
  tag,
  image,
  row,
  table,
  tabs,
  space,
  card,
  collapse,
  col,
  tabPane,
  collapseItem,
  // 20260629-陈伟华-新增：专业编辑器（Umo Editor）注册到左侧组件栏。
  // 20261019-安全整改：富文本编辑器（tiptap，替代原 CKEditor）注册到左侧组件栏。
  // tyeditor/tiptap 对应运行时壳子未接线，暂不注册。
  umoEditor,
  richTextEditor,
  ...EXTRA_DRAG_RULES
];

export default ruleList;

export function defaultDrag(rule) {
  return {
    icon: rule.field ? 'icon-input' : 'icon-cell',
    label: rule.field || rule.type,
    name: '_',
    mask: true,
    handleBtn: ['delete'],
    rule() {
      return rule;
    },
    props() {
      return [];
    }
  };
}

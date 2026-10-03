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
// 20260629-陈伟华-说明：tyeditor/ckeditor/tiptap 的 drag rule 已写入 rule/tyeditor.js 等文件，
// 但对应 npm 包当前未安装，保留 .js 暂不注册。
// import tyeditor from './rule/tyeditor';
// import ckeditor from './rule/ckeditor';
// import tiptap from './rule/tiptap';
// 20260629-陈伟华-新增：专业编辑器（Umo Editor）drag rule 注册。
// Umo Editor 主包 @umoteam/editor 已在 package.json 中，编译期不会报锡。
// FcUmoEditor.vue 已在 component/index.ts 注册，可正常拖入画布。
import umoEditor from './rule/umoEditor';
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
import title from './rule/title';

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
  color,
  cascader,
  upload,
  transfer,
  tree,
  treeSelect,
  editor,
  signaturePad,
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
  // 其它 3 套（tyeditor/ckeditor/tiptap）对应依赖未装，暂不注册。
  umoEditor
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

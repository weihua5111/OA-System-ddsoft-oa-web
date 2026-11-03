/**
 * 数据操作相关字典/常量定义
 * 从 legacyConfig/common/dict.js 迁移
 *
 * ⚠️ 同目录存在 dict.js，而 Vite 默认扩展名解析顺序中 .js 先于 .ts，
 * 因此 `import '../common/dict'` 实际命中的是 dict.js（本文件当前未被打包引用）。
 * 运行时生效的字典请以 dict.js 为准。
 */

// 操作运算符
//
// 【修复下拉回显 Bug】以下三个字典原本只有 { key, label }。
// NSelect 默认取值字段是 valueField='value'，缺 value ⇒ 所有选项取值都是 undefined，
// naive-ui 内部 valOptMap 全部落在同一个 undefined 键上、后者覆盖前者，
// 表现为"无论选哪一项都回显成列表最后一项"。
// 这里统一在字典末尾补 value = key：既保留了按 key 取值的既有逻辑（如
// `operators.find(o => o.key === x)`），又让字典可以直接作为 :options 使用。
export const operators = [
  { key: 'GT', label: '大于' },
  { key: 'GE', label: '大于等于' },
  { key: 'LT', label: '小于' },
  { key: 'LE', label: '小于等于' },
  { key: 'EQ', label: '等于' },
  { key: 'NE', label: '不等于' },
  { key: 'BETWEEN', label: '介于' }
].map(it => ({ ...it, value: it.key }));

// 值类型
export const valueTypes = [
  { key: 'not', label: '无' },
  { key: 'fixedVal', label: '固定值' },
  { key: 'cellVal', label: '指定单元格' },
  { key: 'formComponent', label: '指定表单组件' }
].map(it => ({ ...it, value: it.key }));

// 条件值列表
export const conditionValueList = [
  { key: 'fixedVal', label: '固定值' },
  { key: 'formComponent', label: '指定表单组件' },
  { key: 'Interface', label: '接口值' },
  { key: 'sql', label: 'SQL值' },
  { key: 'user', label: '用户' },
  { key: 'dept', label: '部门' },
  { key: 'promoter', label: '发起人' },
  { key: 'sponsor', label: '指定步骤主办人' },
  { key: 'partnerUser', label: '指定步骤经办人' }
].map(it => ({ ...it, value: it.key }));

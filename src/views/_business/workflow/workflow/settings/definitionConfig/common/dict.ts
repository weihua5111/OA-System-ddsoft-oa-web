/**
 * 数据操作相关字典/常量定义
 * 从 legacyConfig/common/dict.js 迁移
 */

// 操作运算符
export const operators = [
  { key: 'GT', label: '大于' },
  { key: 'GE', label: '大于等于' },
  { key: 'LT', label: '小于' },
  { key: 'LE', label: '小于等于' },
  { key: 'EQ', label: '等于' },
  { key: 'NE', label: '不等于' },
  { key: 'BETWEEN', label: '介于' }
];

// 值类型
export const valueTypes = [
  { key: 'not', label: '无' },
  { key: 'fixedVal', label: '固定值' },
  { key: 'cellVal', label: '指定单元格' },
  { key: 'formComponent', label: '指定表单组件' }
];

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
];

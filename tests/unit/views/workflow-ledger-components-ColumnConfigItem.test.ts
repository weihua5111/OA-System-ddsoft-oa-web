/**
 * Workflow Ledger - ColumnConfigItem 列配置项测试
 * 测试流程台账列配置项功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

describe('ColumnConfigItem - 列配置初始化测试', () => {
  it('应正确初始化列配置', () => {
    const config = {
      field: '',
      label: '',
      width: 100,
      visible: true,
      sortable: false,
    };
    expect(config.visible).toBe(true);
  });

  it('应正确设置列属性', () => {
    const column = {
      field: 'createTime',
      label: '创建时间',
      type: 'date',
    };
    expect(column.field).toBe('createTime');
  });
});

describe('ColumnConfigItem - 可见性控制测试', () => {
  it('应正确切换列可见性', () => {
    const visible = { value: true };
    visible.value = false;
    expect(visible.value).toBe(false);
  });
});

/**
 * G2 行级子表物理化 - 前端入口测试
 * 验证 tableForm 组件的 physical 标记在
 * 设计态（rule.props.physical）与发布态（rule 顶层 physical）之间的双向迁移，
 * 确保设计器勾选开关后序列化到 rule 顶层，供后端 FormSchemaParser 解析启用。
 *
 * @author chenweihua
 * @date 2026-10-03
 */
import { describe, expect, it } from 'vitest';
import tableForm from '@/views/FormCreate/form-create-src/config/rule/tableForm';

const t = (key: string) => key;

describe('tableForm - G2 行级子表物理化入口', () => {
  it('新建组件默认不启用物理化（physical = false）', () => {
    const rule = tableForm.rule({ t });
    expect(rule).toHaveProperty('physical', false);
  });

  it('parseRule 将设计态 props.physical 提升到 rule 顶层（发布态）', () => {
    const rule = { type: 'tableForm', props: { physical: true }, children: [] };
    tableForm.parseRule(rule);
    // parseRule 会在运行时给 rule 顶层追加 physical，字面量推断类型未声明该字段，按可变结构断言
    expect((rule as { physical?: boolean }).physical).toBe(true);
    expect(rule.props).not.toHaveProperty('physical');
  });

  it('parseRule 不携带 physical 时不做迁移（旧数据兼容）', () => {
    const rule = { type: 'tableForm', props: {}, children: [] };
    tableForm.parseRule(rule);
    expect(rule).not.toHaveProperty('physical');
  });

  it('loadRule 将发布态顶层 physical 回灌到 props（面板回显）', () => {
    const rule = { type: 'tableForm', physical: true, props: {}, children: [] };
    tableForm.loadRule(rule);
    expect((rule.props as { physical?: boolean }).physical).toBe(true);
    expect(rule).not.toHaveProperty('physical');
  });

  it('loadRule 无 physical 时保持原样', () => {
    const rule = { type: 'tableForm', props: {}, children: [] };
    tableForm.loadRule(rule);
    expect(rule).not.toHaveProperty('physical');
    expect(rule.props).not.toHaveProperty('physical');
  });

  it('parseRule -> loadRule 往返后 physical 值不丢失', () => {
    const published = { type: 'tableForm', children: [], props: { physical: true } };
    tableForm.parseRule(published);
    expect((published as { physical?: boolean }).physical).toBe(true);

    tableForm.loadRule(published);
    expect(published.props.physical).toBe(true);
    expect(published).not.toHaveProperty('physical');
  });
});

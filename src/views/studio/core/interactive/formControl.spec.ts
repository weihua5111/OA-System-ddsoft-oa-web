/**
 * 预览态控件能力声明 + 运行时表单值 —— 先写测试（红）。
 * 20261013-chenweihua
 *
 * 依赖：core/specific/read.ts（取值口径与DomNode 保持单一来源）
 * 被依赖：engine/dom/DomNode.vue（readonly 分支渲染真控件）、preview/index.vue（链接策略）
 * 约束：
 *   1. 纯函数、零 Vue 依赖 —— 契约要在 100% 覆盖率下可断言，且组件初始化中断风险为零。
 *   2. 运行时值只经 resolveRuntimeText 读、经 buildRuntimeTextPatch 写，
 *      两者都**不碰文档**，这是「预览绝不写文档」红线的唯一入口。
 */

import { describe, expect, it } from 'vitest';
import type { NodeRuntimeOverride } from '../event/actions';
import {
  CONTROL_KINDS,
  buildRuntimeTextPatch,
  controlSpec,
  formControlKind,
  isFormControlNode,
  openLinkTargetMode,
  resolveRuntimeChecked,
  resolveRuntimeText,
  resolveRuntimeValue
} from './formControl';

describe('formControl · 控件能力声明', () => {
  it('input/textarea/select 是表单控件', () => {
    expect(formControlKind('input')).toBe('input');
    expect(formControlKind('textarea')).toBe('textarea');
    expect(formControlKind('select')).toBe('select');
  });

  it('checkbox/switch 是布尔控件', () => {
    expect(formControlKind('checkbox')).toBe('checkbox');
    expect(formControlKind('switch')).toBe('switch');
  });

  it('date/rate/slider 是取值控件', () => {
    expect(formControlKind('date')).toBe('date');
    expect(formControlKind('rate')).toBe('rate');
    expect(formControlKind('slider')).toBe('slider');
  });

  it('形状与文本类节点不是表单控件', () => {
    expect(formControlKind('rect')).toBeNull();
    expect(formControlKind('text')).toBeNull();
    expect(formControlKind('button')).toBeNull();
    expect(isFormControlNode('rect')).toBe(false);
    expect(isFormControlNode('input')).toBe(true);
  });

  it('未知类型不猜：返回 null 而不是落到 input', () => {
    expect(formControlKind('somethingNew')).toBeNull();
  });

  it('控件声明集合与枚举一致（防止声明漏项）', () => {
    for (const kind of CONTROL_KINDS) {
      expect(controlSpec(kind).kind).toBe(kind);
    }
  });

  it('声明里给出真实 HTML 标签与取值类型', () => {
    expect(controlSpec('textarea').tag).toBe('textarea');
    expect(controlSpec('select').tag).toBe('select');
    expect(controlSpec('checkbox').tag).toBe('input');
    expect(controlSpec('checkbox').valueType).toBe('boolean');
    expect(controlSpec('switch').valueType).toBe('boolean');
    expect(controlSpec('input').valueType).toBe('string');
  });

  it('掩码不写进声明：密码与否是 props 级配置，不是控件类别属性', () => {
    // 放进声明会让「声明 = 这个控件用哪个标签、什么值类型」这句话失真。
    expect(controlSpec('input')).not.toHaveProperty('masked');
  });
});

describe('formControl · 运行时文本读取', () => {
  it('有 override 时读 override，不读文档值', () => {
    const ov: NodeRuntimeOverride = { text: '运行时值' };
    expect(resolveRuntimeText('文档值', ov)).toBe('运行时值');
  });

  it('override.text 为空串是合法值（用户清空了输入框），不能回落文档', () => {
    const ov: NodeRuntimeOverride = { text: '' };
    expect(resolveRuntimeText('文档值', ov)).toBe('');
  });

  it('无 override 时读文档值', () => {
    expect(resolveRuntimeText('文档值', undefined)).toBe('文档值');
  });

  it('override 存在但无 text 字段时回落文档', () => {
    expect(resolveRuntimeText('文档值', { hidden: true })).toBe('文档值');
  });

  it('文档值为空时返回空串而非 undefined', () => {
    expect(resolveRuntimeText('', undefined)).toBe('');
  });

  it('文档值为空且无 override 时返回空串，交给 placeholder 属性去显示提示', () => {
    // 假控件时代把占位当文本画，接真控件后必须交回 HTML 的 placeholder 属性：
    // 占位混进 value 会让控件一上来就非空，且规范下 placeholder 在有 value 时永不渲染。
    expect(resolveRuntimeText(undefined, undefined)).toBe('');
  });

  it('password 控件掩码：按运行时的真实长度打点，不按掩码后的串', () => {
    // 掩码串长度会随max 截断，拿它反推长度必然错，故单独给长度。
    const ov: NodeRuntimeOverride = { text: 'abcdefghij' };
    expect(resolveRuntimeValue({ password: true }, ov)).toBe('••••••');
  });

  it('非密码 input 返回原值', () => {
    expect(resolveRuntimeValue({ password: false }, { text: 'abc' })).toBe('abc');
  });
});

describe('formControl · 运行时布尔读取', () => {
  it('override.checked 优先于文档 checked', () => {
    expect(resolveRuntimeChecked(true, { checked: false })).toBe(false);
    expect(resolveRuntimeChecked(false, { checked: true })).toBe(true);
  });

  it('无 override.checked 时读文档值', () => {
    expect(resolveRuntimeChecked(true, {})).toBe(true);
    expect(resolveRuntimeChecked(false, undefined)).toBe(false);
  });
});

describe('formControl · 写入 patch（预览零写文档）', () => {
  it('文本控件写 text 字段', () => {
    expect(buildRuntimeTextPatch('input', 'abc')).toEqual({ text: 'abc' });
  });

  it('布尔控件写 checked 而非 text', () => {
    expect(buildRuntimeTextPatch('checkbox', true)).toEqual({ checked: true });
  });

  it('多行文本原样保留换行（不能被单行钳制截断）', () => {
    expect(buildRuntimeTextPatch('textarea', 'a\nb')).toEqual({ text: 'a\nb' });
  });

  it('非表单控件返回 null，调用方据此拒绝写入', () => {
    expect(buildRuntimeTextPatch('rect', 'x')).toBeNull();
    expect(buildRuntimeTextPatch('button', 'x')).toBeNull();
  });

  it('值未变化时返回 null，避免无谓的响应式触发', () => {
    // 高频输入场景下这是性能关键：每次按键都 bump overrideTick 会让整棵画布重渲染。
    expect(buildRuntimeTextPatch('input', 'abc', { text: 'abc' })).toBeNull();
    expect(buildRuntimeTextPatch('checkbox', true, { checked: true })).toBeNull();
  });

  it('值变化时返回 patch', () => {
    expect(buildRuntimeTextPatch('input', 'abcd', { text: 'abc' })).toEqual({ text: 'abcd' });
  });
});

describe('formControl · 链接打开策略', () => {
  it('默认新标签（与真实网页 a[target=_blank] 一致）', () => {
    expect(openLinkTargetMode(undefined)).toBe('blank');
    expect(openLinkTargetMode({})).toBe('blank');
  });

  it('显式声明 modal 时走模态', () => {
    expect(openLinkTargetMode({ mode: 'modal' })).toBe('modal');
  });

  it('显式声明 blank 时走新标签', () => {
    expect(openLinkTargetMode({ mode: 'blank' })).toBe('blank');
  });

  it('非法 mode 回落到 blank 而不是 modal —— 预览态不该意外弹出 iframe', () => {
    expect(openLinkTargetMode({ mode: 'weird' })).toBe('blank');
  });
});

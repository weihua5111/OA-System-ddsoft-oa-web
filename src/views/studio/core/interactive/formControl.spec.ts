/**
 * 预览态控件能力声明 + 运行时表单值 —— 先写测试（红）。
 * 20261013-chenweihua
 *
 * 依赖：core/specific/read.ts（取值口径与DomNode 保持单一来源）
 * 被依赖：engine/dom/DomNode.vue（readonly 分支渲染真控件）、preview/index.vue（链接策略）
 * 约束：
 *   1. 纯函数、零 Vue 依赖 —— 契约要在 100% 覆盖率下可断言，且组件初始化中断风险为零。
 *   2. 运行时值只经 resolveRuntimeText 读、经 buildRuntimeTextPatch 写，
 *      两者都不碰文档，这是「预览绝不写文档」红线的唯一入口。
 */

import { describe, expect, it } from 'vitest';
import type { NodeRuntimeOverride } from '../event/actions';
import {
  CONTROL_KINDS,
  type FormControlKind,
  buildRuntimeIndexPatch,
  buildRuntimeTextPatch,
  controlSpec,
  formControlKind,
  indicesByLabels,
  isFormControlNode,
  resolveRuntimeChecked,
  resolveRuntimeIndices,
  resolveRuntimeText,
  resolveRuntimeValue,
  toggleRuntimeIndex
} from './formControl';

describe('formControl · 控件能力声明', () => {
  it('input/textarea/select 是表单控件', () => {
    expect(formControlKind('input')).toBe('input');
    expect(formControlKind('textarea')).toBe('textarea');
    expect(formControlKind('select')).toBe('select');
  });

  it('checkbox/switch 是布尔控件', () => {
    expect(formControlKind('checkbox')).toBe('checkbox');
    expect(formControlKind('radio')).toBe('radio');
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
    // checkbox 一个节点承载一组选项，可选中多项，所以是 list 而不是 boolean。
    // 20261028「多选框点一个会同时选中好几个」的根因正是这里曾用 boolean：
    // 单布尔装不下「选中了哪几项」，任一项被点亮就等于整组点亮。
    expect(controlSpec('checkbox').valueType).toBe('list');
    expect(controlSpec('switch').valueType).toBe('boolean');
    expect(controlSpec('input').valueType).toBe('text');
  });

  it('级联/树选/上传/穿梭框登记了 kind —— 没登记就没有真控件', () => {
    // 这四类在 capabilities.ts 里早就声明了 formControl 能力，但没进本表；
    // 结果 isLiveXxx 查不到种类、模板又没 `&& !readonly` 守卫，预览态仍是静态 div：
    // 表现是「点了没反应、也不报错」。这条断言把「能力声明 = 已登记」钉住。
    expect(formControlKind('cascader')).toBe('cascader');
    expect(formControlKind('treeSelect')).toBe('treeSelect');
    expect(formControlKind('upload')).toBe('upload');
    expect(formControlKind('transfer')).toBe('transfer');
  });

  it('级联与树选退化成原生 select，穿梭框与评分用 div 承载', () => {
    expect(controlSpec('cascader').tag).toBe('select');
    expect(controlSpec('treeSelect').tag).toBe('select');
    expect(controlSpec('upload').tag).toBe('input');
    expect(controlSpec('transfer').tag).toBe('div');
    expect(controlSpec('transfer').valueType).toBe('list');
    // rate 是星星按钮组，不是 input[type=range]（range 轨道被 CSS 收成 4px 细线 = 看不见）
    expect(controlSpec('rate').tag).toBe('div');
  });

  it('radio 用索引而不是布尔 —— 一个节点代表一组单选项', () => {
    expect(controlSpec('radio').valueType).toBe('index');
  });

  it('radio 写索引到 text 字段', () => {
    expect(buildRuntimeTextPatch('radio', '2')).toEqual({ text: '2' });
    // 同值不重复写：点已选中的那一项不应产生任何写入
    expect(buildRuntimeTextPatch('radio', '2', { text: '2' })).toBeNull();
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
    expect(buildRuntimeTextPatch('switch', true)).toEqual({ checked: true });
  });

  it('list 型拒绝单值写入：装不下「选了哪几项」就必须显式失败', () => {
    // 这里返回 null 而不是静默写 checked，是 20261028 多选框 bug 的防回归闸门 ——
    // 一旦有人把 checkbox 写回 boolean 口径，下面的 resolveRuntimeIndices 用例会连带失效。
    expect(buildRuntimeTextPatch('checkbox', true)).toBeNull();
    expect(buildRuntimeTextPatch('transfer', true)).toBeNull();
  });

  it('多行文本原样保留换行（不能被单行钳制截断）', () => {
    expect(buildRuntimeTextPatch('textarea', 'a\nb')).toEqual({ text: 'a\nb' });
  });

  it('非表单控件返回 null，调用方据此拒绝写入', () => {
    // 负向用例故意传入表单控件联合之外的组件类型；运行时函数按非表单分支返回 null
    expect(buildRuntimeTextPatch('rect' as unknown as FormControlKind, 'x')).toBeNull();
    expect(buildRuntimeTextPatch('button' as unknown as FormControlKind, 'x')).toBeNull();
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

describe('formControl · 列表型运行时值（多选框组 / 穿梭框）', () => {
  it('未交互过时用文档态换算下标，保证没点过的预览与设计稿一致', () => {
    expect(resolveRuntimeIndices(4, [false, true, false, true], undefined)).toEqual([1, 3]);
  });

  it('空串是合法值（＝一项都没选），不能回落文档勾选项', () => {
    // 这条是「取消最后一项后重新点亮」的防回归：用 `|| ` 判空会在这里出错。
    expect(resolveRuntimeIndices(3, [true, true, false], { text: '' })).toEqual([]);
  });

  it('override 里的下标乱序、脏片段、越界都要收敛成升序合法集合', () => {
    // 越界剔除：选项被删过之后残留下标不该误亮别的项。
    expect(resolveRuntimeIndices(5, [], { text: '3,1,x,,9,-2,3' })).toEqual([1, 3]);
  });

  it('取反下标保持升序，重复点不产生副作用', () => {
    expect(toggleRuntimeIndex([0, 2], 1)).toEqual([0, 1, 2]);
    expect(toggleRuntimeIndex([0, 1, 2], 1)).toEqual([0, 2]);
  });

  it('列表型写回 text，未变化返回 null', () => {
    expect(buildRuntimeIndexPatch('checkbox', [1, 3])).toEqual({ text: '1,3' });
    expect(buildRuntimeIndexPatch('checkbox', [1, 3], { text: '1,3' })).toBeNull();
    // 非列表型不接受这份口径
    expect(buildRuntimeIndexPatch('input', [1])).toBeNull();
  });

  it('穿梭框按标签回落下标：改名后匹配不到的标签被忽略而不是错位', () => {
    expect(indicesByLabels(['甲', '乙', '丙'], ['乙'])).toEqual([1]);
    expect(indicesByLabels(['甲', '乙'], ['丁'])).toEqual([]);
  });
});

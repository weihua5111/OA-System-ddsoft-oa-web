import { describe, expect, it } from 'vitest';
import { hasNativeFormControl } from './nativeControl';

/**
 * 20261013-chenweihua
 * 回归用例：预览态 pointerdown 无条件 preventDefault 会让 input 拿不到焦点，
 * 表现为「点输入框打不进字」。这里锁住「哪些 target 必须让给浏览器默认行为」。
 */

/** 造一个带祖先链的假 DOM：只需 tagName / isContentEditable / parentElement 三个字段。 */
function fakeChain(...tags: (string | null)[]): EventTarget {
  const nodes: Record<string, unknown>[] = tags.map(t => ({
    tagName: t ?? undefined,
    isContentEditable: false,
    parentElement: null
  }));
  for (let i = 0; i < nodes.length - 1; i += 1) nodes[i].parentElement = nodes[i + 1];
  // 假 DOM 只实现 hasNativeFormControl 读取的字段，与 EventTarget 无结构重叠，边界处双重断言
  return nodes[0] as unknown as EventTarget;
}

describe('hasNativeFormControl —— 预览态指针事件是否要让给浏览器', () => {
  it('input 自身命中：让给浏览器（否则无法聚焦）', () => {
    expect(hasNativeFormControl(fakeChain('INPUT'))).toBe(true);
  });

  it('textarea / select / button：同样让给浏览器', () => {
    expect(hasNativeFormControl(fakeChain('TEXTAREA'))).toBe(true);
    expect(hasNativeFormControl(fakeChain('SELECT'))).toBe(true);
    expect(hasNativeFormControl(fakeChain('BUTTON'))).toBe(true);
  });

  it('标签大小写不敏感（DOM tagName 在 HTML 文档里是大写）', () => {
    expect(hasNativeFormControl(fakeChain('input'))).toBe(true);
    expect(hasNativeFormControl(fakeChain('Input'))).toBe(true);
  });

  it('🔴 业务组件子树：target 是内层 wrapper，祖先链上有 input 才算命中', () => {
    // 这就是真实故障的形态：biz-loginPage 里 naive-ui 的 n-input，
    // 事件 target 可能是 wrapper 而非控件本身。
    expect(hasNativeFormControl(fakeChain('SPAN', 'DIV', 'INPUT'))).toBe(true);
    expect(hasNativeFormControl(fakeChain('I', 'DIV', 'DIV', 'TEXTAREA'))).toBe(true);
  });

  it('contenteditable 区域：让给浏览器（可编辑文本节点）', () => {
    const el = { tagName: 'DIV', isContentEditable: true, parentElement: null } as unknown as EventTarget;
    expect(hasNativeFormControl(el)).toBe(true);
  });

  it('contenteditable 在祖先上：也让给浏览器', () => {
    const deep = { tagName: 'SPAN', isContentEditable: false, parentElement: null } as unknown as EventTarget;
    const host = { tagName: 'DIV', isContentEditable: true, parentElement: null } as unknown as EventTarget;
    (deep as unknown as { parentElement: unknown }).parentElement = host;
    expect(hasNativeFormControl(deep)).toBe(true);
  });

  it('普通画布节点（div/span/img/text）：不让，仍走原型点击', () => {
    expect(hasNativeFormControl(fakeChain('DIV', 'SPAN'))).toBe(false);
    expect(hasNativeFormControl(fakeChain('IMG'))).toBe(false);
    expect(hasNativeFormControl(fakeChain('P', 'SECTION', 'DIV'))).toBe(false);
  });

  it('a[href] 不算：链接点击要留给 resolveButtonLinkJump 跳转', () => {
    // 放进来会让链接点击被静默吞掉 —— 跳转与聚焦是两件事
    expect(hasNativeFormControl(fakeChain('A'))).toBe(false);
  });

  it('target 为 null / 非元素：不误判为命中', () => {
    expect(hasNativeFormControl(null)).toBe(false);
    expect(hasNativeFormControl({} as EventTarget)).toBe(false);
  });

  it('祖先链超过 12 层：停止上溯，不死循环也不误判', () => {
    const deep = Array.from({ length: 40 }, () => 'SPAN');
    expect(hasNativeFormControl(fakeChain(...deep))).toBe(false);
    // 控件在第 11 层（上限内）仍须命中
    const shallow = [...Array.from({ length: 10 }, () => 'SPAN'), 'INPUT'];
    expect(hasNativeFormControl(fakeChain(...shallow))).toBe(true);
  });

  it('自引用祖先链（异常 DOM）：不挂死', () => {
    const a: Record<string, unknown> = { tagName: 'SPAN', isContentEditable: false };
    a.parentElement = a;
    expect(hasNativeFormControl(a as unknown as EventTarget)).toBe(false);
  });
});

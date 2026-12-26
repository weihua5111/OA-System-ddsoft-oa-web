/**
 * safeClone 的单测
 *
 * 2026-10-10 chenweihua
 * 这里守一件线上报错暴露的事：
 *   `structuredClone` 遇到 Vue 响应式代理（Proxy）必抛
 *   `DataCloneError: [object Object] could not be cloned`。
 *   而 `ref([...]).value` / `reactive({...})` 恰恰都是 Proxy，
 *   所以「把响应式数据 clone 一份写回 store」这个再普通不过的写法，
 *   一旦在 mounted / 事件回调里执行就会炸（报错阶段显示为 mounted hook）。
 *
 * 本文件把这套语义钉死，防止有人figure「原生 API 更快」再换回 structuredClone。
 */

import { computed, isProxy, reactive, ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { deepToRaw, toRawRows } from './safeClone';

describe('deepToRaw', () => {
  it('剥掉 ref 外壳并把整棵响应式树还原成纯对象', () => {
    const source = ref({ apps: [{ id: 'a1', nested: { deep: 1 } }] });
    // deepToRaw 运行时会剥掉 Ref 外壳，但泛型签名按入参原样返回，测试侧按实际纯对象形状收窄
    const out = deepToRaw(source) as unknown as { apps: { id: string; nested: { deep: number } }[] };

    expect(isProxy(out)).toBe(false);
    expect(isProxy(out.apps)).toBe(false);
    expect(isProxy(out.apps[0])).toBe(false);
    expect(isProxy(out.apps[0].nested)).toBe(false);
    // 不丢数据
    expect(JSON.parse(JSON.stringify(out))).toEqual({ apps: [{ id: 'a1', nested: { deep: 1 } }] });
  });

  it('直接吃 reactive 对象 / computed 也成立', () => {
    const r = reactive({ a: { b: 1 } });
    expect(isProxy(deepToRaw(r))).toBe(false);

    const c = computed(() => [{ id: 'x' }]);
    const outC = deepToRaw(c);
    expect(isProxy(outC)).toBe(false);
    expect(outC).toEqual([{ id: 'x' }]);
  });

  it('输出与源完全隔离：改输出不会回写响应式数据', () => {
    const source = ref([{ id: '1', color: { h: 1 } }]);
    // 同上：运行时已剥壳为纯数组，泛型签名未表达 Ref 解包，测试侧显式收窄
    const out = deepToRaw(source) as unknown as { id: string; color: { h: number } }[];

    out[0].color.h = 999;
    out.push({ id: '2', color: { h: 0 } });

    expect(source.value[0].color.h).toBe(1);
    expect(source.value).toHaveLength(1);
  });

  it('Date 保持 Date 实例（不被降级成空对象）', () => {
    const d = new Date('2026-10-10T00:00:00.000Z');
    const out = deepToRaw({ at: d });
    expect(out.at).toBeInstanceOf(Date);
    expect(out.at.getTime()).toBe(d.getTime());
  });

  it('原始值 / null / undefined / 函数原样穿过，不抛', () => {
    expect(deepToRaw(null)).toBeNull();
    expect(deepToRaw(undefined)).toBeUndefined();
    expect(deepToRaw(0)).toBe(0);
    expect(deepToRaw('')).toBe('');
    expect(deepToRaw(false)).toBe(false);

    const fn = () => 1;
    expect(deepToRaw({ fn }).fn).toBe(fn);
  });

  it('空数组 / 空对象不报错', () => {
    expect(deepToRaw([])).toEqual([]);
    expect(deepToRaw({})).toEqual({});
  });

  it('对照组：原生 structuredClone 在响应式数据上必抛 DataCloneError', () => {
    // 若这条哪天不再抛了（浏览器/引擎语义变更），说明本工具的前提变了，需要重新评估
    const source = ref([{ id: '1' }]);
    expect(() => structuredClone(source.value)).toThrow();
    expect(() => structuredClone(reactive({ id: '1' }))).toThrow();
  });
});

describe('toRawRows', () => {
  it('一维扁平行数组：剥壳 + 浅拷，输出非 Proxy', () => {
    const rows = ref([{ id: 'f1', columnId: '1' }]);
    const out = toRawRows(rows.value);

    expect(isProxy(out)).toBe(false);
    expect(isProxy(out[0])).toBe(false);
    expect(out).toEqual([{ id: 'f1', columnId: '1' }]);
  });

  it('结构隔离：push 输出不影响源数组', () => {
    const rows = ref([{ id: 'f1' }]);
    const out = toRawRows(rows.value);
    out.push({ id: 'f2' });
    expect(rows.value).toHaveLength(1);
  });

  it('空数组安全', () => {
    expect(toRawRows([])).toEqual([]);
  });
});

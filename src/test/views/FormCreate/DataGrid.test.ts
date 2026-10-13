/**
 * 20261013-chenweihua: DataGrid / VersionSwitch 组件测试
 *
 * 🔴 锁的是三个真实契约：
 *   ① 列必须**从返回行的 key 推导**，不能由前端维护字段清单
 *      （F7.2 明确「裁剪是服务端的数据契约，不是前端的责任」）；
 *   ② 审计列/id 默认隐藏，但列并集不能只看第一行
 *      （后端按 lifecycle 裁剪后不同版本的列数不同）；
 *   ③ partial=true 必须显式提示，否则用户会把「少查了」当成「数据就这么少」。
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { h } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import DataGrid from '@/views/FormCreate/data/components/DataGrid.vue';
import VersionSwitch from '@/views/FormCreate/data/components/VersionSwitch.vue';

/**
 * 🔴 必须 vi.mock('naive-ui')：组件里显式 import 了真实构造器，
 *   global.stubs 匹配不到（见 FieldAssociateDialog.test.ts 的说明）。
 */
vi.mock('naive-ui', () => {
  const NDataTable = {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'pagination', 'sorter', 'rowKey', 'size', 'remote', 'virtualScroll'],
    setup(props: any) {
      return () =>
        h(
          'div',
          {
            class: 'n-data-table',
            // 列 key 序列化成 data 属性，便于断言「推导出了哪些列」
            'data-cols': JSON.stringify((props.columns ?? []).map((c: any) => c.key)),
            'data-rows': String((props.data ?? []).length),
            'data-partial-pagination': String(props.pagination !== false)
          },
          [
            ...(props.data ?? []).map((row: any, i: number) =>
              h('div', { class: 'n-row', 'data-row-index': i }, JSON.stringify(row))
            )
          ]
        );
    }
  };
  const NSpin = {
    name: 'NSpin',
    props: ['show', 'size'],
    setup(_props: any, { slots }: any) {
      return () => h('div', { class: 'n-spin' }, slots.default?.());
    }
  };
  const NEmpty = {
    name: 'NEmpty',
    props: ['description', 'size'],
    setup(props: any) {
      return () => h('div', { class: 'n-empty' }, props.description ?? '');
    }
  };
  const NSelect = {
    name: 'NSelect',
    props: ['value', 'options', 'loading', 'disabled', 'size'],
    emits: ['update:value'],
    setup(props: any, { emit }: any) {
      // 🔴 渲染成真<select> 而不是只渲染 options：
      //   「选全部版本后 modelValue 变 null」这条只能靠真实交互触发，
      //   只渲染 options 的话点击路径根本不存在，测试就成了摆设。
      return () =>
        h('div', { class: 'n-select', 'data-value': String(props.value ?? '') }, [
          h(
            'select',
            {
              class: 'n-select__inner',
              disabled: props.disabled === true,
              onChange: (e: Event) => emit('update:value', Number((e.target as HTMLSelectElement).value))
            },
            (props.options ?? []).map((opt: any) => h('option', { value: String(opt.value) }, opt.label))
          )
        ]);
    }
  };
  return { NDataTable, NSpin, NEmpty, NSelect };
});

function renderGrid(props: Record<string, unknown> = {}) {
  return mount(DataGrid, {
    props: {
      rows: [],
      total: 100,
      page: 1,
      pageSize: 20,
      ...props
    }
  });
}

describe('DataGrid —— 列从返回行的 key 推导（FE8.2 / F7.2）', () => {
  it('① 列由数据推导，不是前端固定清单', () => {
    const w = renderGrid({
      rows: [
        { id: '1', form_key: 'fd_6', f_Fabc: '备注值', biz_key: 'standalone:a', create_time: '2026-10-01 10:00:00' },
        { id: '2', form_key: 'fd_6', f_Fabc: '另一条', biz_key: 'standalone:b', create_time: '2026-10-02 10:00:00' }
      ]
    });
    const cols = JSON.parse(w.find('.n-data-table').attributes('data-cols')!);

    // 业务列 + 有意义的系统列都在
    expect(cols).toContain('f_Fabc');
    expect(cols).toContain('biz_key');
    expect(cols).toContain('form_key');
    // 🔴 审计列与 id 默认隐藏：它们会把业务列挤出视野
    expect(cols).not.toContain('id');
    expect(cols).not.toContain('create_time');
  });

  it('①b 列取所有行的并集，不只看第一行', () => {
    // 🔴 后端按 lifecycle 裁剪字段后，不同版本/不同表单的列数可能不同。
    //    只看第一行会漏列，用户以为某个字段没数据。
    const w = renderGrid({
      rows: [
        { id: '1', f_A: 'x' },
        { id: '2', f_B: 'y' }
      ]
    });
    const cols = JSON.parse(w.find('.n-data-table').attributes('data-cols')!);
    expect(cols).toContain('f_A');
    expect(cols).toContain('f_B');
  });

  it('② total 为 null 时不渲染分页（避免显示「共 0 条」的假空态）', () => {
    const w = renderGrid({ total: null, rows: [] });
    expect(w.find('.n-data-table').attributes('data-partial-pagination')).toBe('false');
  });

  it('②b total 有值时渲染分页', () => {
    const w = renderGrid({ total: 1234, rows: [] });
    expect(w.find('.n-data-table').attributes('data-partial-pagination')).toBe('true');
  });
});

describe('DataGrid —— partial 必须显式提示', () => {
  it('③ partial=true 时页面出现「结果不完整」提示', () => {
    // 🔴 partial 时 total 偏小、部分列可能缺失。
    // 不提示的话用户会把「少查了某个版本」误当成「数据就这么少」。
    const w = renderGrid({ partial: true, total: 50, rows: [{ id: '1', f_A: 'x' }] });
    expect(w.text()).toContain('结果不完整');
  });

  it('③b partial=false 时不出现该提示', () => {
    const w = renderGrid({ partial: false, total: 50, rows: [{ id: '1', f_A: 'x' }] });
    expect(w.text()).not.toContain('结果不完整');
  });
});

describe('VersionSwitch —— 版本切换（FE8.3）', () => {
  it('④ 多版本时提供「全部版本」选项（哨兵值 0）', () => {
    const w = mount(VersionSwitch, { props: { versions: [1, 2, 3], modelValue: 1 } });
    const options = w.findAll('option');
    const labels = options.map(o => o.text());
    expect(labels).toContain('V1');
    expect(labels).toContain('V2');
    expect(labels).toContain('全部版本');
    // 🔴 哨兵值必须是 0：真实版本号从 1 起，0 不可能与真实版本冲突
    expect(options[0].attributes('value')).toBe('0');
  });

  it('④b 只有一个版本时不提供「全部版本」（单版本下没意义，纯噪音）', () => {
    const w = mount(VersionSwitch, { props: { versions: [1], modelValue: 1 } });
    expect(w.findAll('option').map(o => o.text())).toEqual(['V1']);
  });

  it('⑤ 选中「全部版本」⇒ modelValue 置 null 且发 all-versions', async () => {
    const w = mount(VersionSwitch, { props: { versions: [1, 2], modelValue: 1 } });

    await w.find('.n-select__inner').setValue('0');

    // 🔴 必须是 null 而不是 0/999：父组件用「null = 不限定版本」
    //    来决定走 /query/list 还是 /query/cross-version。
    //    若回传 0，后端会拿版本 0 去查表，得到空结果且无任何提示。
    const emitted = w.emitted('update:modelValue');
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual([null]);
    expect(w.emitted('allVersions')).toBeTruthy();
  });

  it('⑤b 选中具体版本 ⇒ 回传该版本号且不发 all-versions', async () => {
    const w = mount(VersionSwitch, { props: { versions: [1, 2, 3], modelValue: 1 } });

    await w.find('.n-select__inner').setValue('2');

    expect(w.emitted('update:modelValue')![0]).toEqual([2]);
    expect(w.emitted('allVersions')).toBeFalsy();
  });

  it('⑤c 版本列表为空时禁用（没有可选版本就别让用户点）', () => {
    const w = mount(VersionSwitch, { props: { versions: [], modelValue: null, disabled: true } });
    expect(w.find('.n-select__inner').attributes('disabled')).toBeDefined();
  });
});

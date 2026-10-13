/**
 * 20261013-chenweihua: 物理表同步状态提示组件 —— 四态渲染测试
 *
 * 🔴 本文件最重要的断言在「失败态」：
 *   失败文案必须包含「表单内容已保存成功」与「不会丢失」。
 *   只显示「失败」二字会让用户以为表单没保存、去重新填一遍数据，
 *   这就是 E13 事故的真实代价 —— 所以把它固化成测试。
 *
 * @author chenweihua
 * @date 2026-10-13
 */
import { h } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import TableSyncNotice from '@/views/FormCreate/component/TableSyncNotice.vue';
import type { TableSyncStatus, TableSyncStatusInfo } from '@/types/api/formdata';

/**
 * element-plus 组件的最小 stub
 *
 *🔴 为什么必须 stub：本项目的 element-plus 通过 deferredBootstrap 懒加载全量包，
 *   测试环境里 ElAlert/ElButton/ElIcon 都没有注册，
 *   表现是「组件没报错，但 title/default 插槽内容全部丢失」
 *   —— w.text() 拿不到任何文案，测试会以难以理解的方式失败。
 *
 *   stub 只保留与断言有关的语义：
 *   - ElAlert: title 属性渲染出来 + 渲染 default 插槽
 *   - ElButton: 渲染成真实 <button> 并透传 click
 *   - ElIcon: 渲染 <i>
 */
const stubs = {
  ElAlert: {
    props: ['type', 'title', 'closable', 'showIcon'],
    emits: ['close'],
    // close 事件在stub 里声明但不需要真正触发，故不接emit 参数
    setup(props: any, { slots }: any) {
      return () =>
        h('div', { class: ['stub-alert', `stub-alert--${props.type}`], 'data-type': props.type }, [
          // title 可能是 prop 也可能是插槽，两种都渲染
          props.title ? h('div', { class: 'stub-alert__title' }, props.title) : null,
          slots.title ? h('div', { class: 'stub-alert__title-slot' }, slots.title()) : null,
          slots.default ? h('div', { class: 'stub-alert__default' }, slots.default()) : null
        ]);
    }
  },
  ElButton: {
    emits: ['click'],
    setup(_props: any, { slots, emit }: any) {
      return () => h('button', { onClick: () => emit('click') }, slots.default?.());
    }
  },
  ElIcon: {
    setup(_props: any, { slots }: any) {
      return () => h('i', { class: 'stub-icon' }, slots.default?.());
    }
  }
};

function makeInfo(over: Partial<TableSyncStatusInfo> = {}): TableSyncStatusInfo {
  return {
    formKey: 'fd_6',
    formVersion: 1,
    tableName: 'fe_frm_fd_6_v1',
    status: 'SUCCESS',
    errorMessage: null,
    totalFields: 22,
    addedFields: 6,
    retiredFields: 0,
    totalColumns: 16,
    recordCount: 0,
    updateTime: '2026-10-13 12:00:00',
    ...over
  };
}

function render(status: TableSyncStatus | null, detail: TableSyncStatusInfo | null) {
  return mount(TableSyncNotice, { props: { status, detail }, global: { stubs } });
}

describe('TableSyncNotice —— 四态渲染', () => {
  it('① PENDING：显示「正在新建物理表」且不显示表名（还没建好）', () => {
    const w = render('PENDING', makeInfo({ status: 'PENDING', tableName: null }));
    const text = w.text();
    expect(text).toContain('表单已保存');
    expect(text).toContain('正在新建物理表');
    // tableName 为 null 时用占位符 '…'，不能显示 "null"
    expect(text).not.toContain('null');
    expect(text).toContain('…');
  });

  it('② SYNCING：显示已知的表名', () => {
    const w = render('SYNCING', makeInfo({ status: 'SYNCING', tableName: 'fe_frm_fd_6_v1' }));
    expect(w.text()).toContain('fe_frm_fd_6_v1');
    expect(w.text()).toContain('正在新建物理表');
  });

  it('③ SUCCESS：显示成功标题、表名与统计', () => {
    const w = render('SUCCESS', makeInfo());
    const text = w.text();
    expect(text).toContain('物理表创建成功');
    expect(text).toContain('fe_frm_fd_6_v1');
    expect(text).toContain('字段 22 个');
    expect(text).toContain('新增 6 列');
  });

  it('③b SUCCESS 且 addedFields=0 时不显示「新增 0 列」（避免噪音）', () => {
    const w = render('SUCCESS', makeInfo({ addedFields: 0 }));
    expect(w.text()).not.toContain('新增 0 列');
  });

  it('③c SUCCESS 且 retiredFields>0 时提示历史数据保留', () => {
    const w = render('SUCCESS', makeInfo({ addedFields: 0, retiredFields: 3 }));
    const text = w.text();
    expect(text).toContain('退役 3 列');
    expect(text).toContain('历史数据保留');
  });

  it('③d 统计字段为 null 时不显示 "null" 字样', () => {
    const w = render('SUCCESS', makeInfo({ totalFields: null, addedFields: null, retiredFields: null }));
    expect(w.text()).not.toContain('null');
  });

  it('④ FAILED：🔴 必须包含「表单内容已保存成功」与「不会丢失」', () => {
    // 完全按后端 TableSyncStatusVO 的真实文案格式构造
    const msg =
      '物理表同步失败：relation "fe_frm_fd_6_v1" already exists。' +
      '表单内容已保存成功，不受影响。已存数据会自动降级存入兜底列，不会丢失。';
    const w = render('FAILED', makeInfo({ status: 'FAILED', errorMessage: msg }));
    const text = w.text();

    expect(text).toContain('物理表同步失败');
    // 🔴 两条硬性要求，缺一即为不合格
    expect(text).toContain('表单内容已保存成功');
    expect(text).toContain('不会丢失');
    // 原样展示根因，便于用户/管理员定位
    expect(text).toContain('already exists');
  });

  it('④b FAILED 但后端没给 errorMessage 时有兜底文案，不是空白', () => {
    const w = render('FAILED', makeInfo({ status: 'FAILED', errorMessage: null }));
    expect(w.text()).toContain('物理表同步失败');
    expect(w.text()).toContain('未知原因');
  });

  it('④c FAILED 点击「重新同步」触发 retry 事件', async () => {
    const w = render('FAILED', makeInfo({ status: 'FAILED', errorMessage: 'x' }));
    await w.find('button').trigger('click');
    expect(w.emitted('retry')).toBeTruthy();
  });

  it('⑤ NOT_REQUIRED 不渲染任何内容（无错误就无噪音）', () => {
    const w = render('NOT_REQUIRED', makeInfo({ status: 'NOT_REQUIRED' }));
    expect(w.find('.table-sync-notice').exists()).toBe(false);
    expect(w.text()).toBe('');
  });

  it('⑥ status=null（尚未轮询到）不渲染', () => {
    const w = render(null, null);
    expect(w.find('.table-sync-notice').exists()).toBe(false);
  });

  it('⑦ 进行中时带 aria-live，保证读屏用户能感知状态变化', () => {
    const w = render('SYNCING', makeInfo({ status: 'SYNCING' }));
    expect(w.find('[aria-live="polite"]').exists()).toBe(true);
  });
});

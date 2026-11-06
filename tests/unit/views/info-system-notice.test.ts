/**
 * 信息平台 - 公告管理页（views/info/system/notice.vue）行为测试
 *
 * 钉住本页的三条口径，而不是「组件能挂载」：
 * 1) 全员公告（targetUserId 空）的「已读」列显示人数，个人消息才显示该人的已读/未读；
 * 2) 后端数值以字符串下发（readCount='3'、total='42'），显示前要 Number()；
 * 3) 类型出现域外值时显示原值，不用「未知」把异常吞掉（禁止占位词）。
 *
 * naive-ui 整体替身：被测页在 render 函数里直接 h(NTag)/h(NPopconfirm)，
 * 用替身组件才能让这些 render 产出的节点进入可断言的 DOM。
 */
import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pageMock, publishMock, revokeMock, userSelectMock, messageMock, hasRoleMock, rows } = vi.hoisted(() => {
  const rowsValue = [
    {
      id: '9001',
      type: 'notice',
      title: '全员公告A',
      content: '内容A',
      targetUserId: '',
      targetUserName: null,
      readCount: '3',
      isRead: '0',
      createTime: '2026-11-06 10:00:00'
    },
    {
      id: '9002',
      type: 'reply',
      title: '个人消息B',
      content: '内容B',
      targetUserId: '1001',
      targetUserName: '张三',
      readCount: '0',
      isRead: '1',
      createTime: '2026-11-06 11:00:00'
    },
    {
      id: '9003',
      type: 'mystery',
      title: '个人消息C',
      content: '内容C',
      targetUserId: '1002',
      targetUserName: '',
      readCount: '0',
      isRead: '0',
      createTime: '2026-11-06 12:00:00'
    }
  ];
  return {
    rows: rowsValue,
    pageMock: vi.fn(),
    publishMock: vi.fn(),
    revokeMock: vi.fn(),
    userSelectMock: vi.fn(),
    messageMock: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
    hasRoleMock: vi.fn(() => true)
  };
});

vi.mock('@/service/api/info/interaction', () => ({
  fetchInfoNoticePage: pageMock,
  saveInfoNoticePublish: publishMock,
  saveInfoNoticeRevoke: revokeMock
}));

vi.mock('@/service/api/system/user', () => ({
  fetchGetUserSelect: userSelectMock
}));

vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({ hasRole: hasRoleMock })
}));

vi.mock('naive-ui', async () => {
  const { h } = await import('vue');

  const passSlots = (_props: unknown, slots: Record<string, (() => unknown) | undefined>) =>
    (slots.default ? [slots.default()] : []) as never;

  const renderCell = (col: { key?: string; render?: (row: never, index: number) => unknown }, row: never) => {
    if (typeof col.render === 'function') return col.render(row, 0) as never;
    return String(row?.[col.key as string] ?? '');
  };

  return {
    useMessage: () => messageMock,
    NButton: {
      name: 'NButton',
      props: ['type', 'ghost', 'loading', 'quaternary', 'size'],
      setup:
        (_props: unknown, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
        () =>
          h('button', passSlots(_props, slots))
    },
    NTag: {
      name: 'NTag',
      props: ['type', 'size', 'bordered'],
      setup:
        (_props: unknown, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
        () =>
          h('span', { class: 'stub-tag' }, passSlots(_props, slots))
    },
    NSpace: {
      name: 'NSpace',
      props: ['align', 'size'],
      setup:
        (_props: unknown, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
        () =>
          h('div', passSlots(_props, slots))
    },
    NInput: {
      name: 'NInput',
      props: ['value', 'type', 'placeholder', 'maxlength', 'showCount', 'autosize', 'clearable'],
      emits: ['update:value'],
      setup:
        (
          props: { value?: string },
          { emit, attrs }: { emit: (e: string, v: string) => void; attrs: Record<string, unknown> }
        ) =>
        () =>
          h('input', {
            ...attrs,
            value: props.value ?? '',
            onInput: (e: Event) => emit('update:value', (e.target as HTMLInputElement).value)
          })
    },
    NSelect: {
      name: 'NSelect',
      props: ['value', 'options', 'placeholder', 'clearable', 'filterable'],
      setup: () => () => h('div', { class: 'stub-select' })
    },
    NRadio: {
      name: 'NRadio',
      props: ['value'],
      setup:
        (_props: unknown, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
        () =>
          h('label', passSlots(_props, slots))
    },
    NRadioGroup: {
      name: 'NRadioGroup',
      props: ['value'],
      emits: ['update:value'],
      setup:
        (_props: unknown, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
        () =>
          h('div', { class: 'stub-radio-group' }, passSlots(_props, slots))
    },
    NModal: {
      name: 'NModal',
      props: ['show', 'preset', 'title'],
      emits: ['update:show'],
      setup:
        (props: { show?: boolean }, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
        () =>
          props.show ? h('div', { class: 'stub-modal' }, [slots.default?.(), slots.footer?.()]) : null
    },
    NPopconfirm: {
      name: 'NPopconfirm',
      props: ['onPositiveClick'],
      setup:
        (props: { onPositiveClick?: () => void }, { slots }: { slots: Record<string, (() => unknown) | undefined> }) =>
        () =>
          h('button', { class: 'stub-popconfirm', onClick: () => props.onPositiveClick?.() }, slots.trigger?.())
    },
    NDataTable: {
      name: 'NDataTable',
      props: ['columns', 'data', 'pagination', 'remote', 'loading'],
      emits: ['update:page', 'update:page-size'],
      setup: (props: { columns?: never[]; data?: never[]; pagination?: { itemCount?: number } }) => () =>
        h('div', { class: 'stub-table' }, [
          h('div', { class: 'stub-total' }, String(props.pagination?.itemCount ?? '')),
          ...(props.data ?? []).map((row, ri) =>
            h(
              'div',
              { class: 'stub-row', key: ri },
              (props.columns ?? []).map((col, ci) => h('div', { class: 'stub-cell', key: ci }, [renderCell(col, row)]))
            )
          )
        ])
    }
  };
});

/** 替身输入框用 update:value 上抛（与页面里 :value + @update:value 的写法一致） */
async function typeInput(input: { vm: { $emit: (e: string, v: string) => void } }, text: string) {
  input.vm.$emit('update:value', text);
  await nextTick();
}

/** 取某一行的全部单元格文本 */
function rowCells(wrapper: ReturnType<typeof mount>, index: number): string[] {
  return wrapper
    .findAll('.stub-row')
    [index].findAll('.stub-cell')
    .map(c => c.text());
}

async function mountPage() {
  const { default: NoticePage } = await import('@/views/info/system/notice.vue');
  return mount(NoticePage);
}

/** 等一次微任务队列 + 一次渲染刷新，让 onMounted 里的异步取数落到 DOM */
async function flushPending() {
  await Promise.resolve();
  await nextTick();
}

beforeEach(() => {
  vi.clearAllMocks();
  hasRoleMock.mockReturnValue(true);
  pageMock.mockResolvedValue({ data: { list: rows, total: '42' }, error: null });
  publishMock.mockResolvedValue({ error: null });
  revokeMock.mockResolvedValue({ error: null });
  userSelectMock.mockResolvedValue({ data: [{ userId: 1001, nickName: '张三', userName: 'zhangsan' }], error: null });
});

describe('公告管理页 - 列表', () => {
  it('挂载即按默认分页拉取，且不带空筛选', async () => {
    await mountPage();
    await flushPending();
    expect(pageMock).toHaveBeenCalledTimes(1);
    expect(pageMock.mock.calls[0][0]).toEqual({ pageNo: 1, pageSize: 20, scope: undefined, keyword: undefined });
  });

  it('total 以字符串下发时转成数字给分页', async () => {
    const wrapper = await mountPage();
    await flushPending();
    expect(wrapper.find('.stub-total').text()).toBe('42');
  });

  it('全员公告显示已读人数，个人消息显示已读/未读', async () => {
    const wrapper = await mountPage();
    await flushPending();
    expect(rowCells(wrapper, 0)[3]).toBe('3 人已读');
    expect(rowCells(wrapper, 1)[3]).toBe('已读');
    expect(rowCells(wrapper, 2)[3]).toBe('未读');
  });

  it('接收范围：空 targetUserId 是全员公告，有姓名显示姓名，无姓名显示账号ID', async () => {
    const wrapper = await mountPage();
    await flushPending();
    expect(rowCells(wrapper, 0)[2]).toBe('全员公告');
    expect(rowCells(wrapper, 1)[2]).toBe('张三');
    expect(rowCells(wrapper, 2)[2]).toBe('1002');
  });

  it('类型只认后端会写入的三种，域外值原样显示而不是「未知」', async () => {
    const wrapper = await mountPage();
    await flushPending();
    expect(rowCells(wrapper, 0)[1]).toBe('公告');
    expect(rowCells(wrapper, 1)[1]).toBe('回复提醒');
    expect(rowCells(wrapper, 2)[1]).toBe('mystery');
    expect(wrapper.text()).not.toContain('未知');
  });

  it('非管理员不渲染撤回列与发布按钮', async () => {
    hasRoleMock.mockReturnValue(false);
    const wrapper = await mountPage();
    await flushPending();
    expect(wrapper.findAll('.stub-row')[0].findAll('.stub-cell')).toHaveLength(5);
    expect(wrapper.text()).not.toContain('发布公告');
  });

  it('列表接口报错时提示真实错误信息，不静默留空表', async () => {
    pageMock.mockResolvedValue({ data: null, error: { message: '公告分页查询失败' } });
    await mountPage();
    await flushPending();
    expect(messageMock.error).toHaveBeenCalledWith('公告分页查询失败');
  });
});

describe('公告管理页 - 筛选', () => {
  it('查询时回到第一页并带上 trim 后的关键字与范围', async () => {
    const wrapper = await mountPage();
    await flushPending();
    await typeInput(wrapper.findAllComponents({ name: 'NInput' })[0], '  升级  ');
    wrapper.findAllComponents({ name: 'NSelect' })[0].vm.$emit('update:value', 'broadcast');
    await nextTick();
    pageMock.mockClear();
    await wrapper
      .findAll('button')
      .find(b => b.text() === '查询')!
      .trigger('click');
    await flushPending();
    expect(pageMock).toHaveBeenCalledTimes(1);
    expect(pageMock.mock.calls[0][0]).toEqual({ pageNo: 1, pageSize: 20, scope: 'broadcast', keyword: '升级' });
  });

  it('重置清空条件后重新查询', async () => {
    const wrapper = await mountPage();
    await flushPending();
    await wrapper
      .findAll('button')
      .find(b => b.text() === '重置')!
      .trigger('click');
    await flushPending();
    expect(pageMock.mock.calls.at(-1)![0]).toEqual({ pageNo: 1, pageSize: 20, scope: undefined, keyword: undefined });
  });
});

describe('公告管理页 - 撤回', () => {
  it('确认撤回按行 ID 调接口并刷新列表', async () => {
    const wrapper = await mountPage();
    await flushPending();
    await wrapper.findAll('.stub-popconfirm')[0].trigger('click');
    await flushPending();
    expect(revokeMock).toHaveBeenCalledWith('9001');
    expect(messageMock.success).toHaveBeenCalledWith('公告已撤回');
    expect(pageMock).toHaveBeenCalledTimes(2);
  });

  it('撤掉当页最后一条时回退一页，不停在空页', async () => {
    pageMock.mockResolvedValue({ data: { list: [rows[0]], total: '21' }, error: null });
    const wrapper = await mountPage();
    await flushPending();
    // 先翻到第 2 页
    wrapper.findAllComponents({ name: 'NDataTable' })[0].vm.$emit('update:page', 2);
    await flushPending();
    pageMock.mockClear();
    await wrapper.findAll('.stub-popconfirm')[0].trigger('click');
    await flushPending();
    expect(pageMock).toHaveBeenCalledTimes(1);
    expect(pageMock.mock.calls[0][0]).toMatchObject({ pageNo: 1 });
  });
});

describe('公告管理页 - 发布', () => {
  async function openModal() {
    const wrapper = await mountPage();
    await flushPending();
    await wrapper
      .findAll('button')
      .find(b => b.text() === '发布公告')!
      .trigger('click');
    await flushPending();
    return wrapper;
  }

  /** 弹窗内输入框顺序：标题、内容、跳转链接（筛选栏关键字在弹窗外） */
  function modalInputs(wrapper: ReturnType<typeof mount>) {
    const all = wrapper.findAllComponents({ name: 'NInput' });
    return all.slice(1);
  }

  it('标题为空时拦截并提示，不发请求', async () => {
    const wrapper = await openModal();
    await wrapper
      .findAll('button')
      .find(b => b.text() === '发布')!
      .trigger('click');
    await flushPending();
    expect(messageMock.warning).toHaveBeenCalledWith('请填写公告标题');
    expect(publishMock).not.toHaveBeenCalled();
  });

  it('指定接收人未选时拦截', async () => {
    const wrapper = await openModal();
    const [title, content] = modalInputs(wrapper);
    await typeInput(title, '全员公告');
    await typeInput(content, '今晚停机');
    wrapper.findAllComponents({ name: 'NRadioGroup' })[0].vm.$emit('update:value', 'user');
    await flushPending();
    await wrapper
      .findAll('button')
      .find(b => b.text() === '发布')!
      .trigger('click');
    await flushPending();
    expect(messageMock.warning).toHaveBeenCalledWith('请选择接收人');
    expect(publishMock).not.toHaveBeenCalled();
  });

  it('全员公告以空串作为 targetUserId，这是后端的判定口径', async () => {
    const wrapper = await openModal();
    const [title, content, url] = modalInputs(wrapper);
    await typeInput(title, '  全员公告  ');
    await typeInput(content, '  今晚停机  ');
    await typeInput(url, '/info/detail');
    await wrapper
      .findAll('button')
      .find(b => b.text() === '发布')!
      .trigger('click');
    await flushPending();
    expect(publishMock).toHaveBeenCalledWith({
      type: 'notice',
      title: '全员公告',
      content: '今晚停机',
      url: '/info/detail',
      targetUserId: ''
    });
    expect(messageMock.success).toHaveBeenCalledWith('公告已发布');
  });

  it('指定接收人时下发字符串用户ID', async () => {
    const wrapper = await openModal();
    const [title, content] = modalInputs(wrapper);
    await typeInput(title, '个人提醒');
    await typeInput(content, '请提交周报');
    wrapper.findAllComponents({ name: 'NRadioGroup' })[0].vm.$emit('update:value', 'user');
    await flushPending();
    // 选接收人的下拉是弹窗内那一个（筛选栏的下拉在弹窗外，索引 0）
    const userSelect = wrapper.findAllComponents({ name: 'NSelect' }).at(-1)!;
    userSelect.vm.$emit('update:value', 1001);
    await flushPending();
    await wrapper
      .findAll('button')
      .find(b => b.text() === '发布')!
      .trigger('click');
    await flushPending();
    expect(publishMock).toHaveBeenCalledWith(expect.objectContaining({ targetUserId: '1001' }));
  });

  it('发布人选项来自用户选择接口，标签为 姓名 (账号)', async () => {
    const wrapper = await openModal();
    wrapper.findAllComponents({ name: 'NRadioGroup' })[0].vm.$emit('update:value', 'user');
    await flushPending();
    expect(userSelectMock).toHaveBeenCalled();
    const selectProps = wrapper.findAllComponents({ name: 'NSelect' }).at(-1)!.props('options') as {
      label: string;
      value: number;
    }[];
    expect(selectProps).toEqual([{ label: '张三 (zhangsan)', value: 1001 }]);
  });
});

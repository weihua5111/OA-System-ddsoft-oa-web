/**
 * 20261013-chenweihua：F4.2 DDL 结果查看测试。
 *
 * 分两层测，因为两层的失效方式完全不同：
 *   - DdlViewerDialog：管「什么时候发请求、发给谁」—— 挂 show=false 再置 true，
 *     走真实的「用户点开弹窗」路径；
 *   - DdlViewerBody：管「四态渲染是否都可见」—— 直接 mount，绕开 NModal 的 Teleport。
 *     （NModal 把内容 Teleport 到 body，stub 掉它内容会一起消失，
 *      断言拿到空文本，看起来像接口没返回，实际是渲染位置问题。）
 *
 * 守护的不变式：
 *   1. 打开即请求，且参数是 (connectionId, tableName)；
 *   2. 后端返回的建表语句**原文**摊给用户；
 *   3. 空结果必须显式提示 —— 静默空白会被误读成「这张表没建表语句」；
 *   4. 失败必须摊出后端原文（原因都写在 msg 里，吞掉等于让用户猜）。
 *
 * 用文本查询，不绑 class / id（规范 §1.7）。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchTableDDL } from '@/service/api/database';
import DdlViewerDialog from '../components/DdlViewerDialog.vue';
import DdlViewerBody from '../components/DdlViewerBody.vue';

vi.mock('@/service/api/database', () => ({
  fetchTableDDL: vi.fn()
}));

const mockedFetch = vi.mocked(fetchTableDDL);

/**
 * 🔴 契约：fetchTableDDL 走 {@code request()}，返回的是 flat 包装
 * {@code {data, error, response}}，DDL 文本在 .data 里。
 * 这里必须按flat 形状造 mock —— 若按裸字符串造，组件解构出的 data 是 undefined，
 * DDL 面板恒为空，测试反而「通过」，正好复现了本次修的那个 bug。
 */
function flatOk(value: string) {
  return { data: value, error: null, response: {} as never };
}

function mountDialog() {
  return mount(DdlViewerDialog, {
    props: { show: false, connectionId: 1, tableName: 'fe_frm_fd_1_v1' },
    global: { stubs: { NModal: true, Teleport: true } }
  });
}

function mountBody(props: Record<string, unknown> = {}) {
  return mount(DdlViewerBody, {
    props: { loading: false, ddl: '', errorMsg: '', copied: false, ...props }
  });
}

describe('DdlViewerDialog —— 请求时机与参数', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('show=false 时不发请求（父组件常把弹窗常挂在页面上）', async () => {
    mountDialog();
    await flushPromises();

    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('show 由 false 变 true 时按 (connectionId, tableName, schema) 请求', async () => {
    mockedFetch.mockResolvedValue(flatOk('CREATE TABLE t (id bigint);'));
    const wrapper = mountDialog();
    await wrapper.setProps({ show: true });
    await flushPromises();

    expect(mockedFetch).toHaveBeenCalledWith(1, 'fe_frm_fd_1_v1', undefined);
  });

  it('请求失败时错误信息透传给内容体', async () => {
    mockedFetch.mockRejectedValue(new Error('获取DDL失败: 表不存在'));
    const wrapper = mountDialog();
    await wrapper.setProps({ show: true });
    await flushPromises();

    expect(wrapper.findComponent(DdlViewerBody).props('errorMsg')).toContain('表不存在');
  });

  it('复制动作把 DDL 原文写入剪贴板', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    mockedFetch.mockResolvedValue(flatOk('CREATE TABLE t (id bigint);'));

    const wrapper = mountDialog();
    await wrapper.setProps({ show: true });
    await flushPromises();

    wrapper.findComponent(DdlViewerBody).vm.$emit('copy');
    await flushPromises();

    expect(writeText).toHaveBeenCalledWith('CREATE TABLE t (id bigint);');
  });

  /**
   * 🔴 回归：修复前组件把 flat 包装整个当 DDL 文本，
   * `typeof res === 'string'` 恒为 false ⇒ DDL 面板永远空白且不报错。
   */
  it('接口返回 flat 包装时，DDL 原文应被正确摊给内容体', async () => {
    mockedFetch.mockResolvedValue(flatOk('CREATE TABLE t (id bigint);'));
    const wrapper = mountDialog();
    await wrapper.setProps({ show: true });
    await flushPromises();

    expect(wrapper.findComponent(DdlViewerBody).props('ddl')).toBe('CREATE TABLE t (id bigint);');
  });

  it('接口返回空串时应给出「无建表语句」提示，而不是静默空白', async () => {
    mockedFetch.mockResolvedValue(flatOk(''));
    const wrapper = mountDialog();
    await wrapper.setProps({ show: true });
    await flushPromises();

    expect(wrapper.findComponent(DdlViewerBody).props('ddl')).toBe('');
    expect(wrapper.findComponent(DdlViewerBody).props('errorMsg')).toBe('');
  });
});

describe('DdlViewerBody —— 四态渲染', () => {
  it('正常态：原文可见', () => {
    const wrapper = mountBody({ ddl: 'CREATE TABLE t (id bigint);' });
    expect(wrapper.text()).toContain('CREATE TABLE t (id bigint);');
  });

  it('空结果：给出可见提示而不是空白', () => {
    const wrapper = mountBody({ ddl: '' });
    expect(wrapper.text()).toContain('没有可显示的建表语句');
  });

  it('失败态：摊出后端原文，且优先级高于空结果提示', () => {
    const wrapper = mountBody({ ddl: '', errorMsg: '获取DDL失败: 无权限' });
    expect(wrapper.text()).toContain('无权限');
    expect(wrapper.text()).not.toContain('没有可显示的建表语句');
  });

  it('加载中：不误报「没有建表语句」', () => {
    const wrapper = mountBody({ loading: true, ddl: '' });
    expect(wrapper.text()).not.toContain('没有可显示的建表语句');
  });

  it('复制按钮在无 DDL 时禁用，有 DDL 时可点', async () => {
    const empty = mountBody({ ddl: '' });
    expect(empty.find('button').attributes('disabled')).toBeDefined();

    const hasDdl = mountBody({ ddl: 'CREATE TABLE t (id bigint);' });
    const btn = hasDdl.find('button');
    expect(btn.attributes('disabled')).toBeUndefined();
    await btn.trigger('click');
    expect(hasDdl.emitted('copy')).toBeTruthy();
  });

  it('复制成功后按钮文案变为「已复制」', () => {
    const wrapper = mountBody({ ddl: 'CREATE TABLE t (id bigint);', copied: true });
    expect(wrapper.text()).toContain('已复制');
  });
});

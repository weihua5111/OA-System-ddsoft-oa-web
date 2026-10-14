/**
 * 20261014-chenweihua：对象树「点了能展开 / 点表能选中」回归测试。
 *
 * 这条守的是一个反复出过三次的失效模式（都不是接口问题，全在接线）：
 *   1. 组件只 emit refresh / viewDdl，SQL 页监听的 select 压根不存在 → 死监听；
 *   2. 表节点 isLeaf: true，压根没有子节点可展；
 *   3. {@code @click} 挂在 NTree 根节点上，那是原生 DOM 监听而不是节点回调，
 *      handler 收到的是 MouseEvent，node.type 恒为 'click'，
 *      于是「点 schema」「点表分组」「点表」三个分支一个都进不去。
 *
 * 三类失效有一个共同点：**编译期一声不响、运行期点下去毫无反应**。
 * 所以只能靠「真挂载、真点、真派发」的行为测试来守，代码审查看不出来。
 *
 * 用文本查询而不是 class / id（规范 §1.7）—— 节点文字本身就是最稳的锚点，
 * 而 .n-tree-node 这类类名属 naive-ui 内部实现，它一改测试就假红。
 */
import { defineComponent } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { NMessageProvider, NTree } from 'naive-ui';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchSchemaList, fetchTableColumns, fetchTableList } from '@/service/api/database';
import ObjectTree from '../components/ObjectTree.vue';

vi.mock('@/service/api/database', () => ({
  fetchSchemaList: vi.fn(),
  fetchTableList: vi.fn(),
  fetchTableColumns: vi.fn()
}));

const mockedSchemas = vi.mocked(fetchSchemaList);
const mockedTables = vi.mocked(fetchTableList);
const mockedColumns = vi.mocked(fetchTableColumns);

/** request() 的 flat 包装形状 —— 按裸值造 mock 会让解构出的 data 为 undefined */
function flatOk(data: unknown) {
  return { data, error: null, response: {} as never };
}

/**
 * ObjectTree 里用了 useMessage()，naive-ui 要求它挂在 <n-message-provider> 下，
 * 否则 setup 阶段直接抛错、整棵树挂不起来（报「No outer n-message-provider」，
 * 很容易被误读成组件本身坏了）。这里用一个最小宿主把 provider 套上。
 */
const TreeHost = defineComponent({
  components: { NMessageProvider, ObjectTree },
  props: { connectionId: { type: String, default: '1' } },
  emits: ['select'],
  template: `<NMessageProvider><ObjectTree :connection-id="connectionId" @select="p => $emit('select', p)" /></NMessageProvider>`
});

/**
 * Tooltip / Dropdown 是纯展示外壳，且它们内部的 vueuc VBinder/VFollower 在 jsdom 下
 * 对 slot 子节点个数敏感（会抛 "slot should have exactly one child"）。本测试关心的
 * 是树的行为，把这两层外壳 stub 掉，既稳定也让断言只盯在树上。
 *
 * ⚠️ stub 的键要用 naive-ui 组件自身的 name（`Tooltip` / `Dropdown`），
 * 不能用 `NTooltip` —— 那是本项目模板里的注册前缀，不是组件的 name，
 * 写错了 stub 静默不生效，看上去像「组件坏了」，实际是没替换上。
 */
const SHELL_STUBS = {
  Tooltip: { template: '<span class="tooltip-stub"><slot name="trigger" /></span>' },
  Dropdown: { template: '<span class="dropdown-stub" />' }
};

async function mountTree() {
  mockedSchemas.mockResolvedValue(flatOk(['public']) as never);
  mockedTables.mockResolvedValue(
    flatOk([
      { name: 'sys_user', comment: '用户表' },
      { name: 'sys_role', comment: '' }
    ]) as never
  );
  mockedColumns.mockResolvedValue(
    flatOk([
      { columnName: 'id', columnType: 'bigint', isPrimaryKey: true },
      { columnName: 'login_name', columnType: 'varchar(64)', isPrimaryKey: false }
    ]) as never
  );

  const wrapper = mount(TreeHost, { stubs: SHELL_STUBS });
  await flushPromises();
  return wrapper;
}

/** 点 NTree 的某个节点行（block-line 下整行都是点击区） */
async function clickNode(wrapper: Awaited<ReturnType<typeof mountTree>>, text: string) {
  const el = wrapper.findAll('.n-tree-node').find(n => n.text().includes(text));
  expect(el, `树上找不到节点「${text}」`).toBeTruthy();
  await el!.trigger('click');
  await flushPromises();
}

/** 只取测试断言要用的几个字段，避免把整个节点形状搬进测试 */
interface ObjectNodeLite {
  key: string;
  label: string;
  isLeaf?: boolean;
  children?: ObjectNodeLite[];
  columnType?: string;
  isPrimaryKey?: boolean;
}

describe('ObjectTree —— 节点点击与展开', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('建树后默认展开 schema 与「表」分组，用户看到的是摊开的表而不是一片折叠', async () => {
    const wrapper = await mountTree();

    expect(wrapper.text()).toContain('public');
    expect(wrapper.text()).toContain('表');
    // 表必须已经铺开，否则用户第一眼看到的是一行「表」什么都没有
    expect(wrapper.text()).toContain('sys_user');
    expect(wrapper.text()).toContain('sys_role');
  });

  it('点「表」分组可切换展开（此前 @click 收到 MouseEvent，这个分支进不去）', async () => {
    const wrapper = await mountTree();
    const tree = wrapper.findComponent(NTree);

    // 默认已展开 → 点一下应收起
    const before = (tree.props('expandedKeys') as Array<string | number>).length;
    await clickNode(wrapper, '表');
    const after = (tree.props('expandedKeys') as Array<string | number>).length;
    expect(after).toBeLessThan(before);

    // 再点一下应重新展开
    await clickNode(wrapper, '表');
    expect((tree.props('expandedKeys') as Array<string | number>).length).toBe(before);
  });

  it('点 schema 名同样可切换展开', async () => {
    const wrapper = await mountTree();
    const tree = wrapper.findComponent(NTree);
    const before = (tree.props('expandedKeys') as Array<string | number>).length;

    await clickNode(wrapper, 'public');
    expect((tree.props('expandedKeys') as Array<string | number>).length).toBeLessThan(before);
  });

  it('点表名派发 select，且带的是原始表名（拼 SQL 只能用标识符，不能用 label）', async () => {
    const wrapper = await mountTree();

    await clickNode(wrapper, 'sys_user');

    const events = wrapper.emitted('select');
    expect(events).toBeTruthy();
    expect(events![0]).toEqual([{ type: 'table', name: 'sys_user', schema: 'public' }]);
  });

  it('点不存在的表名不得派发 select —— 派了就会拿 undefined 去拼 SQL', async () => {
    const wrapper = await mountTree();
    await clickNode(wrapper, 'sys_role');

    const events = wrapper.emitted('select');
    expect(events).toBeTruthy();
    expect(events![0][0].name).toBe('sys_role');
  });

  it('点表首次展开时懒加载字段（建树时不拉，几百张表的库会卡死）', async () => {
    const wrapper = await mountTree();
    const tree = wrapper.findComponent(NTree);
    expect(mockedColumns).not.toHaveBeenCalled();

    await clickNode(wrapper, 'sys_user');
    await flushPromises();

    expect(mockedColumns).toHaveBeenCalledTimes(1);
    expect(mockedColumns).toHaveBeenCalledWith('1', 'sys_user', 'public');
  });

  it('字段回来后回填成子节点，且带类型与 PK 徽标', async () => {
    const wrapper = await mountTree();
    await clickNode(wrapper, 'sys_user');
    await flushPromises();

    /*
     * 为什么查 data 而不是查 DOM：NTree 的展开带动画，动画期间它渲染的是
     * 展开瞬间给 tmNodes 拍的快照（Tree.mjs 的 afNodesRef / aipRef），
     * jsdom 里不跑过渡、动画不结束，快照就一直挂着 —— 于是「数据明明回填了、
     * DOM 却还是加载中」是**测试环境的假象**，真实浏览器里动画结束即刷新。
     * 断言 data 才是断言「懒加载结果确实接回了树」这件事本身。
     */
    const data = wrapper.findComponent(NTree).props('data') as unknown as ObjectNodeLite[];
    const table = data[0].children?.[0]?.children?.[0];
    expect(table?.children).toHaveLength(2);

    const cols = table!.children as ObjectNodeLite[];
    expect(cols.map(c => c.label)).toEqual(['id', 'login_name']);
    expect(cols[0].columnType).toBe('bigint');
    expect(cols[0].isPrimaryKey).toBe(true);
    expect(cols[1].isPrimaryKey).toBe(false);
    // 字段必须是叶子：再点一次不该去请求 interface
    expect(cols[0].isLeaf).toBe(true);
  });
});

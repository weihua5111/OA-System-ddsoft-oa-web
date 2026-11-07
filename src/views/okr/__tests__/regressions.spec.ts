/**
 * OKR 缺陷回归（重写版：钉住「接真实接口之后」的三个已修复缺陷）
 *
 * 20261106-chenweihua：原用例依赖已删除的 mock 数据层，且其中一条守的是**已经被推翻的行为**——
 * 「无 ?id= 时兜底到第一个有 KR 的目标」是 mock 时代为了首屏不空的取巧，接真接口后
 * 兜底出来的详情是**另一条目标的数据**，用户分享的链接会看到与作者不同的内容，比空白页更糟。
 * 现在详情页的正确契约是：无 id 就回列表，且一条单查请求都不发。这条反向断言比原来的
 * 「兜底目标非空」更该守，所以把它留在回归清单里。
 *
 * 三条都是「肉眼看截图能发现、但下次重构又会悄悄回来」的类型，必须用断言钉死：
 * 1. 🔴 评分表曾整列渲染成 `[object Object]`（行数据挂了实体对象）；
 * 2. 🔴 详情页无 ?id= 时不得用别的目标的数据填空；
 * 3. 打卡页待打卡列表必须一条一卡，且卡片带权重与达成率；
 * 4. 🔴 负责人平铺下拉在人员多时要翻几百项，20261107 改为选择器：只读回显框 + 选中回填 ownerId；
 * 5. 🔴 范围下拉（deptId）曾经零调用方，选了也不影响请求参数。
 */
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchScoreSheet } from '@/service/api/okr';
import Checkin from '../checkin/index.vue';
import Dashboard from '../dashboard/index.vue';
import ObjectiveDetail from '../objective/detail.vue';
import ObjectiveList from '../objective/index.vue';
import Score from '../score/index.vue';
import { KEY_RESULTS, calls, resetBackend } from './fakeBackend';
import { SelectorStub, naiveStubs } from './uiStubs';

vi.mock('@/service/request', async () => {
  const fake = await import('./fakeBackend');
  return { request: (config: never) => fake.fakeRequest(config) };
});

const ROUTE_PATHS = [
  '/okr/dashboard',
  '/okr/objective',
  '/okr/objective/detail',
  '/okr/key-result',
  '/okr/key-result/detail',
  '/okr/checkin',
  '/okr/score'
];

function settle(round = 0): Promise<void> {
  if (round >= 12) return Promise.resolve();
  return flushPromises().then(() => settle(round + 1));
}

/** 返回 router 是因为兜底行为就写在 URL 上（`router.replace`），只看 DOM 判不出来 */
async function mountPage(path: string, component: unknown, query: Record<string, string> = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ROUTE_PATHS.map(item => ({ path: item, component: { template: '<div />' } }))
  });
  await router.push({ path, query });
  await router.isReady();
  const wrapper = mount(component as never, {
    global: { plugins: [router, createPinia()], stubs: naiveStubs }
  });
  await settle();
  return { wrapper, router };
}

/** 替身渲染出的原生控件只需这三项能力，用结构化类型接住 VTU 的 DOMWrapper 数组 */
interface StubElement {
  text: () => string;
  trigger: (event: string) => Promise<void>;
  setValue: (value: unknown) => Promise<void>;
  attributes: (name: string) => string | undefined;
  findAll: (selector: string) => StubElement[];
}

function pickButton(buttons: StubElement[], text: string): StubElement | undefined {
  return buttons.find(item => item.text() === text);
}

/** 按某个候选值定位下拉框：负责人下拉的判据是它里面有真实 userId */
function pickSelect(selects: StubElement[], optionValue: string): StubElement | undefined {
  return selects.find(item => item.findAll('option').some(option => option.attributes('value') === optionValue));
}

/** 按选项文案定位下拉框：范围选择器的判据是「增长运营部」这个真实部门名 */
function pickSelectByLabel(selects: StubElement[], optionLabel: string): StubElement | undefined {
  return selects.find(item => item.findAll('option').some(option => option.text() === optionLabel));
}

/** `/okr/goal/{id}` 与 `/okr/goal/page` 同前缀，判「有没有单查」必须先排除分页端点 */
function singleObjectiveCalls(): string[] {
  return calls
    .filter(call => call.method === 'GET' && call.url.startsWith('/okr/goal/') && call.url !== '/okr/goal/page')
    .map(call => call.url);
}

describe('OKR 缺陷回归', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetBackend();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('🔴 评分表不出现 [object Object]，且渲染出后端种子里的真实 KR 标题', async () => {
    const { wrapper } = await mountPage('/okr/score', Score);
    const text = wrapper.text();
    expect(text).not.toContain('[object Object]');
    expect(text).toContain('新用户首日激活率提升到 55%');
    wrapper.unmount();
  });

  /**
   * 🔴 数据层断言（比 DOM 断言更硬）。
   *
   * 表格列的 render 结果对不对，取决于行数据里挂的是标量还是实体；
   * 只要 sheet 行全是标量，「对象被 String 成 [object Object]」这条路径就不存在。
   * 这里走的是真实数据层：后端把数字以字符串下发，归一漏了哪个字段就会在这里红。
   */
  it('🔴 fetchScoreSheet 每行都是标量，且数字已归一', async () => {
    const res = await fetchScoreSheet('c1');
    const rows = res.data ?? [];
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach(row => {
      const objectValues = Object.values(row).filter(value => typeof value === 'object' && value !== null);
      expect(objectValues).toEqual([]);
      expect(typeof row.title).toBe('string');
      expect(typeof row.weight).toBe('number');
      expect(typeof row.effectiveScore).toBe('number');
      expect(typeof row.keyResultId).toBe('string');
    });
  });

  it('🔴 详情页无 ?id= 时回列表，且一条单查都不发（不拿别的目标填空）', async () => {
    const { wrapper, router } = await mountPage('/okr/objective/detail', ObjectiveDetail);
    expect(router.currentRoute.value.path).toBe('/okr/objective');
    expect(router.currentRoute.value.query.id).toBeUndefined();
    expect(singleObjectiveCalls()).toEqual([]);
    // 曾经这里会兜底到「第一个有 KR 的目标」并改写 URL：
    // 兜底出来的详情是另一条目标的数据，比空白页更糟，所以标题与 KR 都不许出现
    const text = wrapper.text();
    expect(text).not.toContain('把新用户首日激活率做成行业标杆');
    expect(text).not.toContain('搭建自助式新手引导体系');
    expect(calls.some(call => call.url === '/okr/keyResult/list')).toBe(false);
    wrapper.unmount();
  });

  it('带 ?id= 时才按 id 单查该目标', async () => {
    const { router } = await mountPage('/okr/objective/detail', ObjectiveDetail, { id: 'o2' });
    expect(router.currentRoute.value.query.id).toBe('o2');
    expect(singleObjectiveCalls()).toContain('/okr/goal/o2');
  });

  it('🔴 打卡页待打卡一条一卡，卡片里有权重与达成率', async () => {
    const { wrapper } = await mountPage('/okr/checkin', Checkin);
    const cards = wrapper.findAll('.okr-card');
    expect(cards.length).toBeGreaterThan(0);
    const cardText = cards[0].text();
    expect(cardText).toContain('权重');
    expect(cardText).toContain('达成率');
    // 卡片标题必须是后端种子里的真实 KR，不能是占位词
    const titled = KEY_RESULTS.some(kr => wrapper.text().includes(kr.title));
    expect(titled).toBe(true);
    wrapper.unmount();
  });

  it('🔴 负责人改为选择器：不再平铺下拉，选中后只读框回显姓名', async () => {
    const { wrapper } = await mountPage('/okr/objective', ObjectiveList);
    await pickButton(wrapper.findAll('button'), '+ 新建目标')?.trigger('click');
    await settle();
    // 平铺下拉已经删除：表单里不应再出现带 userId 选项的 select
    expect(pickSelect(wrapper.findAll('select'), 'u1')).toBeUndefined();
    const owner = wrapper.find('input[placeholder="点击选择负责人"]');
    expect(owner.exists()).toBe(true);
    wrapper.findComponent(SelectorStub).vm.$emit('confirm', [{ id: 'u1', name: '张伟' }]);
    await settle();
    expect((owner.element as HTMLInputElement).value).toBe('张伟');
    wrapper.unmount();
  });

  it('🔴 范围下拉切部门后，deptId 真的进了请求参数并且过滤生效', async () => {
    const { wrapper } = await mountPage('/okr/dashboard', Dashboard);
    const scope = pickSelectByLabel(wrapper.findAll('select'), '增长运营部');
    expect(scope).toBeTruthy();
    await scope?.setValue('d2');
    await settle();
    const goalPage = calls.filter(call => call.url === '/okr/goal/page').pop();
    // 「全公司」是 value=''，选中 d2 之后必须换成 deptId=d2 重新取数
    expect(goalPage?.params).toMatchObject({ cycleId: 'c1', deptId: 'd2' });
    // d2 只有 o3；仍显示 d1 的目标就是「筛选只是个样子」
    const text = wrapper.text();
    expect(text).toContain('留存曲线在 30 天不再跳水');
    expect(text).not.toContain('把新用户首日激活率做成行业标杆');
    wrapper.unmount();
  });
});

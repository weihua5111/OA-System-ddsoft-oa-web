/**
 * OKR 写链路测试（页面接线 + 请求形态两层）
 *
 * 20261106-chenweihua：替身下移到 `@/service/request` 后重写。本轮交付的原始症状是
 * 「所有涉及新建的操作都点不了」，而真实接线之后症状会换成另外三种，都需要被钉住：
 *
 * 1. 入口在，但提交发不出请求：表单校验拦住了，或 handler 根本没绑上；
 *    页面级用例真的点按钮、真的填值，再检查 `calls` 里有没有那条 POST。
 * 2. 请求发出，但参数放错位置：后端 `@RequestParam` 与 `@RequestBody` 不通用，
 *    把 `type`/`reason` 塞进 body 就是「200 但什么都没改」。
 *    这一层按端点逐个钉住 method / params / data 的归属。
 * 3. 提交成功但列表不变：漏了 `store.notifyWritten()` → `bump()` → `useOkrPage` 重取，
 *    用户只会以为「功能没生效」而反复点击。Probe 用例专门锁 version → 重取数。
 */
import { flushPromises, mount } from '@vue/test-utils';
import type { Router } from 'vue-router';
import { createMemoryHistory, createRouter } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changeCycleStatus,
  createCheckin,
  createKeyResult,
  decideIntervention,
  escalateBlocker,
  finalizeScore,
  linkTaskBatch,
  saveReviewDraft,
  setCurrentCycle,
  updateCheckinNarrative,
  updateObjectiveParent
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import type { OkrCycle, OkrObjective } from '@/types/api/okr';
import ObjectiveWriteForm from '../components/ObjectiveWriteForm.vue';
import Cycle from '../cycle/index.vue';
import KrList from '../key-result/index.vue';
import ObjectiveList from '../objective/index.vue';
import Review from '../review/index.vue';
import { CYCLES, OBJECTIVES, calls, resetBackend } from './fakeBackend';
import { SelectorStub, naiveStubs } from './uiStubs';

vi.mock('@/service/request', async () => {
  const fake = await import('./fakeBackend');
  return { request: (config: never) => fake.fakeRequest(config) };
});

/**
 * toast 换成 spy：本文件要断言「一次写入只弹一条」，
 * 真 `createDiscreteApi` 在 jsdom 里会真挂 DOM、且无法计数调用次数。
 */
const notifyMocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warn: vi.fn()
}));

vi.mock('@/views/okr/utils/notify', () => ({
  notifySuccess: notifyMocks.success,
  notifyError: notifyMocks.error,
  notifyWarn: notifyMocks.warn
}));

const PAGE_PATHS = ['/okr/objective', '/okr/key-result', '/okr/cycle', '/okr/review'];

function buildRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: PAGE_PATHS.concat('/okr/objective/detail', '/okr/key-result/detail').map(item => ({
      path: item,
      component: { template: '<div />' }
    }))
  });
}

function settle(round = 0): Promise<void> {
  if (round >= 12) return Promise.resolve();
  return flushPromises().then(() => settle(round + 1));
}

async function mountPage(path: string, component: unknown) {
  const router = buildRouter();
  await router.push(path);
  await router.isReady();
  const wrapper = mount(component as never, {
    global: { plugins: [router, createPinia()], stubs: naiveStubs }
  });
  await settle();
  return wrapper;
}

/** 按可见文案找按钮：替身把 NButton 渲染成原生 button，写入口的文案本身就是断言对象 */
function buttonByText<T extends { text: () => string }>(nodes: T[], text: string): T | undefined {
  return nodes.find(item => item.text() === text);
}

/**
 * 可见性下拉的定位器。
 * 表单里有多个 NSelect（周期 / 上级目标 / 目标类型 / 可见性），替身渲染的是原生 `<select>`，
 * 按「只有可见性这一档才有的选项文本」定位，既不依赖列序也不依赖 class。
 * 泛型保留调用方节点类型（DOMWrapper 等），使 trigger/setValue 等测试方法不被抹掉。
 */
function visibilitySelect<T extends { text: () => string }>(nodes: T[]): T | undefined {
  return nodes.find(item => item.text().includes('本部门及下级可见'));
}

describe('🔴 四个写入口都在页面上（本轮原始症状的回归防线）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetBackend();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('目标管理页渲染出「新建目标」入口', async () => {
    const wrapper = await mountPage('/okr/objective', ObjectiveList);
    expect(wrapper.text()).toContain('+ 新建目标');
    wrapper.unmount();
  });

  it('关键结果页渲染出「新建 KR」入口', async () => {
    const wrapper = await mountPage('/okr/key-result', KrList);
    expect(wrapper.text()).toContain('+ 新建 KR');
    wrapper.unmount();
  });

  it('周期管理页渲染出「新建周期」入口', async () => {
    const wrapper = await mountPage('/okr/cycle', Cycle);
    expect(wrapper.text()).toContain('+ 新建周期');
    wrapper.unmount();
  });

  it('复盘沉淀页渲染出「新建复盘」入口', async () => {
    const wrapper = await mountPage('/okr/review', Review);
    expect(wrapper.text()).toContain('+ 新建复盘');
    wrapper.unmount();
  });
});

describe('🔴 目标新建：点进去 → 填下来 → 真的发出 POST /okr/goal', () => {
  let wrapper: Awaited<ReturnType<typeof mountPage>>;

  beforeEach(async () => {
    setActivePinia(createPinia());
    resetBackend();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    wrapper = await mountPage('/okr/objective', ObjectiveList);
  });

  it('没点「新建目标」时表单不挂载（替身跟随 naive-ui 的懒挂载）', () => {
    expect(wrapper.find('input[placeholder^="一句话可衡量"]').exists()).toBe(false);
  });

  it('点开后表单挂载，标题输入框与提交按钮都在', async () => {
    const entry = buttonByText(wrapper.findAll('button'), '+ 新建目标');
    expect(entry).toBeTruthy();
    await entry?.trigger('click');
    await settle();
    expect(wrapper.find('input[placeholder^="一句话可衡量"]').exists()).toBe(true);
    expect(buttonByText(wrapper.findAll('button'), '提交')).toBeTruthy();
  });

  it('🔴 空标题直接提交：不发请求，也不 bump（校验拦在页面层）', async () => {
    await buttonByText(wrapper.findAll('button'), '+ 新建目标')?.trigger('click');
    await settle();
    await buttonByText(wrapper.findAll('button'), '提交')?.trigger('click');
    await settle();
    expect(calls.some(call => call.url === '/okr/goal')).toBe(false);
    expect(useOkrStore().version).toBe(0);
  });

  it('🔴 有标题但没选负责人：同样不发请求（后端 ownerId 是必填 Long）', async () => {
    await buttonByText(wrapper.findAll('button'), '+ 新建目标')?.trigger('click');
    await settle();
    const title = wrapper.find('input[placeholder^="一句话可衡量"]');
    await title.setValue('版本按期交付率达到 95%');
    await settle();
    await buttonByText(wrapper.findAll('button'), '提交')?.trigger('click');
    await settle();
    expect(calls.some(call => call.url === '/okr/goal')).toBe(false);
  });

  it('🔴 填完标题与负责人后提交：POST /okr/goal 带整份 cmd，成功后 bump 并收起抽屉', async () => {
    const store = useOkrStore();
    await buttonByText(wrapper.findAll('button'), '+ 新建目标')?.trigger('click');
    await settle();
    await wrapper.find('input[placeholder^="一句话可衡量"]').setValue('版本按期交付率达到 95%');
    // 负责人不再走平铺下拉，改为人员选择器；用例直接触发选择器的 confirm（选中 u1）
    const ownerPicker = wrapper.findComponent(SelectorStub);
    expect(ownerPicker.exists()).toBe(true);
    ownerPicker.vm.$emit('confirm', [{ id: 'u1', name: '张三' }]);
    await settle();
    const versionBefore = store.version;
    await buttonByText(wrapper.findAll('button'), '提交')?.trigger('click');
    await settle();

    const created = calls.find(call => call.url === '/okr/goal' && call.method === 'POST');
    expect(created).toBeTruthy();
    // cmd 必须是后端 ObjectiveCmd 的全量可写字段：漏列会被 update 写成 null，
    //    create 少带字段则是「界面填了但库里没有」
    expect(created?.data).toMatchObject({
      cycleId: 'c1',
      parentId: '0',
      title: '版本按期交付率达到 95%',
      ownerId: 'u1',
      weight: 0,
      objectiveType: 'committed',
      // 20261110-chenweihua:需求 8 起表单不再提交 isPublic，改提交档位，is_public 由后端反推
      visibility: 'dept_sub',
      sortOrder: 0
    });
    expect(store.version).toBe(versionBefore + 1);
    // 抽屉收起：表单不再挂载
    expect(wrapper.find('input[placeholder^="一句话可衡量"]').exists()).toBe(false);
  });

  it('🔴 可见性选到公开墙：cmd 带档位且不带 isPublic（后端按档位反推 is_public）', async () => {
    await buttonByText(wrapper.findAll('button'), '+ 新建目标')?.trigger('click');
    await settle();
    await wrapper.find('input[placeholder^="一句话可衡量"]').setValue('上公开墙的目标');
    wrapper.findComponent(SelectorStub).vm.$emit('confirm', [{ id: 'u1', name: '张三' }]);
    await settle();
    const select = visibilitySelect(wrapper.findAll('select'));
    expect(select).toBeTruthy();
    await select?.setValue('public_wall');
    await settle();
    await buttonByText(wrapper.findAll('button'), '提交')?.trigger('click');
    await settle();

    const created = calls.find(call => call.url === '/okr/goal' && call.method === 'POST');
    expect(created?.data).toMatchObject({ visibility: 'public_wall' });
    // 两个真源留一个：表单再提交 isPublic，后端反推出来的值就被前端覆盖回去了
    expect(created?.data).not.toHaveProperty('isPublic');
  });

  it('🔴 「指定成员可见」没选人：拦在提交前，存出一个只有作者看得见的档位没有意义', async () => {
    await buttonByText(wrapper.findAll('button'), '+ 新建目标')?.trigger('click');
    await settle();
    await wrapper.find('input[placeholder^="一句话可衡量"]').setValue('忘记选人');
    wrapper.findComponent(SelectorStub).vm.$emit('confirm', [{ id: 'u1', name: '张三' }]);
    await settle();
    await visibilitySelect(wrapper.findAll('select'))?.setValue('specified');
    await settle();
    await buttonByText(wrapper.findAll('button'), '提交')?.trigger('click');
    await settle();
    expect(calls.some(call => call.url === '/okr/goal' && call.method === 'POST')).toBe(false);
  });

  it('🔴 「指定成员可见」选人：id 名单进 cmd.collaboratorIds，姓名进的是指定成员框而不是参与人框', async () => {
    await buttonByText(wrapper.findAll('button'), '+ 新建目标')?.trigger('click');
    await settle();
    await wrapper.find('input[placeholder^="一句话可衡量"]').setValue('只给两个人看');
    wrapper.findComponent(SelectorStub).vm.$emit('confirm', [{ id: 'u1', name: '张三' }]);
    await settle();
    await visibilitySelect(wrapper.findAll('select'))?.setValue('specified');
    await settle();
    // 点「指定成员」输入框打开多选选择器，再由第二个选择器替身回填名单
    await wrapper.find('input[placeholder="点击选择可见成员"]').trigger('click');
    await settle();
    wrapper.findAllComponents(SelectorStub)[1].vm.$emit('confirm', [
      { id: 'u2', name: '李四' },
      { id: 'u3', name: '王五' }
    ]);
    await settle();
    expect((wrapper.find('input[placeholder="点击选择可见成员"]').element as HTMLInputElement).value).toContain('李四');
    expect((wrapper.find('input[placeholder="点击选择参与人（可多选）"]').element as HTMLInputElement).value).toBe('');

    await buttonByText(wrapper.findAll('button'), '提交')?.trigger('click');
    await settle();
    const created = calls.find(call => call.url === '/okr/goal' && call.method === 'POST');
    expect(created?.data).toMatchObject({
      visibility: 'specified',
      collaboratorIds: ['u2', 'u3']
    });
  });

  it('🔴 列表行「编辑」走 update 端点且带上 id（不是再建一条）', async () => {
    const edit = wrapper.findAll('button').filter(item => item.text() === '编辑');
    expect(edit.length).toBeGreaterThan(0);
    await edit[0].trigger('click');
    await settle();
    // 名单只有 id 没有姓名，回填后界面上给的是人数而不是 19 位雪花 id（提交后抽屉收起，断言必须在提交前）
    expect((wrapper.find('input[placeholder="点击选择可见成员"]').element as HTMLInputElement).value).toBe(
      '已指定 2 人'
    );
    await buttonByText(wrapper.findAll('button'), '提交')?.trigger('click');
    await settle();

    const updated = calls.find(call => call.url === '/okr/goal/update' && call.method === 'POST');
    expect(updated).toBeTruthy();
    expect(updated?.data).toMatchObject({
      id: 'o1',
      title: '把新用户首日激活率做成行业标杆',
      ownerId: 'u1'
    });
    // 档位与指定成员名单回填后原样提交（后端是全量覆盖）：漏带名单等于把别人的指定成员清空
    expect(updated?.data).toMatchObject({
      visibility: 'specified',
      collaboratorIds: ['u2', 'u3']
    });
    // 编辑不该同时打创建端点
    expect(calls.some(call => call.url === '/okr/goal')).toBe(false);
  });
});

/**
 *  数据源没带回可见性两列时，编辑不许动后端已有的值。
 *
 * 超级表单实例的「目标」tab 用的是记录投影，没有 `visibility` / `collaboratorIds` 两列，
 * 而这两列在 update cmd 里的语义都是「不带键 = 这一列不动」（名单还是全量覆盖）。
 * 表单若按默认值照抄提交，用户在实例 tab 里改个标题就会：
 *   1. 把「仅自己可见」的目标升成「本部门及下级可见」—— 静默的数据泄露；
 *   2. 把已有的指定成员名单清空 —— 只剩负责人能看，静默的功能损坏。
 * 两种后果界面上都看不出任何区别，只能靠用例钉住，故这里直接挂载共享表单而不经列表页。
 */
describe('🔴 档位/名单不可信时不带键，用户亲手选过才带', () => {
  beforeEach(() => {
    resetBackend();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  /**
   * 用 o2 夹具（没带这两列，正好复现记录投影）挂载表单。
   * 表单的回填只在 `show` 由 false 变 true 时触发，所以必须先以 show:false 挂载再改 props。
   */
  async function mountBlindForm() {
    const mounted = mount(ObjectiveWriteForm, {
      props: {
        show: false,
        objective: OBJECTIVES[1] as unknown as OkrObjective,
        cycles: CYCLES as unknown as OkrCycle[]
      },
      global: { stubs: naiveStubs }
    });
    await mounted.setProps({ show: true });
    await settle();
    return mounted;
  }

  it('没碰档位就提交：cmd 既不带 visibility 也不带 collaboratorIds', async () => {
    const mounted = await mountBlindForm();
    await buttonByText(mounted.findAll('button'), '提交')?.trigger('click');
    await settle();

    const updated = calls.find(call => call.url === '/okr/goal/update' && call.method === 'POST');
    expect(updated).toBeTruthy();
    // 其余字段照常提交（证明「不带键」是刻意的，不是整份 cmd 漏了）
    expect(updated?.data).toMatchObject({
      id: 'o2',
      title: '搭建自助式新手引导体系',
      ownerId: 'u2'
    });
    expect(updated?.data).not.toHaveProperty('visibility');
    expect(updated?.data).not.toHaveProperty('collaboratorIds');
  });

  it('用户亲手改成「仅自己可见」：这一档就是要写入的新答案，必须带上', async () => {
    const mounted = await mountBlindForm();
    await visibilitySelect(mounted.findAll('select'))?.setValue('private');
    await settle();
    await buttonByText(mounted.findAll('button'), '提交')?.trigger('click');
    await settle();

    const updated = calls.find(call => call.url === '/okr/goal/update' && call.method === 'POST');
    // 用户的选择优先于「数据源不可信」：他亲手选过，这一列就有了新答案
    expect(updated?.data).toMatchObject({ visibility: 'private' });
    // 名单他一个字没碰，依旧不带键
    expect(updated?.data).not.toHaveProperty('collaboratorIds');
  });
});

describe('🔴 写操作后必须 bump version（否则「提交成功但列表不变」）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetBackend();
  });

  it('notifyWritten 使 version 递增', () => {
    const store = useOkrStore();
    const before = store.version;
    store.notifyWritten('目标已创建');
    expect(store.version).toBe(before + 1);
    expect(store.lastWriteMessage).toBe('目标已创建');
  });

  it('version 变化会触发 useOkrPage 重取数：写完之后列表才会拿到新数据', async () => {
    // 关键：Probe 必须与 store 处于同一个 pinia（useOkrPage 内部用 useOkrStore() 取 store），
    // 另起一个 pinia 会拿到另一份 store 实例，watch 不到 version 变化。
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useOkrStore();
    const { useOkrPage } = await import('../composables/useOkrPage');
    let times = 0;
    const Probe = {
      template: '<div/>',
      setup() {
        useOkrPage(() => {
          times += 1;
          return Promise.resolve({ code: 200, message: 'ok', data: [] });
        });
        return {};
      }
    };
    const wrapper = mount(Probe, { global: { plugins: [pinia] } });
    await flushPromises();
    const mounted = times;
    expect(mounted).toBeGreaterThan(0);

    store.bump();
    await flushPromises();
    expect(times).toBeGreaterThan(mounted);
    wrapper.unmount();
  });

  it('一次写入只弹一条 toast、同文案连续两次都能弹（20261110 C8）', async () => {
    // 一个页面有 N 个区块就有 N 份 useOkrPage 的 watch：
    // 直接读 lastWriteMessage 的话，一次保存会弹 N 条；同文案第二次保存则一条都不弹。
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useOkrStore();
    const { useOkrPage } = await import('../composables/useOkrPage');
    notifyMocks.success.mockClear();
    const Probe = {
      template: '<div/>',
      setup() {
        const fetcher = () => Promise.resolve({ code: 200, message: 'ok', data: [] });
        useOkrPage(fetcher);
        useOkrPage(fetcher);
        useOkrPage(fetcher);
        return {};
      }
    };
    const wrapper = mount(Probe, { global: { plugins: [pinia] } });
    await flushPromises();

    store.notifyWritten('已保存');
    await flushPromises();
    expect(notifyMocks.success).toHaveBeenCalledTimes(1);

    store.notifyWritten('已保存');
    await flushPromises();
    expect(notifyMocks.success).toHaveBeenCalledTimes(2);
    expect(notifyMocks.success).toHaveBeenLastCalledWith('已保存');
    wrapper.unmount();
  });
});

describe('🔴 写请求形态：method / query 参数 / body 的归属逐个钉', () => {
  beforeEach(() => {
    resetBackend();
  });

  /** 取某端点最后一次请求（写接口断言要看 method、params、data 三处） */
  function lastCall(url: string) {
    for (let i = calls.length - 1; i >= 0; i -= 1) {
      if (calls[i].url === url) return calls[i];
    }
    return undefined;
  }

  it('新建 KR：POST /okr/keyResult，字段全在 body', async () => {
    await createKeyResult({
      objectiveId: 'o1',
      title: '新用户数',
      metricType: 'numeric',
      direction: 'increase',
      startValue: 0,
      targetValue: 100,
      ownerId: 'u1'
    });
    const call = lastCall('/okr/keyResult');
    expect(call?.method).toBe('POST');
    expect(call?.data).toMatchObject({
      objectiveId: 'o1',
      title: '新用户数',
      targetValue: 100
    });
    expect(call?.params).toBeUndefined();
  });

  it('打卡：POST /okr/checkin，body 是 FeOkrCheckin 且 currentValue 真的带上', async () => {
    await createCheckin({
      keyResultId: 'kr1',
      cycleWeek: 11,
      currentValue: 48,
      confidence: 'on_track',
      progressDesc: '灰度 20%'
    });
    const call = lastCall('/okr/checkin');
    expect(call?.method).toBe('POST');
    expect(call?.data).toMatchObject({
      keyResultId: 'kr1',
      currentValue: 48,
      cycleWeek: 11
    });
  });

  it('改打卡说明：POST /okr/checkin/{id}/narrative，两项走 query（后端 @RequestParam）', async () => {
    await updateCheckinNarrative('ck1', 'at_risk', '埋点口径待确认');
    const call = lastCall('/okr/checkin/ck1/narrative');
    expect(call?.method).toBe('POST');
    expect(call?.params).toEqual({
      confidence: 'at_risk',
      progressDesc: '埋点口径待确认'
    });
    expect(call?.data).toBeUndefined();
  });

  it('改对齐：POST /okr/goal/{id}/parent?parentId=，解除对齐时该参数被剔除而不是发空串', async () => {
    await updateObjectiveParent('o2', 'o1');
    expect(lastCall('/okr/goal/o2/parent')?.params).toEqual({ parentId: 'o1' });
    await updateObjectiveParent('o2', undefined);
    expect(lastCall('/okr/goal/o2/parent')?.params).toEqual({});
  });

  it('干预决策：POST /okr/intervention/decide/{krId}?type=&reason=，两者都在 query', async () => {
    await decideIntervention('kr3', 'adjust_resource', '增派两名前端');
    const call = lastCall('/okr/intervention/decide/kr3');
    expect(call?.method).toBe('POST');
    expect(call?.params).toEqual({
      type: 'adjust_resource',
      reason: '增派两名前端'
    });
  });

  it('评分定稿：POST /okr/score/{id}/finalize?finalScore=&adjustReason=（后端按 @RequestParam 收）', async () => {
    await finalizeScore('sc1', 0.8, '口径修正后上调');
    const call = lastCall('/okr/score/sc1/finalize');
    expect(call?.params).toEqual({
      finalScore: 0.8,
      adjustReason: '口径修正后上调'
    });
  });

  it('阻塞升级：POST /okr/blocker/{id}/escalate?escalateTo=', async () => {
    await escalateBlocker('b1', 'u1');
    expect(lastCall('/okr/blocker/b1/escalate')?.params).toEqual({
      escalateTo: 'u1'
    });
  });

  it('周期状态流转 / 设为当前：POST 路径带 id，无参数', async () => {
    await changeCycleStatus('c1', 'active');
    expect(lastCall('/okr/cycle/c1/status')?.params).toEqual({
      status: 'active'
    });
    await setCurrentCycle('c1');
    const current = lastCall('/okr/cycle/c1/current');
    expect(current?.method).toBe('POST');
    expect(current?.params).toBeUndefined();
  });

  it('批量关联任务：keyResultId 在 query，taskIds 在 body（后端两者签名不同）', async () => {
    await linkTaskBatch('kr1', ['t1', 't2']);
    const call = lastCall('/okr/link/batch');
    expect(call?.params).toEqual({ keyResultId: 'kr1' });
    expect(call?.data).toEqual(['t1', 't2']);
  });

  it('复盘存草稿：POST /okr/review/draft，body 带上四个维度', async () => {
    await saveReviewDraft({
      cycleId: 'c1',
      title: 'Q4 中期复盘',
      goodPoints: '埋点补齐',
      badPoints: '排期未前置',
      learnings: '先冻结口径',
      nextActions: '并入下个迭代'
    });
    const call = lastCall('/okr/review/draft');
    expect(call?.method).toBe('POST');
    expect(call?.data).toMatchObject({ cycleId: 'c1', title: 'Q4 中期复盘' });
  });
});

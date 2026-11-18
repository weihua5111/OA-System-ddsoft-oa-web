// tests/unit/views/hr/b4-t4-follows-wiring.spec.ts
// 20261117-chenweihua：B4-T4 Important-1 跟进写侧接线页面级契约（照 b4-t2-wiring.spec.ts 口径）——
// talent.vue addFollow 后台态改接专用端点 POST /hr/talent/{id}/follow（hrTalentFollow(id, text)）：
// 通用 PUT 的 HrTalentCmd 无 follows 字段会静默丢跟进（根治），hrUpdate/hrCreate 不得被调用；
// 成功后 reloadDataset('talent') 装配刷新（follows 服务端出参），不本地乐观双写；
// 失败零本地写零本地留痕不回填（后端 msg 由全局请求层原样冒出），弹窗保留可重试；
// 演示态分支不动（本地 follows 追加 + logChange，by='HR'，不发端点）。
// 测试侧兜底（blacklist.spec.ts 先例）：真 N* 组件注册、ResizeObserver stub、auth mock、vue-router 截断。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hrTalentFollow } from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import Talent from '@/views/hr/core/talent.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn().mockResolvedValue(undefined),
  hrUpdate: vi.fn().mockResolvedValue(undefined),
  hrRemove: vi.fn().mockResolvedValue(undefined)
}));
// 仅替身本次接线相关出口（hrEffect 被 demo/source 引用）；其余出口保留真实模块防 import 图缺键。
vi.mock('@/service/api/hr-actions', async importOriginal => ({
  ...(await importOriginal<typeof import('@/service/api/hr-actions')>()),
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrTalentFollow: vi.fn().mockResolvedValue(undefined)
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {}, query: {} }), useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/business/auth', async () => {
  const { ref } = await import('vue');
  const allow = ref(false);
  const codes = ref<Set<string> | null>(null);
  return {
    useAuth: () => ({ hasAuth: (c: string) => (codes.value ? codes.value.has(c) : allow.value) }),
    setAuthMock: (a: boolean, c: Set<string> | null) => {
      allow.value = a;
      codes.value = c;
    }
  };
});

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

const naiveComponents = {
  NAlert,
  NButton,
  NDataTable,
  NDatePicker,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
};

const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoMode(true);
  setDemoRole('hrAdmin');
  setAuth(false, null);
});
beforeEach(async () => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset().mockResolvedValue(undefined);
  vi.mocked(hrUpdate).mockReset().mockResolvedValue(undefined);
  vi.mocked(hrRemove).mockReset().mockResolvedValue(undefined);
  vi.mocked(hrTalentFollow).mockReset().mockResolvedValue(undefined);
  await reloadHrData();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'B4T4FollowsHost', render: () => h(page) }), {
    attachTo: document.body,
    global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
  });
  wrappers.push(host);
  return host.findComponent(page);
}
async function mountDemo(page: any) {
  const wrapper = mountPage(page);
  await flushPromises();
  await nextTick();
  return wrapper;
}

describe('B4-T4 Important-1 人才跟进追加改接专用端点（通用 update 静默丢数据根治）', () => {
  it('后台态：hrTalentFollow(id, trim后text)+talents 回填装配刷新，不走 hrUpdate/hrCreate，不本地乐观双写', async () => {
    const wrapper = await mountDemo(Talent);
    const vm = wrapper.vm as any;
    const t = hdb.talents[0];
    const followsBefore = t.follows.length;
    vm.openFollow(t);
    vm.followText = '  电话沟通，意向强烈  ';
    setAuth(true, null);
    setDemoMode(false);
    // 回填替身：服务端出参 follows 已含新跟进（time/by 服务端赋值），前端只消费不本地拼装。
    const serverRow = {
      ...t,
      follows: [...t.follows, { time: '2026-11-19 10:00:00', text: '电话沟通，意向强烈', by: '张三' }]
    };
    vi.mocked(hrList).mockClear();
    vi.mocked(hrList).mockImplementation(async (res: string) => (res === 'talent' ? [serverRow] : []));
    await vm.addFollow();
    await flushPromises();
    expect(hrTalentFollow).toHaveBeenCalledWith(t.id, '电话沟通，意向强烈');
    expect(hrUpdate).not.toHaveBeenCalled(); // 通用 PUT 无 follows 字段——静默丢数据路径必须封死
    expect(hrCreate).not.toHaveBeenCalled();
    expect(t.follows.length).toBe(followsBefore); // 不本地乐观更新，回填呈现
    expect(hdb.talents).toEqual([serverRow]);
    const listed = vi.mocked(hrList).mock.calls.map(c => c[0]);
    expect(listed).toEqual(expect.arrayContaining(['talent']));
    expect(toasts.value.some(x => x.type === 'success' && x.text === '跟进已追加')).toBe(true);
    expect(vm.following).toBeNull(); // 成功后关弹窗
  });
  it('端点失败：零本地追加零本地留痕不回填（后端 msg 全局冒出），弹窗保留可重试', async () => {
    const wrapper = await mountDemo(Talent);
    const vm = wrapper.vm as any;
    const t = hdb.talents[0];
    const followsBefore = t.follows.length;
    vm.openFollow(t);
    vm.followText = '电话沟通';
    setAuth(true, null);
    setDemoMode(false);
    vi.mocked(hrTalentFollow).mockRejectedValueOnce(new Error('backend down'));
    vi.mocked(hrList).mockClear();
    const logsBefore = hdb.changeLogs.length;
    await vm.addFollow();
    await flushPromises();
    expect(hrTalentFollow).toHaveBeenCalledWith(t.id, '电话沟通');
    expect(t.follows.length).toBe(followsBefore);
    expect(hdb.changeLogs.length).toBe(logsBefore); // 零本地幻影台账
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hrList).not.toHaveBeenCalled(); // 失败不回填
    expect(toasts.value.some(x => x.type === 'success')).toBe(false);
    expect(vm.following).toBe(t.id); // 弹窗保留，输入可重试
    // 失败可重试：端点恢复后再次提交成功
    vi.mocked(hrTalentFollow).mockResolvedValueOnce(undefined);
    await vm.addFollow();
    await flushPromises();
    expect(hrTalentFollow).toHaveBeenCalledTimes(2);
    expect(vm.following).toBeNull();
  });
  it('text 空白：前端拦截不发端点（服务端必填校验之外的第一道门）', async () => {
    const wrapper = await mountDemo(Talent);
    const vm = wrapper.vm as any;
    const t = hdb.talents[0];
    vm.openFollow(t);
    vm.followText = '   ';
    setAuth(true, null);
    setDemoMode(false);
    await vm.addFollow();
    await flushPromises();
    expect(hrTalentFollow).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(toasts.value.some(x => x.type === 'error' && x.text === '跟进内容必填')).toBe(true);
  });
  it('演示态分支不动：本地 follows 追加 by=HR + logChange 留痕，不发专用端点不走通用 CRUD', async () => {
    const wrapper = await mountDemo(Talent);
    const vm = wrapper.vm as any;
    const t = hdb.talents[0];
    const followsBefore = t.follows.length;
    const logsBefore = hdb.changeLogs.length;
    vm.openFollow(t);
    vm.followText = '电话沟通';
    await vm.addFollow();
    await flushPromises();
    expect(hrTalentFollow).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(t.follows.length).toBe(followsBefore + 1);
    expect(t.follows[t.follows.length - 1]).toEqual(expect.objectContaining({ text: '电话沟通', by: 'HR' }));
    expect(hdb.changeLogs.length).toBe(logsBefore + 1);
    expect(vm.following).toBeNull();
  });
});

// tests/unit/views/hr/blacklist.spec.ts
// 20261115-chenweihua：黑名单页面级契约（TC-CORE-30 / TC-SEC-05）+ 人才库页面级契约（TC-CORE-28，同任务两页合测）：
// blacklistHit 纯函数命中/未命中、黑名单页面级权限守卫（employee/deptManager 均无 BLACKLIST_VIEW）、
// 手机号掩码与明文查看留痕、新建重复手机号命中提示拦截、删除确认+撤销、人才跟进追加 follows、
// R31 写入口越权零写入（黑名单保存/删除、人才保存/跟进）、R29 授权收回即关闭残留弹窗。
// 测试侧兜底（组件本体不背，同 certificate.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth；
// 4) NModal/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body。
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
import Blacklist from '@/views/hr/core/blacklist.vue';
import Talent from '@/views/hr/core/talent.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { blacklistHit, maskPhone } from '@/views/hr/demo/logic';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => false }) }));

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

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'HrPageHost', render: () => h(page) }), {
    attachTo: document.body,
    global: { components: naiveComponents }
  });
  wrappers.push(host);
  return host.findComponent(page);
}
async function mountLoaded(page: any) {
  await reloadHrData();
  const wrapper = mountPage(page);
  await flushPromises();
  await nextTick();
  return wrapper;
}
async function clickWrapperButton(wrapper: any, text: string) {
  const btn = wrapper.findAll('button').find((b: any) => b.text() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  await btn!.trigger('click');
  await flushPromises();
  await nextTick();
}
// 弹窗 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}
// 确认层按钮限定在 popover 内找，避免命中表格行内同名触发按钮。
async function clickPopoverButton(text: string) {
  const btn = Array.from(document.querySelectorAll('.n-popover button')).find(
    b => (b.textContent ?? '').trim() === text
  );
  expect(btn, `确认层按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}

describe('黑名单（TC-CORE-30 / TC-SEC-05）', () => {
  it('blacklistHit 按手机号命中', async () => {
    setDemoMode(true);
    await reloadHrData();
    expect(blacklistHit('13700000000', hdb.blacklist)?.id).toBe('BL1');
    expect(blacklistHit('13800000000', hdb.blacklist)).toBeUndefined();
  });
  it('employee 角色页面级无权限', async () => {
    setDemoRole('employee');
    const wrapper = mountPage(Blacklist);
    await nextTick();
    expect(wrapper.text()).toContain('无权限');
    // 守卫须挡住数据本体：无表格行、无新建入口
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建黑名单')).toBe(false);
  });
  it('deptManager 无 BLACKLIST_VIEW，同样页面级拦截', async () => {
    setDemoRole('deptManager');
    const wrapper = mountPage(Blacklist);
    await nextTick();
    expect(wrapper.text()).toContain('无权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
  });
  it('新建黑名单：必填校验、重复手机号命中提示拦截、入库留痕不泄露明文', async () => {
    const wrapper = await mountLoaded(Blacklist);
    await clickWrapperButton(wrapper, '新建黑名单');
    const form = wrapper.findComponent(HrForm);
    expect(form.exists()).toBe(true);
    // 必填未填：保存被表单校验拦截，零写入
    await clickBodyButton('保存');
    expect(hdb.blacklist).toHaveLength(1);
    // 命中已有手机号：弹窗内即时提示，保存被拦截
    form.vm.$emit('update:modelValue', {
      ...(form.props('modelValue') as Record<string, any>),
      name: '重复录入',
      phone: '13700000000',
      reason: '重复手机号'
    });
    await nextTick();
    expect(document.body.textContent).toContain('已在黑名单');
    await clickBodyButton('保存');
    expect(hdb.blacklist).toHaveLength(1);
    expect(document.body.textContent).toContain('请勿重复录入');
    // 新手机号：入库、录入人/本地时刻、留痕手机号掩码
    form.vm.$emit('update:modelValue', {
      ...(form.props('modelValue') as Record<string, any>),
      name: '新失信人',
      phone: '13911112222',
      reason: '伪造学历'
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.blacklist).toHaveLength(2);
    const added = hdb.blacklist[1];
    expect(added.name).toBe('新失信人');
    expect(added.createBy).toBe('HR');
    expect(added.createTime.startsWith(localTimestamp().slice(0, 10))).toBe(true);
    const log = hdb.changeLogs.find(l => l.entity === 'blacklist' && l.entityId === added.id && l.field === '新增');
    expect(log).toBeTruthy();
    expect(log!.after).toContain('139****2222');
    expect(log!.after).not.toContain('13911112222');
  });
  it('手机号列默认掩码，明文查看需点击并留痕', async () => {
    const wrapper = await mountLoaded(Blacklist);
    expect(wrapper.text()).toContain('137****0000');
    expect(wrapper.text()).not.toContain('13700000000');
    await clickWrapperButton(wrapper, '查看');
    expect(wrapper.text()).toContain('13700000000');
    expect(
      hdb.changeLogs.some(l => l.entity === 'blacklist' && l.entityId === 'BL1' && l.field === 'phone(明文查看)')
    ).toBe(true);
  });
  it('删除：先弹确认，确认后删除并可撤销', async () => {
    const wrapper = await mountLoaded(Blacklist);
    const delBtn = wrapper.findAll('tbody button').find((b: any) => b.text() === '删除');
    expect(delBtn).toBeTruthy();
    await delBtn!.trigger('click');
    await flushPromises();
    await nextTick();
    expect(document.body.textContent).toContain('移出黑名单');
    expect(hdb.blacklist).toHaveLength(1); // 未确认前不动数据
    await clickPopoverButton('删除');
    expect(hdb.blacklist).toHaveLength(0);
    expect(hdb.changeLogs.some(l => l.entity === 'blacklist' && l.entityId === 'BL1' && l.field === '删除')).toBe(true);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.blacklist).toHaveLength(1);
    expect(hdb.blacklist[0].id).toBe('BL1');
  });
  it('撤销删除：hrAdmin 撤销恢复并留痕（手机号掩码）；toast 存续期降为 employee 点撤销不恢复（R42）', async () => {
    const wrapper = await mountLoaded(Blacklist);
    const target = hdb.blacklist[0];
    await (wrapper.vm as any).removeBlacklist(target);
    await flushPromises();
    await nextTick();
    expect(hdb.blacklist).toHaveLength(0);
    // hrAdmin 撤销：恢复并补「撤销删除」留痕，手机号掩码不进台账明文
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.blacklist[0].id).toBe(target.id);
    const log = hdb.changeLogs.find(
      l => l.entity === 'blacklist' && l.entityId === target.id && l.field === '撤销删除'
    );
    expect(log).toBeTruthy();
    expect(log!.after).toContain(maskPhone(target.phone));
    expect(log!.after).not.toContain(target.phone);
    // 再删一次，toast 存续期角色切为 employee：点撤销被闭包权限复核拦截，零恢复零留痕
    await (wrapper.vm as any).removeBlacklist(target);
    await flushPromises();
    await nextTick();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.blacklist.some(b => b.id === target.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 直调保存/删除被拒零写入，授权收回即关弹窗（R31/R29）', async () => {
    const wrapper = await mountLoaded(Blacklist);
    (wrapper.vm as any).openCreate();
    await nextTick();
    expect((wrapper.vm as any).editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    // R29：授权收回即关闭残留编辑弹窗，页面落到无权限空态
    expect((wrapper.vm as any).editing).toBeNull();
    expect(wrapper.text()).toContain('无权限');
    const before = hdb.blacklist.length;
    // 残留调用路径：手工置入模型后直调保存，仍被权限门拒绝且零写入
    (wrapper.vm as any).editing = { name: '越权者', phone: '13900009999', reason: '越权', attachments: [] };
    await (wrapper.vm as any).saveBlacklist();
    expect(hdb.blacklist).toHaveLength(before);
    expect(document.body.textContent).toContain('无黑名单管理权限');
    await (wrapper.vm as any).removeBlacklist(hdb.blacklist[0]);
    expect(hdb.blacklist).toHaveLength(before);
    expect(document.body.textContent).toContain('无黑名单管理权限');
  });
});

describe('人才库（TC-CORE-28）', () => {
  it('演示态装载 8 条种子：来源文案与标签渲染', async () => {
    const wrapper = await mountLoaded(Talent);
    expect(hdb.talents).toHaveLength(8);
    expect(wrapper.findAll('tbody tr')).toHaveLength(8);
    const text = wrapper.text();
    expect(text).toContain('内部盘点');
    expect(text).toContain('外部候选');
    expect(text).toContain('高潜');
  });
  it('跟进追加：follows 增长 time/text/by 并留痕，空内容被拒', async () => {
    const wrapper = await mountLoaded(Talent);
    const followBtn = wrapper.findAll('tbody button').find((b: any) => b.text() === '跟进');
    expect(followBtn).toBeTruthy();
    await followBtn!.trigger('click');
    await flushPromises();
    await nextTick();
    expect(document.body.textContent).toContain('季度盘点跟进');
    // 空内容追加被拒，follows 不变
    (wrapper.vm as any).followText = '   ';
    await clickBodyButton('追加跟进');
    expect(hdb.talents[0].follows).toHaveLength(1);
    (wrapper.vm as any).followText = '电话初筛通过';
    await clickBodyButton('追加跟进');
    expect(hdb.talents[0].follows).toHaveLength(2);
    const last = hdb.talents[0].follows[1];
    expect(last.text).toBe('电话初筛通过');
    expect(last.by).toBe('HR');
    expect(last.time.startsWith(localTimestamp().slice(0, 10))).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'talent' && l.entityId === 'TL1' && l.field === '跟进')).toBe(true);
  });
  it('新建人才：表单保存入库、标签切分、留痕', async () => {
    const wrapper = await mountLoaded(Talent);
    await clickWrapperButton(wrapper, '新建人才');
    const form = wrapper.findComponent(HrForm);
    expect(form.exists()).toBe(true);
    form.vm.$emit('update:modelValue', {
      ...(form.props('modelValue') as Record<string, any>),
      name: '新候选',
      source: 'candidate',
      tagsText: '高潜, 关键岗位',
      performance: 'B',
      potential: '中'
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.talents).toHaveLength(9);
    const added = hdb.talents[8];
    expect(added.name).toBe('新候选');
    expect(added.source).toBe('candidate');
    expect(added.tags).toEqual(['高潜', '关键岗位']);
    expect(added.follows).toEqual([]);
    expect(hdb.changeLogs.some(l => l.entity === 'talent' && l.entityId === added.id && l.field === '新增')).toBe(true);
  });
  it('employee 页面级无权限、直调写被拒；deptManager 可见（R31）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Talent);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无权限');
    const before = hdb.talents.length;
    (wrapper.vm as any).editing = { name: '越权者', source: 'candidate', userId: null, tagsText: '' };
    await (wrapper.vm as any).saveTalent();
    expect(hdb.talents).toHaveLength(before);
    expect(document.body.textContent).toContain('无人才库管理权限');
    (wrapper.vm as any).following = 'TL1';
    (wrapper.vm as any).followText = '越权跟进';
    await (wrapper.vm as any).addFollow();
    expect(hdb.talents[0].follows).toHaveLength(1);
    expect(document.body.textContent).toContain('无人才库管理权限');
    // deptManager 持 TALENT_VIEW：页面可见
    setDemoRole('deptManager');
    await nextTick();
    expect(wrapper.text()).not.toContain('无权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(8);
  });
});

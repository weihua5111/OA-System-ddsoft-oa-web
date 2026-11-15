// tests/unit/views/hr/certificate.spec.ts
// 20261115-chenweihua：证照管理页面级契约（TC-CORE-29）+ 奖惩管理页面级契约（TC-CORE-28，同任务两页合测）：
// +30 天到期预警边界（CT1）、岗位必需证照缺证比对（P6 会计）、证照 CRUD 留痕与删除撤销、
// 奖惩单据全链路（草稿→送审→模拟审批→生效）；R31 写入口越权零写入（证照保存/删除、奖惩 submit/cancel/resubmit/生效）、
// R32 后台态生效状态门先于路由、新建走 hrCreate 不落本地。
// 测试侧兜底（组件本体不背，同 roster.spec.ts/onboarding.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth；
// 4) NModal/NDrawer/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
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
import { hrCreate, hrUpdate } from '@/service/api/hr';
import Certificate from '@/views/hr/core/certificate.vue';
import RewardPunishment from '@/views/hr/core/reward-punishment.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => ({ push: vi.fn() }) }));
// R32 用例需后台态鉴权放行以隔离权限门、专验状态门次序；默认 false 与先例一致（演示态不走 hasAuth）。
const authMock = vi.hoisted(() => ({ allow: false }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => authMock.allow }) }));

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
  NCheckbox,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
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
  authMock.allow = false;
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
// 弹窗/抽屉 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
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
// P6（会计）要求会计从业资格证；找一个 P6 且无该证的员工（种子 U6 等）。
function p6WithoutCert() {
  return hdb.employees.find(
    e => e.postId === 'P6' && !hdb.certificates.some(c => c.userId === e.id && c.type === '会计从业资格证')
  );
}

describe('证照管理（TC-CORE-29）', () => {
  it('到期预警列：+30 天证照标 expiring', async () => {
    setDemoMode(true);
    await reloadHrData();
    const wrapper = mountPage(Certificate);
    await nextTick();
    const rows = (wrapper.vm as any).certRows as any[];
    const boundary = rows.find(r => r.id === 'CT1');
    expect(boundary.alert).toBe('expiring');
  });
  it('岗位必需证照缺证提示', async () => {
    const wrapper = mountPage(Certificate);
    await nextTick();
    const emp = p6WithoutCert();
    expect(emp).toBeTruthy();
    if (emp) expect((wrapper.vm as any).missingCerts(emp.id)).toContain('会计从业资格证');
  });
  it('预警横幅计数与仅看预警筛选', async () => {
    const wrapper = await mountLoaded(Certificate);
    expect(wrapper.text()).toContain('30 天内到期 1 份');
    expect(wrapper.text()).toContain('即将到期');
    (wrapper.vm as any).alertOnly = true;
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
    expect(wrapper.text()).toContain('会计从业资格证');
  });
  it('新建证照：弹窗表单保存入库、留痕并消除缺证提示', async () => {
    const wrapper = await mountLoaded(Certificate);
    const emp = p6WithoutCert()!;
    await clickWrapperButton(wrapper, '新建证照');
    const form = wrapper.findComponent(HrForm);
    expect(form.exists()).toBe(true);
    form.vm.$emit('update:modelValue', {
      ...(form.props('modelValue') as Record<string, any>),
      userId: emp.id,
      type: '会计从业资格证',
      certNo: 'CERT-NEW',
      issuer: '财政局',
      issueDate: '2026-01-01',
      expireDate: '2031-01-01'
    });
    await nextTick();
    // 选中员工后弹窗内即提示其岗位尚缺的必需证照
    expect(document.body.textContent).toContain('尚缺');
    await clickBodyButton('保存');
    expect(hdb.certificates).toHaveLength(13);
    const added = hdb.certificates[12];
    expect(added.userId).toBe(emp.id);
    expect(added.type).toBe('会计从业资格证');
    expect((wrapper.vm as any).missingCerts(emp.id)).not.toContain('会计从业资格证');
    expect(hdb.changeLogs.some(l => l.entity === 'certificate' && l.entityId === added.id && l.field === '新增')).toBe(
      true
    );
  });
  it('编辑证照写回真源并留痕前后值', async () => {
    const wrapper = await mountLoaded(Certificate);
    const ct = hdb.certificates[1];
    (wrapper.vm as any).openEdit(ct);
    await nextTick();
    const form = wrapper.findComponent(HrForm);
    form.vm.$emit('update:modelValue', { ...(form.props('modelValue') as Record<string, any>), issuer: '新发证机关' });
    await nextTick();
    await clickBodyButton('保存');
    expect(ct.issuer).toBe('新发证机关');
    expect(
      hdb.changeLogs.some(
        l =>
          l.entity === 'certificate' && l.entityId === ct.id && l.field === '证照信息' && l.after.includes('新发证机关')
      )
    ).toBe(true);
  });
  it('删除证照：先弹确认，确认后删除并可撤销', async () => {
    const wrapper = await mountLoaded(Certificate);
    const delBtn = wrapper.findAll('tbody button').find((b: any) => b.text() === '删除');
    expect(delBtn).toBeTruthy();
    await delBtn!.trigger('click');
    await flushPromises();
    await nextTick();
    expect(document.body.textContent).toContain('删除证照');
    expect(hdb.certificates).toHaveLength(12); // 未确认前不动数据
    await clickPopoverButton('删除');
    expect(hdb.certificates).toHaveLength(11);
    expect(hdb.certificates.some(c => c.id === 'CT1')).toBe(false);
    expect(hdb.changeLogs.some(l => l.entity === 'certificate' && l.entityId === 'CT1' && l.field === '删除')).toBe(
      true
    );
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.certificates).toHaveLength(12);
    expect(hdb.certificates[0].id).toBe('CT1');
  });
  it('撤销删除：hrAdmin 撤销恢复并留痕；toast 存续期降为 employee 点撤销不恢复（R42）', async () => {
    const wrapper = await mountLoaded(Certificate);
    const target = hdb.certificates[0];
    await (wrapper.vm as any).removeCert(target);
    await flushPromises();
    await nextTick();
    expect(hdb.certificates.some(c => c.id === target.id)).toBe(false);
    // hrAdmin 撤销：恢复原位并补「撤销删除」留痕（记对象名）
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.certificates[0].id).toBe(target.id);
    const log = hdb.changeLogs.find(
      l => l.entity === 'certificate' && l.entityId === target.id && l.field === '撤销删除'
    );
    expect(log).toBeTruthy();
    expect(log!.after).toContain(target.type);
    // 再删一次，toast 存续期角色切为 employee：点撤销被闭包权限复核拦截，零恢复零留痕
    await (wrapper.vm as any).removeCert(target);
    await flushPromises();
    await nextTick();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.certificates.some(c => c.id === target.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无证照写入口，直调保存/删除被拒，编辑弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Certificate);
    await flushPromises();
    await nextTick();
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建证照')).toBe(false);
    expect(wrapper.findAll('tbody button')).toHaveLength(0);
    const before = hdb.certificates.length;
    await (wrapper.vm as any).removeCert(hdb.certificates[0]);
    expect(hdb.certificates).toHaveLength(before);
    expect(document.body.textContent).toContain('无证照编辑权限');
    (wrapper.vm as any).openCreate();
    expect((wrapper.vm as any).editing).toBeNull();
    // 残留调用路径：手工置入编辑模型后直调保存，仍被权限门拒绝且零写入
    (wrapper.vm as any).editing = {
      userId: 'U1',
      type: '身份证',
      certNo: '',
      issuer: '',
      issueDate: '',
      expireDate: '',
      attachments: []
    };
    await (wrapper.vm as any).saveCert();
    expect(hdb.certificates).toHaveLength(before);
    expect(document.body.textContent).toContain('无证照编辑权限');
    // 编辑面兜底：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭，不留残留编辑面
    setDemoRole('hrAdmin');
    await nextTick();
    (wrapper.vm as any).openEdit(hdb.certificates[0]);
    await nextTick();
    expect((wrapper.vm as any).editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect((wrapper.vm as any).editing).toBeNull();
  });
});

describe('奖惩管理（TC-CORE-28）', () => {
  it('演示态装载 6 条种子并显示类别文案', async () => {
    const wrapper = await mountLoaded(RewardPunishment);
    expect(hdb.rewardPunishments).toHaveLength(6);
    expect(wrapper.findAll('tbody tr')).toHaveLength(6);
    const text = wrapper.text();
    expect(text).toContain('奖励');
    expect(text).toContain('处分');
    expect(text).toContain('季度之星');
  });
  it('新建→提交→模拟审批→生效全链路（真实抽屉按钮）', async () => {
    const wrapper = await mountLoaded(RewardPunishment);
    await clickWrapperButton(wrapper, '新建奖惩单');
    expect(hdb.rewardPunishments).toHaveLength(7);
    const doc = hdb.rewardPunishments[6];
    expect(doc.status).toBe('draft');
    const form = wrapper.findComponent(HrForm);
    form.vm.$emit('update:modelValue', {
      ...(form.props('modelValue') as Record<string, any>),
      userId: 'U1',
      category: '季度之星',
      reason: '业绩突出',
      effectDate: '2026-11-15',
      amount: 2000
    });
    await nextTick();
    expect(doc.userId).toBe('U1');
    await clickBodyButton('提交送审');
    expect(doc.status).toBe('pending');
    await clickBodyButton('模拟审批通过');
    expect(doc.status).toBe('approved');
    await clickBodyButton('生效');
    expect(doc.status).toBe('effected');
    expect(
      hdb.changeLogs.some(
        l => l.entity === 'doc' && l.entityId === doc.id && l.before === 'approved' && l.after === 'effected'
      )
    ).toBe(true);
  });
  it('employee 提交送审被拒，cancel/resubmit 直调被拒（R31）', async () => {
    const wrapper = await mountLoaded(RewardPunishment);
    await clickWrapperButton(wrapper, '新建奖惩单');
    const doc = hdb.rewardPunishments[6];
    const form = wrapper.findComponent(HrForm);
    form.vm.$emit('update:modelValue', {
      ...(form.props('modelValue') as Record<string, any>),
      userId: 'U1',
      category: '季度之星',
      reason: '业绩突出',
      effectDate: '2026-11-15'
    });
    await nextTick();
    setDemoRole('employee');
    await nextTick();
    toasts.value = [];
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    await clickBodyButton('提交送审');
    expect(doc.status).toBe('draft');
    expect(document.body.textContent).toContain('无奖惩单据操作权限');
    await (wrapper.vm as any).onAction('cancel');
    expect(doc.status).toBe('draft');
    doc.status = 'rejected';
    await (wrapper.vm as any).onAction('resubmit');
    expect(doc.status).toBe('rejected');
  });
  it('employee 生效被拒：状态保持 approved（R31）', async () => {
    const wrapper = await mountLoaded(RewardPunishment);
    await clickWrapperButton(wrapper, '新建奖惩单');
    const doc = hdb.rewardPunishments[6];
    const form = wrapper.findComponent(HrForm);
    form.vm.$emit('update:modelValue', {
      ...(form.props('modelValue') as Record<string, any>),
      userId: 'U1',
      category: '季度之星',
      reason: '业绩突出',
      effectDate: '2026-11-15'
    });
    await nextTick();
    await clickBodyButton('提交送审');
    await clickBodyButton('模拟审批通过');
    expect(doc.status).toBe('approved');
    setDemoRole('employee');
    await nextTick();
    toasts.value = [];
    await (wrapper.vm as any).effectDoc(doc);
    expect(doc.status).toBe('approved');
    expect(document.body.textContent).toContain('无奖惩生效权限');
  });
  it('后台态生效状态门先于路由：draft 单拒绝且不发出 hrUpdate（R32）', async () => {
    const wrapper = await mountLoaded(RewardPunishment);
    await clickWrapperButton(wrapper, '新建奖惩单');
    const doc = hdb.rewardPunishments[6];
    authMock.allow = true; // 后台态鉴权放行，隔离权限门，专验状态门在 backendWrite 之前
    setDemoMode(false);
    vi.mocked(hrUpdate).mockClear();
    toasts.value = [];
    await (wrapper.vm as any).effectDoc(doc);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(doc.status).toBe('draft');
    expect(document.body.textContent).toContain('仅已审批通过的奖惩单可生效');
    setDemoMode(true);
  });
  it('后台态新建走 hrCreate，不落本地（R32 路由）', async () => {
    const wrapper = await mountLoaded(RewardPunishment);
    authMock.allow = true;
    setDemoMode(false);
    vi.mocked(hrCreate).mockClear();
    await (wrapper.vm as any).onCreate();
    expect(hrCreate).toHaveBeenCalledWith('rewardPunishment', expect.objectContaining({ status: 'draft' }));
    // 回填以 hrList mock 的 [] 为准，本地不得 push 新行
    expect(hdb.rewardPunishments).toHaveLength(0);
    setDemoMode(true);
  });
});

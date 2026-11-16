// tests/unit/views/hr/rec-candidate.spec.ts
// 20261116-chenweihua：候选人 + 面试页面级契约（P3 Task 5，同任务两页合测，FR-REC-03/04 / TC-REC-04）：
// 候选人简历录入（分节表单+附件 resumeUrl）/渠道标签/黑名单命中消费 P0 blacklistHit（BL1 手机 13700000000 靶，
// 命中提示+BLACKLIST_VIEW 授权可见原因）/手机邮箱去重/人才库沉淀（hdb.talents source=candidate 姓名对齐，
// 编辑同步、未沉淀者补沉淀）/被面试或 Offer 引用禁删；
// 面试轮次 1-3/面试官指派/时间地点/同候选人同职位轮次去重/评价表（维度评分行项目+评语 0-100 门）/
// 状态机 scheduled→done→passed/failed（评价登记即 done）/评价与结果沉淀候选人时间线（logChange sourceDoc）。
// R31 写入口越权零写入、R29 授权收回关弹窗、R44 in-flight 并发守卫、后台态 syncFailed 失败链可重试且草稿 id 复用。
// 测试侧兜底（组件本体不背，同 rec-demand.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例 allow/codes 放行）；
// 4) NModal/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body；
// 5) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 经验），还原真 Transition。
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
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import * as authModule from '@/hooks/business/auth';
import Candidate from '@/views/hr/recruit/candidate.vue';
import Interview from '@/views/hr/recruit/interview.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

// 测试替身导出 setAuthMock（真模块无此导出，cast 取用避免 TS2305）。
const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => routerMock }));
// 后台态鉴权可控且响应式：默认拒绝；allow=true 全放行或 codes 精确授予。状态用 vue ref 承载：
// 页面 canView/canEdit computed 在求值期读 hasAuth，授权变更须触发失效重算（pay-social 先例）。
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
  NTooltip,
  NUpload
};

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoMode(true);
  setDemoRole('hrAdmin');
  setAuth(false, null);
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrRemove).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'RecCandidateHost', render: () => h(page) }), {
    attachTo: document.body,
    global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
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
function emitForm(wrapper: any, patch: Record<string, any>) {
  const form = wrapper.findComponent(HrForm);
  expect(form.exists()).toBe(true);
  form.vm.$emit('update:modelValue', { ...(form.props('modelValue') as Record<string, any>), ...patch });
}

// 手机/邮箱特征值避开种子（135 段/candidateN@example.com），去重与命中用例互不串扰。
const NEW_CANDIDATE = {
  name: '测试候选甲',
  phone: '13912345678',
  email: 'test-cand-a@example.com',
  channel: '内推',
  tagsText: '高潜、资深',
  resumeFiles: [{ name: '简历甲.pdf', url: 'demo://简历甲.pdf' }]
};
// CA20 无种子面试（种子仅 CA2-CA11），轮次去重靶由本用例自建。
const NEW_INTERVIEW = {
  candidateId: 'CA20',
  postingId: 'JP1',
  round: 1,
  interviewerId: 'U2',
  date: '2026-12-20',
  clock: '09:30',
  location: '视频面试'
};
const EVAL_PATCH = {
  scores: [
    { dimension: '专业能力', score: 88 },
    { dimension: '沟通协作', score: 92 }
  ],
  comment: '表现优秀，建议进入下一轮（测试）'
};

describe('候选人（P3 Task 5，FR-REC-03 / TC-REC-04）', () => {
  it('演示态装载 50 条候选人（分页 20 行）；CA1 黑名单命中标记；手机列掩码', async () => {
    const wrapper = await mountLoaded(Candidate);
    expect(hdb.candidates).toHaveLength(50);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    const rows = (wrapper.vm as any).candidateRows as any[];
    expect(rows[0].hitText).toBe('黑名单命中');
    expect(rows[1].talentText).toBe('已沉淀'); // CA2 → TL5
    expect(wrapper.text()).toContain('137****0000'); // 手机掩码，明文不进列表
    expect(wrapper.text()).not.toContain('13700000000');
    expect(wrapper.text()).toContain('黑名单命中');
  });
  it('新建候选人：草稿 id 一次生成+附件 resumeUrl+标签拆分+留痕手机掩码+人才库沉淀（source=candidate 姓名对齐）', async () => {
    const wrapper = await mountLoaded(Candidate);
    await clickWrapperButton(wrapper, '新建候选人');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.id;
    expect(draftId).toBeTruthy();
    expect(vm.editing.talentId).toBeTruthy(); // 沉淀人才 id 同口径一次生成
    emitForm(wrapper, NEW_CANDIDATE);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.candidates).toHaveLength(51);
    const added = hdb.candidates[50];
    expect(added.id).toBe(draftId);
    expect(added.name).toBe('测试候选甲');
    expect(added.resumeUrl).toBe('demo://简历甲.pdf');
    expect(added.tags).toEqual(['高潜', '资深']);
    expect(added.blacklistHit).toBe(false);
    expect(added.createTime).toBeTruthy();
    // 人才库沉淀：hdb.talents 追加 source=candidate，姓名对齐，candidate.talentId 回填
    expect(hdb.talents).toHaveLength(9);
    const talent = hdb.talents.find(t => t.id === added.talentId)!;
    expect(talent.source).toBe('candidate');
    expect(talent.name).toBe('测试候选甲');
    expect(talent.tags).toEqual(['高潜', '资深']);
    const log = hdb.changeLogs.find(l => l.entity === 'candidate' && l.entityId === added.id && l.field === '新增')!;
    expect(log.after).toContain('139****5678');
    expect(log.after).not.toContain('13912345678'); // 敏感明文不进变更台账
    expect(hdb.changeLogs.some(l => l.entity === 'talent' && l.entityId === talent.id)).toBe(true);
    expect(vm.editing).toBeNull();
  });
  it('黑名单命中（BL1 手机 13700000000）：命中提示+hrAdmin 可见原因；保存 blacklistHit=true；无 BLACKLIST_VIEW 原因授权可见', async () => {
    const wrapper = await mountLoaded(Candidate);
    // 挪走 CA1 占用的 BL1 手机，让新建路径可合法携该手机（去重门与命中门各自独立验证）
    hdb.candidates[0].phone = '13600000099';
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, { ...NEW_CANDIDATE, phone: '13700000000' });
    await nextTick();
    expect(vm.phoneHit?.id).toBe('BL1');
    expect(document.body.textContent).toContain('命中黑名单');
    expect(document.body.textContent).toContain('严重违纪（演示数据）'); // hrAdmin 全权可见原因
    await clickBodyButton('保存');
    expect(hdb.candidates).toHaveLength(51);
    expect(hdb.candidates[50].blacklistHit).toBe(true);
    expect(toasts.value.some(t => t.type === 'warning' && t.text.includes('黑名单'))).toBe(true);
    // 原因授权门：仅 REC_VIEW+REC_EDIT（无 BLACKLIST_VIEW）→ 提示仍在、原因不可见
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.REC_VIEW, HR_PERMS.REC_EDIT]));
    await nextTick();
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, { ...NEW_CANDIDATE, phone: '13700000000' });
    await nextTick();
    expect(vm.phoneHit?.id).toBe('BL1');
    expect(document.body.textContent).toContain('命中黑名单');
    expect(document.body.textContent).toContain('原因授权可见');
    expect(document.body.textContent).not.toContain('严重违纪（演示数据）');
  });
  it('去重：手机/邮箱与既有候选人重复拒保存零写入零沉淀；编辑自身同值放行', async () => {
    const wrapper = await mountLoaded(Candidate);
    const vm = wrapper.vm as any;
    const ca2 = hdb.candidates.find(c => c.id === 'CA2')!;
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, { ...NEW_CANDIDATE, phone: ca2.phone });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.candidates).toHaveLength(50);
    expect(document.body.textContent).toContain('该手机号已存在候选人档案');
    emitForm(wrapper, { ...NEW_CANDIDATE, email: ca2.email });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.candidates).toHaveLength(50);
    expect(document.body.textContent).toContain('该邮箱已存在候选人档案');
    expect(hdb.talents).toHaveLength(8); // 拒绝路径零沉淀
    // 编辑自身：手机邮箱不变不算重复
    vm.openEdit(ca2);
    await nextTick();
    emitForm(wrapper, { name: '外部候选一（测试）' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.candidates).toHaveLength(50);
    expect(ca2.name).toBe('外部候选一（测试）');
  });
  it('数据门：坏手机/坏邮箱/空白姓名拒保存零写入', async () => {
    const wrapper = await mountLoaded(Candidate);
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, { ...NEW_CANDIDATE, phone: '12345' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('手机号须为 11 位大陆手机号');
    emitForm(wrapper, { ...NEW_CANDIDATE, email: 'bad-email' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('邮箱格式不正确');
    emitForm(wrapper, { ...NEW_CANDIDATE, name: '   ' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('姓名必填');
    expect(hdb.candidates).toHaveLength(50);
    expect(hdb.talents).toHaveLength(8);
  });
  it('编辑沉淀对齐：CA2 改名同步 TL5 姓名/标签；CA5 未沉淀者编辑保存补沉淀并回填 talentId', async () => {
    const wrapper = await mountLoaded(Candidate);
    const vm = wrapper.vm as any;
    const ca2 = hdb.candidates.find(c => c.id === 'CA2')!;
    vm.openEdit(ca2);
    await nextTick();
    expect(vm.editing.name).toBe(ca2.name);
    emitForm(wrapper, { name: '外部候选一改', tagsText: '高潜、关键岗位' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.candidates).toHaveLength(50);
    expect(hdb.talents).toHaveLength(8);
    const tl5 = hdb.talents.find(t => t.id === 'TL5')!;
    expect(tl5.name).toBe('外部候选一改'); // 姓名对齐，杜绝同 talentId 双姓名
    expect(tl5.tags).toEqual(['高潜', '关键岗位']);
    expect(hdb.changeLogs.some(l => l.entity === 'candidate' && l.entityId === 'CA2' && l.field === '编辑')).toBe(true);
    // CA5 种子 talentId 空（入职双投影限制）→ 编辑保存补沉淀
    const ca5 = hdb.candidates.find(c => c.id === 'CA5')!;
    expect(ca5.talentId).toBe('');
    vm.openEdit(ca5);
    await nextTick();
    expect(vm.editing.talentId).toBeTruthy();
    emitForm(wrapper, { tagsText: '待入职' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.talents).toHaveLength(9);
    expect(ca5.talentId).toBeTruthy();
    const fresh = hdb.talents.find(t => t.id === ca5.talentId)!;
    expect(fresh.source).toBe('candidate');
    expect(fresh.name).toBe(ca5.name);
  });
  it('引用禁删：CA2 被面试引用删除被拒；新建无引用候选人删除+撤销（R42 降权撤销被拦）；沉淀不随删除回收', async () => {
    const wrapper = await mountLoaded(Candidate);
    const vm = wrapper.vm as any;
    expect(hdb.interviews.some(iv => iv.candidateId === 'CA2')).toBe(true);
    await vm.removeCandidate(hdb.candidates.find(c => c.id === 'CA2')!);
    await flushPromises();
    expect(hdb.candidates).toHaveLength(50);
    expect(document.body.textContent).toContain('条面试或 Offer 记录引用，禁止删除');
    expect(hdb.changeLogs.some(l => l.entity === 'candidate' && l.field === '删除')).toBe(false);
    // 新建无引用候选人 → 删除 + 撤销
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_CANDIDATE);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.candidates[50];
    await vm.removeCandidate(added);
    await flushPromises();
    expect(hdb.candidates).toHaveLength(50);
    expect(hdb.talents).toHaveLength(9); // 人才库是独立资产，不随候选人删除回收
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.candidates).toHaveLength(51);
    expect(hdb.candidates[50].id).toBe(added.id);
    expect(
      hdb.changeLogs.some(l => l.entity === 'candidate' && l.entityId === added.id && l.field === '撤销删除')
    ).toBe(true);
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截，零恢复零留痕
    await vm.removeCandidate(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.entity === 'candidate' && l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.candidates.some(c => c.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.entity === 'candidate' && l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无页面可见性与写入口（R31/R29）；deptManager 只读无写入口', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Candidate);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无招聘查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    // 残留调用路径：手工置入模型后直调写入口，均被权限门拒绝且零写入
    vm.editing = { ...NEW_CANDIDATE };
    await vm.saveCandidate();
    await vm.removeCandidate(hdb.candidates.find(c => c.id === 'CA2')!);
    expect(hdb.candidates).toHaveLength(50);
    expect(hdb.talents).toHaveLength(8);
    expect(document.body.textContent).toContain('无招聘编辑权限');
    // R29：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    expect(vm.editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.editing).toBeNull();
    // deptManager：REC_VIEW 只读，列表可见但无新建按钮，直调保存被拒
    setDemoRole('deptManager');
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建候选人')).toBe(false);
    vm.editing = { ...NEW_CANDIDATE };
    await vm.saveCandidate();
    expect(hdb.candidates).toHaveLength(50);
  });
  it('后台态新建失败链：syncFailed 不本地双写，重试复用草稿 id；成功后人才沉淀走后台不本地留痕', async () => {
    const wrapper = await mountLoaded(Candidate);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      candidate: hdb.candidates.map(c => ({ ...c })),
      talent: hdb.talents.map(t => ({ ...t }))
    };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'candidate' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_CANDIDATE);
    await nextTick();
    await clickBodyButton('保存');
    expect(vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'candidate')).toHaveLength(1);
    expect(vi.mocked(hrCreate).mock.calls.some(c => c[0] === 'talent')).toBe(false); // 主单失败不沉淀
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    const candCalls = vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'candidate');
    expect(candCalls).toHaveLength(2);
    const firstId = (candCalls[0][1] as any).id;
    expect((candCalls[1][1] as any).id).toBe(firstId); // 草稿 id 一次生成重试复用
    const talentCall = vi.mocked(hrCreate).mock.calls.find(c => c[0] === 'talent')!;
    expect((talentCall[1] as any).source).toBe('candidate');
    expect((talentCall[1] as any).name).toBe('测试候选甲');
    expect(hdb.candidates.some(c => c.id === firstId)).toBe(true);
    expect(hdb.talents.some(t => t.id === (talentCall[1] as any).id)).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'candidate' || l.entity === 'talent')).toBe(false); // 后台态不本地留痕
  });
  it('后台态 candidate 成功+talent 失败：不关弹窗转编辑态引导补沉淀，重试防同 id 二次 create', async () => {
    const wrapper = await mountLoaded(Candidate);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      candidate: hdb.candidates.map(c => ({ ...c })),
      talent: hdb.talents.map(t => ({ ...t }))
    };
    let talentFailOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'talent' && talentFailOnce) {
        talentFailOnce = false;
        throw new Error('talent backend down');
      }
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    const draftId = vm.editing.id;
    const talentId = vm.editing.talentId;
    emitForm(wrapper, NEW_CANDIDATE);
    await nextTick();
    await clickBodyButton('保存');
    // 主单已落库、talent 笔失败：不得关弹窗显示成功语义，须留明确错误与重试路径
    expect(hdb.candidates.some(c => c.id === draftId)).toBe(true);
    expect(hdb.talents.some(t => t.id === talentId)).toBe(false); // 悬空窗口仅允许存在于失败引导期
    expect(vm.editing).toBeTruthy();
    expect(vm.editingId).toBe(draftId); // 转编辑态：重试主单走 update，防同 id 二次 create
    expect(document.body.textContent).toContain('编辑候选人');
    expect(toasts.value.some(t => t.type === 'error' && t.text.includes('人才库沉淀失败'))).toBe(true);
    expect(toasts.value.some(t => t.text.includes('已建档并沉淀'))).toBe(false);
    // 重试：主单 update 同 id + talent 复用同 id create，成功后人才库补齐、悬空消除
    await clickBodyButton('保存');
    expect(vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'candidate')).toHaveLength(1);
    const updateCalls = vi.mocked(hrUpdate).mock.calls.filter(c => c[0] === 'candidate');
    expect(updateCalls).toHaveLength(1);
    expect((updateCalls[0][1] as any).id).toBe(draftId);
    const talentCalls = vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'talent');
    expect(talentCalls).toHaveLength(2);
    expect((talentCalls[1][1] as any).id).toBe(talentId);
    expect(hdb.talents.some(t => t.id === talentId)).toBe(true);
    expect(hdb.candidates.find(c => c.id === draftId)!.talentId).toBe(talentId);
    expect(vm.editing).toBeNull();
    expect(vm.editingId).toBeNull();
  });
  it('后台态 in-flight 守卫拒绝并发保存（R44）', async () => {
    const wrapper = await mountLoaded(Candidate);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      candidate: hdb.candidates.map(c => ({ ...c })),
      talent: hdb.talents.map(t => ({ ...t }))
    };
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_CANDIDATE);
    await nextTick();
    const p1 = vm.saveCandidate();
    const p2 = vm.saveCandidate(); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'candidate')).toHaveLength(1);
    expect(toasts.value.some(t => t.text === '候选人写入进行中')).toBe(true);
  });
});

describe('面试（P3 Task 5，FR-REC-04）', () => {
  it('演示态装载 30 场面试（分页 20 行）：候选人/职位/轮次/面试官/状态/均分渲染', async () => {
    const wrapper = await mountLoaded(Interview);
    expect(hdb.interviews).toHaveLength(30);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    const rows = (wrapper.vm as any).interviewRows as any[];
    expect(rows[0].candidateName).toBe(hdb.candidates.find(c => c.id === 'CA2')!.name);
    expect(rows[0].roundText).toBe('第1轮');
    expect(rows[0].interviewerName).toBe(hdb.employees.find(e => e.id === rows[0].interviewerId)!.name);
    expect(rows[0].statusText).toBe('已通过'); // IV1 passed
    expect(rows[0].scoreText).not.toBe('—'); // 已评价有均分
    const iv30 = rows.find(r => r.id === 'IV30');
    expect(iv30.statusText).toBe('已排期'); // 种子仅末位终面（c9 无 Offer）为 scheduled
    expect(iv30.scoreText).toBe('—'); // 未评价
  });
  it('新建面试：scheduled 落库+时间合成+留痕；同候选人同职位轮次重复拒绝', async () => {
    const wrapper = await mountLoaded(Interview);
    await clickWrapperButton(wrapper, '新建面试');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.id;
    expect(draftId).toBeTruthy();
    emitForm(wrapper, NEW_INTERVIEW);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.interviews).toHaveLength(31);
    const added = hdb.interviews[30];
    expect(added.id).toBe(draftId);
    expect(added.status).toBe('scheduled');
    expect(added.time).toBe('2026-12-20 09:30:00');
    expect(added.scores).toEqual([]);
    expect(added.comment).toBe('');
    expect(hdb.changeLogs.some(l => l.entity === 'interview' && l.entityId === added.id && l.field === '新增')).toBe(
      true
    );
    expect(vm.editing).toBeNull();
    // 同候选人同职位同轮次去重
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_INTERVIEW);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.interviews).toHaveLength(31);
    expect(document.body.textContent).toContain('已存在此职位第1轮面试');
  });
  it('数据门：轮次越界/不存在候选人职位面试官/坏时间坏日期拒保存零写入', async () => {
    const wrapper = await mountLoaded(Interview);
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    for (const badRound of [0, 4, 1.5]) {
      emitForm(wrapper, { ...NEW_INTERVIEW, round: badRound });
      await nextTick();
      await clickBodyButton('保存');
      expect(document.body.textContent).toContain('轮次须为 1-3');
    }
    emitForm(wrapper, { ...NEW_INTERVIEW, candidateId: 'CA999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('候选人不存在');
    emitForm(wrapper, { ...NEW_INTERVIEW, postingId: 'JP999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('职位不存在');
    emitForm(wrapper, { ...NEW_INTERVIEW, interviewerId: 'U9999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('面试官不存在');
    emitForm(wrapper, { ...NEW_INTERVIEW, clock: '25:00' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('时间须为 HH:mm 格式');
    emitForm(wrapper, { ...NEW_INTERVIEW, date: '2026-13-40' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('面试日期须为有效日期');
    expect(hdb.interviews).toHaveLength(30);
  });
  it('编辑已排期面试：时间/地点/面试官写回真源+留痕；非 scheduled 拒绝编辑', async () => {
    const wrapper = await mountLoaded(Interview);
    const vm = wrapper.vm as any;
    const iv30 = hdb.interviews.find(iv => iv.id === 'IV30')!;
    vm.openEdit(iv30);
    await nextTick();
    expect(vm.editing.date).toBe(iv30.time.slice(0, 10));
    expect(vm.editing.clock).toBe(iv30.time.slice(11, 16));
    emitForm(wrapper, { location: '总部A会议室', clock: '15:00', interviewerId: 'U3' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.interviews).toHaveLength(30);
    expect(iv30.location).toBe('总部A会议室');
    expect(iv30.time).toBe(`${iv30.time.slice(0, 10)} 15:00:00`);
    expect(iv30.interviewerId).toBe('U3');
    expect(hdb.changeLogs.some(l => l.entity === 'interview' && l.entityId === 'IV30' && l.field === '编辑')).toBe(
      true
    );
    // IV3 done（OFR1 draft 推导）拒绝编辑
    vm.openEdit(hdb.interviews.find(iv => iv.id === 'IV3')!);
    await nextTick();
    expect(vm.editing).toBeNull();
    expect(document.body.textContent).toContain('仅已排期面试可编辑');
  });
  it('评价表：维度评分+评语登记 → done+评分落库+候选人时间线沉淀（sourceDoc 面试 id）', async () => {
    const wrapper = await mountLoaded(Interview);
    const vm = wrapper.vm as any;
    const iv30 = hdb.interviews.find(iv => iv.id === 'IV30')!;
    vm.openEval(iv30);
    await nextTick();
    expect(vm.evalTarget).toBe('IV30');
    emitForm(wrapper, EVAL_PATCH);
    await nextTick();
    await clickBodyButton('提交评价');
    expect(iv30.status).toBe('done');
    expect(iv30.scores).toEqual(EVAL_PATCH.scores);
    expect(iv30.comment).toBe(EVAL_PATCH.comment);
    const statusLog = hdb.changeLogs.find(
      l => l.entity === 'interview' && l.entityId === 'IV30' && l.field === '状态'
    )!;
    expect(statusLog.before).toBe('scheduled');
    expect(statusLog.after).toBe('done');
    // 评价沉淀候选人时间线：entity=candidate、sourceDoc=面试 id、含轮次/均分/评语
    const timeline = hdb.changeLogs.find(
      l => l.entity === 'candidate' && l.entityId === 'CA11' && l.field === '面试评价'
    )!;
    expect(timeline.sourceDoc).toBe('IV30');
    expect(timeline.after).toContain('第3轮');
    expect(timeline.after).toContain('90'); // (88+92)/2
    expect(timeline.after).toContain(EVAL_PATCH.comment);
    expect(vm.evalTarget).toBeNull();
    // 已 done 不可再登记评价
    vm.openEval(iv30);
    await nextTick();
    expect(vm.evalTarget).toBeNull();
    expect(document.body.textContent).toContain('仅已排期面试可登记评价');
  });
  it('评价数据门：空行/空维度/得分越界或 NaN/空白评语拒绝零写入', async () => {
    const wrapper = await mountLoaded(Interview);
    const vm = wrapper.vm as any;
    // 自建一场排期面试作评价靶（顺带覆盖新建→评价链路），不依赖种子 IV30 的单一 scheduled 态。
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_INTERVIEW);
    await nextTick();
    await clickBodyButton('保存');
    const target = hdb.interviews[30];
    vm.openEval(target);
    await nextTick();
    emitForm(wrapper, { scores: [], comment: 'x' });
    await nextTick();
    await clickBodyButton('提交评价');
    expect(document.body.textContent).toContain('至少一条维度评分');
    emitForm(wrapper, { scores: [{ dimension: '  ', score: 80 }], comment: 'x' });
    await nextTick();
    await clickBodyButton('提交评价');
    expect(document.body.textContent).toContain('评分维度必填');
    for (const badScore of [101, -1, Number.NaN]) {
      // NaN 只能残留模型构造（NInputNumber 清空产 null 同被拦）；直调后复位避免非法值进入渲染。
      Object.assign(vm.evalModel, { scores: [{ dimension: '专业能力', score: badScore }], comment: 'x' });
      const pending = vm.saveEval();
      vm.evalModel.scores = [{ dimension: '专业能力', score: 80 }];
      await pending;
      await nextTick();
      expect(document.body.textContent).toContain('得分须为 0-100 的数字');
    }
    emitForm(wrapper, { ...EVAL_PATCH, comment: '   ' });
    await nextTick();
    await clickBodyButton('提交评价');
    expect(document.body.textContent).toContain('评语必填');
    expect(target.status).toBe('scheduled');
    expect(target.scores).toEqual([]);
    expect(hdb.changeLogs.some(l => l.entity === 'candidate' && l.field === '面试评价')).toBe(false);
  });
  it('状态机：done→passed/failed 留痕+候选人结果时间线；scheduled 不可直接 pass；终态拒绝一切迁移', async () => {
    const wrapper = await mountLoaded(Interview);
    const vm = wrapper.vm as any;
    const iv3 = hdb.interviews.find(iv => iv.id === 'IV3')!; // done
    const iv6 = hdb.interviews.find(iv => iv.id === 'IV6')!; // done
    const iv30 = hdb.interviews.find(iv => iv.id === 'IV30')!; // scheduled
    await vm.interviewAction(iv30, 'pass'); // scheduled 须先登记评价
    expect(iv30.status).toBe('scheduled');
    expect(document.body.textContent).toContain('不允许');
    await vm.interviewAction(iv3, 'pass');
    expect(iv3.status).toBe('passed');
    const resultLog = hdb.changeLogs.find(
      l => l.entity === 'candidate' && l.entityId === 'CA2' && l.field === '面试结果'
    )!;
    expect(resultLog.sourceDoc).toBe('IV3');
    expect(resultLog.after).toContain('通过');
    await vm.interviewAction(iv6, 'fail');
    expect(iv6.status).toBe('failed');
    for (const action of ['pass', 'fail'] as const) {
      await vm.interviewAction(iv3, action);
      await vm.interviewAction(iv6, action);
    }
    expect(iv3.status).toBe('passed');
    expect(iv6.status).toBe('failed');
    const logs = hdb.changeLogs.filter(l => l.entity === 'interview' && l.entityId === 'IV3' && l.field === '状态');
    expect(logs).toHaveLength(1); // 非法迁移零留痕
  });
  it('删除：仅 scheduled 可删+撤销恢复；已评价面试禁删', async () => {
    const wrapper = await mountLoaded(Interview);
    const vm = wrapper.vm as any;
    await vm.removeInterview(hdb.interviews.find(iv => iv.id === 'IV1')!); // passed
    await flushPromises();
    expect(hdb.interviews).toHaveLength(30);
    expect(document.body.textContent).toContain('仅已排期面试可删除');
    const iv30 = hdb.interviews.find(iv => iv.id === 'IV30')!;
    await vm.removeInterview(iv30);
    await flushPromises();
    expect(hdb.interviews).toHaveLength(29);
    expect(hdb.changeLogs.some(l => l.entity === 'interview' && l.entityId === 'IV30' && l.field === '删除')).toBe(
      true
    );
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.interviews).toHaveLength(30);
    expect(hdb.interviews.some(iv => iv.id === 'IV30')).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'interview' && l.entityId === 'IV30' && l.field === '撤销删除')).toBe(
      true
    );
  });
  it('employee 无页面可见性与写入口（R31/R29）；deptManager 只读；评价入口同被拦', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Interview);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无招聘查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    vm.openEval(hdb.interviews.find(iv => iv.id === 'IV30')!);
    expect(vm.evalTarget).toBeNull();
    // 残留调用路径：手工置入模型后直调写入口，均被权限门拒绝且零写入
    vm.editing = { ...NEW_INTERVIEW };
    await vm.saveInterview();
    vm.evalTarget = 'IV30';
    vm.evalModel = { ...EVAL_PATCH };
    await vm.saveEval();
    await vm.interviewAction(
      hdb.interviews.find(iv => iv.id === 'IV3')!,
      'pass'
    );
    await vm.removeInterview(hdb.interviews.find(iv => iv.id === 'IV30')!);
    expect(hdb.interviews).toHaveLength(30);
    expect(hdb.interviews.find(iv => iv.id === 'IV3')!.status).toBe('done');
    expect(hdb.interviews.find(iv => iv.id === 'IV30')!.status).toBe('scheduled');
    expect(document.body.textContent).toContain('无招聘编辑权限');
    // R29：hrAdmin 打开评价弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openEval(hdb.interviews.find(iv => iv.id === 'IV30')!);
    await nextTick();
    expect(vm.evalTarget).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.evalTarget).toBeNull();
    // deptManager：REC_VIEW 只读
    setDemoRole('deptManager');
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建面试')).toBe(false);
    vm.editing = { ...NEW_INTERVIEW };
    await vm.saveInterview();
    expect(hdb.interviews).toHaveLength(30);
  });
  it('后台态评价失败链：syncFailed 不本地双写，重试成功；in-flight 守卫拒绝并发（R44）', async () => {
    const wrapper = await mountLoaded(Interview);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { interview: hdb.interviews.map(iv => ({ ...iv })) };
    let failOnce = true;
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'interview' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openEval(hdb.interviews.find(iv => iv.id === 'IV30')!);
    await nextTick();
    emitForm(wrapper, EVAL_PATCH);
    await nextTick();
    await clickBodyButton('提交评价');
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(vm.evalTarget).toBe('IV30'); // 失败保留弹窗可重试
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('提交评价');
    expect(hrUpdate).toHaveBeenCalledTimes(2);
    expect((vi.mocked(hrUpdate).mock.calls[1][1] as any).id).toBe('IV30');
    expect(hdb.interviews.find(iv => iv.id === 'IV30')!.status).toBe('done');
    expect(vm.evalTarget).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'interview' || l.field === '面试评价')).toBe(false); // 后台态不本地留痕
    // R44：状态流转 in-flight 并发拒绝
    const iv3 = hdb.interviews.find(iv => iv.id === 'IV3')!;
    const p1 = vm.interviewAction(iv3, 'pass');
    const p2 = vm.interviewAction(iv3, 'pass');
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(vi.mocked(hrUpdate).mock.calls.filter(c => (c[1] as any).id === 'IV3')).toHaveLength(1);
    expect(toasts.value.some(t => t.text === '面试写入进行中')).toBe(true);
    expect(hdb.interviews.find(iv => iv.id === 'IV3')!.status).toBe('passed');
  });
});

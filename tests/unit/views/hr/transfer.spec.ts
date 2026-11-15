// tests/unit/views/hr/transfer.spec.ts
// 20261115-chenweihua：人事异动页面级契约（审查 R35/R36）：
// R35——HrForm 全量 emit 携带变更前 after_* 值：首次选员工后 after=该员工当前值（非空/0），
// 草稿中途换员工后 after 不携带前一员工拟定值；
// R36——types 由 before/after 差异自动推导（改新部门含 dept、未改薪资不含 salary），
// 编辑态表单不再提供 type_* 手勾入口。
// 测试侧兜底与 onboarding.spec.ts 先例同口径：注册真 N* 组件（R6 只禁组件本体手动 import）、
// ResizeObserver stub、mock useAuth 截断 import 链；模型写回经 HrForm 受控契约（全量 emit）驱动。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Transfer from '@/views/hr/core/transfer.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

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
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip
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
});

function mountTransfer() {
  const host = mount(defineComponent({ name: 'TransferHost', render: () => h(Transfer) }), {
    attachTo: document.body,
    global: { components: naiveComponents }
  });
  wrappers.push(host);
  return host.findComponent(Transfer);
}
function latestSalary(userId: string): number {
  const last = hdb.salaryHistory
    .filter(s => s.userId === userId)
    .sort((a, b) => a.effectDate.localeCompare(b.effectDate))
    .pop();
  return last?.salary ?? 0;
}
// HrForm setField 契约：全量 emit（{ ...modelValue, [key]: v }），页面适配器必须自行防陈旧键。
async function emitModel(wrapper: ReturnType<typeof mountTransfer>, patch: Record<string, any>) {
  const form = wrapper.findComponent(HrForm);
  expect(form.exists()).toBe(true);
  form.vm.$emit('update:modelValue', { ...(form.props('modelValue') as Record<string, any>), ...patch });
  await nextTick();
}
async function newDraft(wrapper: ReturnType<typeof mountTransfer>) {
  await (wrapper.vm as any).onCreate();
  await flushPromises();
  await nextTick();
  return hdb.transfers[hdb.transfers.length - 1];
}

describe('人事异动页面（R35/R36）', () => {
  it('R35：首次选员工后 after=该员工当前值（非空/0）', async () => {
    await reloadHrData();
    const wrapper = mountTransfer();
    await flushPromises();
    await nextTick();
    const doc = await newDraft(wrapper);
    const emp = hdb.employees.find(e => e.id === 'U20')!;
    expect(latestSalary('U20')).toBeGreaterThan(0);
    // 空白草稿模型 after_* 为空/0，全量 emit 只改 userId——after 不得被空值覆写
    await emitModel(wrapper, { userId: 'U20' });
    expect(doc.userId).toBe('U20');
    expect(doc.before).toEqual({
      deptId: emp.deptId,
      postId: emp.postId,
      levelId: emp.levelId,
      salary: latestSalary('U20')
    });
    expect(doc.after).toEqual(doc.before);
    expect(doc.after.deptId).not.toBe('');
    expect(doc.after.salary).toBeGreaterThan(0);
  });
  it('R35：草稿中途换员工后 after 不携带前一员工拟定值', async () => {
    await reloadHrData();
    const wrapper = mountTransfer();
    await flushPromises();
    await nextTick();
    const doc = await newDraft(wrapper);
    await emitModel(wrapper, { userId: 'U20' });
    const emp20 = hdb.employees.find(e => e.id === 'U20')!;
    const proposedDept = hdb.depts.find(d => d.id !== emp20.deptId)!.id;
    await emitModel(wrapper, { after_deptId: proposedDept, after_salary: 88888 });
    expect(doc.after.deptId).toBe(proposedDept);
    const emp21 = hdb.employees.find(e => e.id === 'U21')!;
    // 换员工：HrForm 全量 emit 仍携带前一员工的 after_* 拟定值（proposedDept/88888）
    await emitModel(wrapper, { userId: 'U21' });
    expect(doc.userId).toBe('U21');
    expect(doc.before).toEqual({
      deptId: emp21.deptId,
      postId: emp21.postId,
      levelId: emp21.levelId,
      salary: latestSalary('U21')
    });
    expect(doc.after).toEqual(doc.before);
    expect(doc.after.deptId).not.toBe(proposedDept);
    expect(doc.after.salary).not.toBe(88888);
  });
  it('R36：改新部门后 types 含 dept，编辑态无 type_* 手勾入口', async () => {
    await reloadHrData();
    const wrapper = mountTransfer();
    await flushPromises();
    await nextTick();
    const doc = await newDraft(wrapper);
    // types 改差异推导后，编辑态表单不再提供逐项勾选字段
    const form = wrapper.findComponent(HrForm);
    const keys = (form.props('sections') as { fields: { key: string }[] }[]).flatMap(s => s.fields.map(f => f.key));
    expect(keys.some(k => k.startsWith('type_'))).toBe(false);
    await emitModel(wrapper, { userId: 'U20' });
    const emp = hdb.employees.find(e => e.id === 'U20')!;
    const newDept = hdb.depts.find(d => d.id !== emp.deptId)!.id;
    await emitModel(wrapper, { after_deptId: newDept });
    expect(doc.types).toContain('dept');
  });
  it('R36：未改薪资 types 不含 salary，改薪资后含 salary', async () => {
    await reloadHrData();
    const wrapper = mountTransfer();
    await flushPromises();
    await nextTick();
    const doc = await newDraft(wrapper);
    await emitModel(wrapper, { userId: 'U20' });
    const emp = hdb.employees.find(e => e.id === 'U20')!;
    const newDept = hdb.depts.find(d => d.id !== emp.deptId)!.id;
    await emitModel(wrapper, { after_deptId: newDept });
    expect(doc.after.salary).toBe(doc.before.salary);
    expect(doc.types).not.toContain('salary');
    await emitModel(wrapper, { after_salary: doc.before.salary + 1000 });
    expect(doc.types).toContain('salary');
  });
});

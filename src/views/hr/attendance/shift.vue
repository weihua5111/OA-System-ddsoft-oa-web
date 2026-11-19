<script setup lang="ts">
// 20261116-chenweihua：班次管理（P1 Task 4）。直接 CRUD（NModal+HrForm，无单据流）：
// 时段字段用 text+HH:mm 格式校验——HrForm 无 time 字段类型且引擎不得修改，NTimePicker 需改引擎故不引入；
// 被考勤组引用的班次禁删（引用计数列即时可见）；跨天班次（如 22:00~06:00）合法，不校验 workEnd>workStart。
// 依赖：demo/store、demo/source、core/perms、共享组件。被依赖：/hr/attendance/shift 路由。
// 约束：R31 写入口独立复核 hrCan(ATT_EDIT)，不信任按钮可见性；R29 授权收回即关闭残留编辑弹窗；
// 删除走 NPopconfirm 确认 + toast 撤销（不用 useDialog：本页须可在无 NDialogProvider 宿主下挂载）。
import { computed, ref, watch } from 'vue';
import type { HrShift } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { HR_PERMS, hrCan } from '../core/perms';

const canEdit = computed(() => hrCan(HR_PERMS.ATT_EDIT));

function refGroups(shiftId: string) {
  return hdb.attendanceGroups.filter(g => g.shiftId === shiftId);
}
// 引用计数为派生展示字段，不落库；删除守卫与列展示同一口径。
const shiftRows = computed(() => hdb.shifts.map(s => ({ ...s, refCount: refGroups(s.id).length })));

const columns = [
  { key: 'name', title: '班次名称', width: 120 },
  { key: 'workStart', title: '工作时段', width: 140, render: (r: any) => `${r.workStart} ~ ${r.workEnd}` },
  { key: 'flexMinutes', title: '弹性(分)', width: 90 },
  {
    key: 'breakStart',
    title: '休息时段',
    width: 140,
    render: (r: any) => (r.breakStart && r.breakEnd ? `${r.breakStart} ~ ${r.breakEnd}` : '—')
  },
  { key: 'lateThreshold', title: '迟到阈值(分)', width: 110 },
  { key: 'earlyThreshold', title: '早退阈值(分)', width: 110 },
  { key: 'refCount', title: '引用考勤组', width: 100, render: (r: any) => `${r.refCount} 组` }
];

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: '基本信息',
    fields: [
      { key: 'name', label: '班次名称', type: 'text', required: true },
      // time 语义字段以 text 承载，保存时按 HH:mm 校验（见文件头注释）。
      { key: 'workStart', label: '上班时间(HH:mm)', type: 'text', required: true },
      { key: 'workEnd', label: '下班时间(HH:mm)', type: 'text', required: true },
      { key: 'flexMinutes', label: '弹性分钟', type: 'number' },
      { key: 'breakStart', label: '休息开始(HH:mm)', type: 'text' },
      { key: 'breakEnd', label: '休息结束(HH:mm)', type: 'text' },
      { key: 'lateThreshold', label: '迟到阈值(分)', type: 'number' },
      { key: 'earlyThreshold', label: '早退阈值(分)', type: 'number' }
    ]
  }
]);

// R29：编辑权收回即关闭残留编辑弹窗（与证照页同口径）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  editingId.value = null;
  editing.value = {
    name: '',
    workStart: '',
    workEnd: '',
    flexMinutes: 0,
    breakStart: '',
    breakEnd: '',
    lateThreshold: 0,
    earlyThreshold: 0
  };
}
function openEdit(row: HrShift) {
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本，避免写回旧快照（R39 同口径）。
  const src = hdb.shifts.find(s => s.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = { ...src };
}
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
// 时段/阈值校验集中一处：返回错误文案，空串通过（合法通过）。
function shiftModelError(m: Record<string, any>): string {
  const times: [string, string][] = [
    ['workStart', '上班时间'],
    ['workEnd', '下班时间'],
    ['breakStart', '休息开始'],
    ['breakEnd', '休息结束']
  ];
  for (const [key, label] of times) {
    const v = String(m[key] ?? '').trim();
    if ((key === 'workStart' || key === 'workEnd') && !v) return `${label}必填`;
    if (v && !HHMM.test(v)) return `${label}须为 HH:mm 格式（如 09:00）`;
  }
  // 休息时段须成对或全空：半开区间在规则层 toMinutes('')=0，会把 00:00~另一端当休息整段扣除。
  const hasBreakStart = Boolean(String(m.breakStart ?? '').trim());
  const hasBreakEnd = Boolean(String(m.breakEnd ?? '').trim());
  if (hasBreakStart !== hasBreakEnd) return '休息时段须成对填写或全空';
  const nums: [string, string][] = [
    ['flexMinutes', '弹性分钟'],
    ['lateThreshold', '迟到阈值'],
    ['earlyThreshold', '早退阈值']
  ];
  for (const [key, label] of nums) {
    const v = m[key];
    // null/undefined 保存层收敛 0；其余先过有限数门——NaN<0 恒 false，单靠负数门会被非数绕过。
    if (v !== null && v !== undefined) {
      const n = Number(v);
      if (!Number.isFinite(n)) return `${label}须为有效数字`;
      if (n < 0) return `${label}不能为负`;
    }
  }
  return '';
}
function shiftSnapshot(s: Record<string, any>): string {
  const rest = s.breakStart && s.breakEnd ? `${s.breakStart}~${s.breakEnd}` : '无';
  return `${s.name}/${s.workStart}~${s.workEnd}/弹性${s.flexMinutes}分/休息${rest}/迟到${s.lateThreshold}/早退${s.earlyThreshold}`;
}
async function saveShift() {
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  const model = editing.value;
  // 表单未挂载时 validate 取不到也按拦截处理，杜绝绕过必填直接落库。
  if (!model || !formRef.value?.validate()) return;
  const err = shiftModelError(model);
  if (err) {
    pushToast('error', err);
    return;
  }
  // NInputNumber 清空给 null：数值字段落库统一收敛为 0，规则层不做空值兜底。
  const payload = {
    ...model,
    name: String(model.name).trim(),
    workStart: String(model.workStart).trim(),
    workEnd: String(model.workEnd).trim(),
    breakStart: String(model.breakStart ?? '').trim(),
    breakEnd: String(model.breakEnd ?? '').trim(),
    flexMinutes: Number(model.flexMinutes ?? 0),
    lateThreshold: Number(model.lateThreshold ?? 0),
    earlyThreshold: Number(model.earlyThreshold ?? 0),
    id: editingId.value ?? nextId('SH')
  } as HrShift;
  if (editingId.value) {
    const old = hdb.shifts.find(s => s.id === editingId.value);
    if (!old) return;
    const before = shiftSnapshot(old);
    if (await backendWrite(hdb.shifts, 'update', payload)) {
      editing.value = null;
      return;
    }
    Object.assign(old, payload);
    logChange({
      entity: 'shift',
      entityId: old.id,
      entityName: old.name,
      field: '班次信息',
      before,
      after: shiftSnapshot(old)
    });
    pushToast('success', '班次已更新');
  } else {
    if (await backendWrite(hdb.shifts, 'create', payload)) {
      editing.value = null;
      return;
    }
    hdb.shifts.push(payload);
    logChange({
      entity: 'shift',
      entityId: payload.id,
      entityName: payload.name,
      field: '新增',
      before: '',
      after: shiftSnapshot(payload)
    });
    pushToast('success', '班次已新增');
  }
  editing.value = null;
}
async function removeShift(row: HrShift) {
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  // 引用禁删先于 backendWrite：被组引用的班次删掉会让固定班组失去判定依据。
  const refs = refGroups(row.id);
  if (refs.length) {
    pushToast('error', `班次「${row.name}」被考勤组引用（${refs.map(g => g.name).join('、')}），禁止删除`);
    return;
  }
  if (await backendWrite(hdb.shifts, 'remove', { ids: [row.id] })) return;
  const idx = hdb.shifts.findIndex(s => s.id === row.id);
  if (idx < 0) return;
  const [removed] = hdb.shifts.splice(idx, 1);
  logChange({
    entity: 'shift',
    entityId: removed.id,
    entityName: removed.name,
    field: '删除',
    before: shiftSnapshot(removed),
    after: ''
  });
  pushToast('success', `已删除班次 ${removed.name}`, () => {
    // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权（R31 同口径）；
    // 插入点按当前列表状态定位（原 idx 越界则尾插），恢复补「撤销删除」留痕。
    if (!hrCan(HR_PERMS.ATT_EDIT)) return;
    hdb.shifts.splice(Math.min(idx, hdb.shifts.length), 0, removed);
    logChange({
      entity: 'shift',
      entityId: removed.id,
      entityName: removed.name,
      field: '撤销删除',
      before: '',
      after: shiftSnapshot(removed)
    });
  });
}

defineExpose({ shiftRows, editing, openCreate, openEdit, saveShift, removeShift });
</script>

<template>
  <HrPage title="班次管理">
    <HrCrudTable :rows="shiftRows" :columns="columns" :search-keys="['name', 'workStart', 'workEnd']">
      <template #toolbar>
        <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建班次</NButton>
      </template>
      <template v-if="canEdit" #actions="{ row }">
        <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
        <NPopconfirm positive-text="删除" @positive-click="() => removeShift(row)">
          <template #trigger>
            <NButton text size="small" type="error">删除</NButton>
          </template>
          删除班次「{{ row.name }}」？删除后可在提示内撤销。
        </NPopconfirm>
      </template>
    </HrCrudTable>
    <NModal
      :show="!!editing"
      preset="card"
      :title="editingId ? '编辑班次' : '新建班次'"
      class="hr-shift__modal"
      @update:show="
        (v: boolean) => {
          if (!v) editing = null;
        }
      "
    >
      <template v-if="editing">
        <HrForm ref="formRef" v-model="editing" :sections="sections" />
        <NButton type="primary" block class="hr-shift__save" @click="saveShift">保存</NButton>
      </template>
    </NModal>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-shift__modal) {
  width: 640px;
}
.hr-shift__save {
  margin-top: 12px;
}
</style>

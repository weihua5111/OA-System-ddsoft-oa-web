<script setup lang="ts">
// 20261116-chenweihua：假期类型管理（P1 Task 7，FR-ATT-05）。直接 CRUD（NModal+HrForm，班次页先例）：
// 布尔语义字段（paid/needAttachment/annualQuota）以 '1'/'0' select 承载（R49：HrForm 选项值收窄
// string|number），保存层转 DTO 布尔；无薪类型计薪比例收敛 0，不留矛盾配置。
// 被余额账本或假勤单据引用的类型禁删（引用计数列即时可见）——删掉会让账本/单据失去计薪与单位依据。
// 依赖：demo/store、demo/source、core/perms、共享组件。被依赖：/hr/attendance/leave-type 路由。
// 约束：R31 写入口独立复核 hrCan(ATT_EDIT)，不信任按钮可见性；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫（打卡页先例）：后台态异步窗口内拒绝并发进入。
import { computed, ref, watch } from 'vue';
import type { HrLeaveType } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { HR_PERMS, hrCan } from '../core/perms';

const canEdit = computed(() => hrCan(HR_PERMS.ATT_EDIT));

function refCountOf(typeId: string): number {
  return (
    hdb.leaveBalances.filter(b => b.leaveTypeId === typeId).length +
    hdb.attRequests.filter(r => r.leaveTypeId === typeId).length
  );
}
// 引用计数为派生展示字段，不落库；删除守卫与列展示同一口径。
const typeRows = computed(() => hdb.leaveTypes.map(t => ({ ...t, refCount: refCountOf(t.id) })));

const BOOL_OPTIONS = [
  { label: '是', value: '1' },
  { label: '否', value: '0' }
];
const columns = [
  { key: 'name', title: '类型名称', width: 120 },
  { key: 'paid', title: '计薪', width: 90, render: (r: any) => (r.paid ? '带薪' : '无薪') },
  { key: 'payRatio', title: '计薪比例', width: 90, render: (r: any) => (r.paid ? `${r.payRatio * 100}%` : '—') },
  { key: 'minUnit', title: '最小单位', width: 90, render: (r: any) => (r.minUnit === 'halfDay' ? '半天' : '小时') },
  { key: 'needAttachment', title: '需附件', width: 80, render: (r: any) => (r.needAttachment ? '是' : '否') },
  { key: 'annualQuota', title: '年度额度', width: 90, render: (r: any) => (r.annualQuota ? '是' : '否') },
  { key: 'refCount', title: '引用', width: 90, render: (r: any) => `${r.refCount} 处` }
];

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: '类型信息',
    fields: [
      { key: 'name', label: '类型名称', type: 'text', required: true },
      { key: 'paid', label: '带薪', type: 'select', required: true, options: BOOL_OPTIONS },
      { key: 'payRatio', label: '计薪比例(0~1)', type: 'number' },
      {
        key: 'minUnit',
        label: '最小请假单位',
        type: 'select',
        required: true,
        options: [
          { label: '半天', value: 'halfDay' },
          { label: '小时', value: 'hour' }
        ]
      },
      { key: 'needAttachment', label: '需附件证明', type: 'select', required: true, options: BOOL_OPTIONS },
      { key: 'annualQuota', label: '年度额度(司龄阶梯)', type: 'select', required: true, options: BOOL_OPTIONS }
    ]
  }
]);

// R29：编辑权收回即关闭残留编辑弹窗（班次页同口径）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  editingId.value = null;
  editing.value = { name: '', paid: '1', payRatio: 1, minUnit: 'halfDay', needAttachment: '0', annualQuota: '0' };
}
function openEdit(row: HrLeaveType) {
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本，避免写回旧快照（R39 同口径）；布尔转选项值回显。
  const src = hdb.leaveTypes.find(t => t.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = {
    ...src,
    paid: src.paid ? '1' : '0',
    needAttachment: src.needAttachment ? '1' : '0',
    annualQuota: src.annualQuota ? '1' : '0'
  };
}
function typeSnapshot(t: HrLeaveType): string {
  const unit = t.minUnit === 'halfDay' ? '半天' : '小时';
  return `${t.name}/${t.paid ? `带薪${t.payRatio}` : '无薪'}/${unit}/附件${t.needAttachment ? '是' : '否'}/额度${t.annualQuota ? '是' : '否'}`;
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入（打卡页先例），finally 复位。
let writing = false;
async function saveType() {
  if (writing) {
    pushToast('error', '类型写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  const model = editing.value;
  // 表单未挂载时 validate 取不到也按拦截处理，杜绝绕过必填直接落库。
  if (!model || !formRef.value?.validate()) return;
  const paid = model.paid === '1';
  // 无薪类型比例收敛 0：残留比例不得入库形成矛盾配置（考勤组非固定班清 shiftId 同口径）。
  const ratio = paid ? Number(model.payRatio ?? 0) : 0;
  if (paid) {
    // 先过有限数门——NaN<0 恒 false，单靠区间门会被非数绕过（班次页阈值门同口径）。
    if (!Number.isFinite(ratio)) {
      pushToast('error', '计薪比例须为有效数字');
      return;
    }
    if (ratio < 0 || ratio > 1) {
      pushToast('error', '计薪比例须在 0~1 之间');
      return;
    }
  }
  const payload = {
    id: editingId.value ?? nextId('LT'),
    name: String(model.name).trim(),
    paid,
    payRatio: ratio,
    minUnit: model.minUnit === 'hour' ? 'hour' : 'halfDay',
    needAttachment: model.needAttachment === '1',
    annualQuota: model.annualQuota === '1'
  } as HrLeaveType;
  writing = true;
  try {
    if (editingId.value) {
      const old = hdb.leaveTypes.find(t => t.id === editingId.value);
      if (!old) return;
      const before = typeSnapshot(old);
      if (await backendWrite(hdb.leaveTypes, 'update', payload)) {
        editing.value = null;
        return;
      }
      Object.assign(old, payload);
      logChange({
        entity: 'leaveType',
        entityId: old.id,
        entityName: old.name,
        field: '假期类型',
        before,
        after: typeSnapshot(old)
      });
      pushToast('success', '假期类型已更新');
    } else {
      if (await backendWrite(hdb.leaveTypes, 'create', payload)) {
        editing.value = null;
        return;
      }
      hdb.leaveTypes.push(payload);
      logChange({
        entity: 'leaveType',
        entityId: payload.id,
        entityName: payload.name,
        field: '新增',
        before: '',
        after: typeSnapshot(payload)
      });
      pushToast('success', '假期类型已新增');
    }
    editing.value = null;
  } finally {
    writing = false;
  }
}
async function removeType(row: HrLeaveType) {
  if (writing) {
    pushToast('error', '类型写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  // 引用禁删先于 backendWrite：被余额/单据引用的类型删掉会让账本与单据失去计薪与单位依据。
  const refs = refCountOf(row.id);
  if (refs) {
    pushToast('error', `假期类型「${row.name}」被余额/单据引用（${refs} 处），禁止删除`);
    return;
  }
  writing = true;
  try {
    if (await backendWrite(hdb.leaveTypes, 'remove', { ids: [row.id] })) return;
    const idx = hdb.leaveTypes.findIndex(t => t.id === row.id);
    if (idx < 0) return;
    const [removed] = hdb.leaveTypes.splice(idx, 1);
    logChange({
      entity: 'leaveType',
      entityId: removed.id,
      entityName: removed.name,
      field: '删除',
      before: typeSnapshot(removed),
      after: ''
    });
    pushToast('success', `已删除假期类型 ${removed.name}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权（R31 同口径）；
      // 插入点按当前列表状态定位（原 idx 越界则尾插），恢复补「撤销删除」留痕。
      if (!hrCan(HR_PERMS.ATT_EDIT)) return;
      hdb.leaveTypes.splice(Math.min(idx, hdb.leaveTypes.length), 0, removed);
      logChange({
        entity: 'leaveType',
        entityId: removed.id,
        entityName: removed.name,
        field: '撤销删除',
        before: '',
        after: typeSnapshot(removed)
      });
    });
  } finally {
    writing = false;
  }
}

defineExpose({ typeRows, editing, openCreate, openEdit, saveType, removeType });
</script>

<template>
  <HrPage title="假期类型">
    <HrCrudTable :rows="typeRows" :columns="columns" :search-keys="['name']">
      <template #toolbar>
        <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建类型</NButton>
      </template>
      <template v-if="canEdit" #actions="{ row }">
        <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
        <NPopconfirm positive-text="删除" @positive-click="() => removeType(row)">
          <template #trigger>
            <NButton text size="small" type="error">删除</NButton>
          </template>
          删除假期类型「{{ row.name }}」？删除后可在提示内撤销。
        </NPopconfirm>
      </template>
    </HrCrudTable>
    <NModal
      :show="!!editing"
      preset="card"
      :title="editingId ? '编辑类型' : '新建类型'"
      class="hr-leave-type__modal"
      @update:show="
        (v: boolean) => {
          if (!v) editing = null;
        }
      "
    >
      <template v-if="editing">
        <HrForm ref="formRef" v-model="editing" :sections="sections" />
        <NButton type="primary" block class="hr-leave-type__save" @click="saveType">保存</NButton>
      </template>
    </NModal>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-leave-type__modal) {
  width: 640px;
}
.hr-leave-type__save {
  margin-top: 12px;
}
</style>

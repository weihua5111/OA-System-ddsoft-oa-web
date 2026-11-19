<script setup lang="ts">
// 20261116-chenweihua：考勤组管理（P1 Task 4）。直接 CRUD（NModal+HrForm，无单据流）：
// 固定班组必须关联班次；排班制组弹窗内提示去排班页（成员班次由排班页落位）；
// 成员多选/加班开关页面直渲 NSelect multiple/NSwitch，部门用 NTreeSelect——HrForm select 为单选且引擎不得修改。
// 引用禁删口径：排班表无 groupId，以「组成员出现在排班表」判定组被排班引用，先清理排班再删组。
// 依赖：demo/store、demo/source、core/perms、共享组件。被依赖：/hr/attendance/group 路由。
// 约束：R31 写入口独立复核 hrCan(ATT_EDIT)；R29 授权收回即关闭残留编辑弹窗；
// 删除走 NPopconfirm 确认 + toast 撤销（不用 useDialog：本页须可在无 NDialogProvider 宿主下挂载）。
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { HrAttendanceGroup } from '@/types/api/hr/attendance';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { HR_PERMS, hrCan } from '../core/perms';

const router = useRouter();
const canEdit = computed(() => hrCan(HR_PERMS.ATT_EDIT));

const KIND_LABEL: Record<HrAttendanceGroup['kind'], string> = {
  fixed: '固定班',
  scheduled: '排班制',
  free: '自由工时'
};
function shiftName(shiftId: string): string {
  return hdb.shifts.find(s => s.id === shiftId)?.name ?? '';
}
// 派生展示字段不落库：制度文案/班次名/成员数与真源即时同步。
const groupRows = computed(() =>
  hdb.attendanceGroups.map(g => ({
    ...g,
    kindLabel: KIND_LABEL[g.kind],
    shiftName: shiftName(g.shiftId),
    memberCount: g.memberIds.length
  }))
);

const columns = [
  { key: 'name', title: '考勤组名称', width: 150 },
  { key: 'kind', title: '考勤制度', width: 100, render: (r: any) => KIND_LABEL[r.kind as HrAttendanceGroup['kind']] },
  {
    key: 'shiftId',
    title: '关联班次',
    width: 120,
    // 非固定班组的班次以排班页/自由工时口径为准，列表不展示残留默认值误导用户。
    render: (r: any) => (r.kind === 'fixed' ? shiftName(r.shiftId) || '—' : '—')
  },
  { key: 'memberCount', title: '成员数', width: 90, render: (r: any) => `${r.memberCount} 人` },
  { key: 'overtimeEnabled', title: '加班', width: 80, render: (r: any) => (r.overtimeEnabled ? '启用' : '停用') }
];

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const kindOptions = [
  { label: '固定班', value: 'fixed' },
  { label: '排班制', value: 'scheduled' },
  { label: '自由工时', value: 'free' }
];
const shiftOptions = computed(() => hdb.shifts.map(s => ({ label: s.name, value: s.id })));
// 成员候选只取在职（试用/正式）——离职/退休人员不产生考勤义务，与种子口径一致。
const memberOptions = computed(() =>
  hdb.employees
    .filter(e => e.empStatus === 'regular' || e.empStatus === 'probation')
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }))
);
// 部门树形多选走 NTreeSelect（key/label/children，同 roster.vue deptTree 真先例）。
// 轮2 纠正：前轮「NSelect 原生支持树形 options」声称有误——naive-ui 2.45.3 的 NSelect filterOptions
// 仅递归 type:'group' 节点、createValOptMap 只映射顶层，子部门搜不到且选中 tag 显示裸 id。
// 口径：不开 cascade、check-strategy 保持默认 all——父子节点独立勾选，父节点也可入选
// （种子 deptIds 含父级 D4，若用 child 策略父级 tag 会被过滤不回显）。
// 父 id 不在部门表内（种子根 parentId='0'）视为根，孤儿节点兜底为根不丢选项；叶子不带空 children。
const deptOptions = computed(() => {
  const ids = new Set(hdb.depts.map(d => d.id));
  const build = (pid: string): any[] =>
    hdb.depts
      .filter(d => d.parentId === pid)
      .map(d => {
        const children = build(d.id);
        return children.length ? { key: d.id, label: d.name, children } : { key: d.id, label: d.name };
      });
  const rootPids = new Set(hdb.depts.filter(d => !ids.has(d.parentId)).map(d => d.parentId));
  return [...rootPids].flatMap(pid => build(pid));
});
const sections = computed<HrSection[]>(() => [
  {
    title: '基本信息',
    fields: [
      { key: 'name', label: '考勤组名称', type: 'text', required: true },
      { key: 'kind', label: '考勤制度', type: 'select', required: true, options: kindOptions },
      {
        key: 'shiftId',
        label: '关联班次',
        type: 'select',
        required: editing.value?.kind === 'fixed',
        options: shiftOptions.value
      }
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
  editing.value = { name: '', kind: 'fixed', shiftId: null, memberIds: [], deptIds: [], overtimeEnabled: false };
}
function openEdit(row: HrAttendanceGroup) {
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（数组深拷贝一层），避免写回旧快照（R39 同口径）。
  const src = hdb.attendanceGroups.find(g => g.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = { ...src, memberIds: [...src.memberIds], deptIds: [...src.deptIds] };
}
// 页面直渲的多选/开关统一走此写入口，弹窗关闭后迟到的 update 事件不落空引用。
function setEditField(key: string, v: unknown) {
  if (editing.value) editing.value[key] = v;
}
function goSchedule() {
  router.push('/hr/attendance/schedule');
}
function groupSnapshot(g: Record<string, any>): string {
  const kind = KIND_LABEL[g.kind as HrAttendanceGroup['kind']];
  const shift = shiftName(g.shiftId) || '无班次';
  return `${g.name}/${kind}/${shift}/成员${g.memberIds.length}人/加班${g.overtimeEnabled ? '启用' : '停用'}`;
}
async function saveGroup() {
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  const model = editing.value;
  // 表单未挂载时 validate 取不到也按拦截处理，杜绝绕过必填直接落库。
  if (!model || !formRef.value?.validate()) return;
  const name = String(model.name).trim();
  if (!name) {
    pushToast('error', '考勤组名称必填');
    return;
  }
  // 固定班关联班次是制度前提，sections required 之外保存层再拦一次（残留模型直调路径）。
  if (model.kind === 'fixed' && !model.shiftId) {
    pushToast('error', '固定班考勤组必须关联班次');
    return;
  }
  const payload = {
    ...model,
    name,
    // 非固定班组不落 shiftId：残留值会形成隐形引用（引用计数/禁删口径都按 shiftId 匹配）。
    // 种子里排班/自由组的默认 shiftId 残留不改（DTO 种子契约冻结），保存路径自此收敛。
    shiftId: model.kind === 'fixed' ? (model.shiftId ?? '') : '',
    memberIds: [...(model.memberIds ?? [])],
    deptIds: [...(model.deptIds ?? [])],
    overtimeEnabled: Boolean(model.overtimeEnabled),
    id: editingId.value ?? nextId('AG')
  } as HrAttendanceGroup;
  if (editingId.value) {
    const old = hdb.attendanceGroups.find(g => g.id === editingId.value);
    if (!old) return;
    const before = groupSnapshot(old);
    if (await backendWrite(hdb.attendanceGroups, 'update', payload)) {
      editing.value = null;
      return;
    }
    Object.assign(old, payload);
    logChange({
      entity: 'attendanceGroup',
      entityId: old.id,
      entityName: old.name,
      field: '考勤组信息',
      before,
      after: groupSnapshot(old)
    });
    pushToast('success', '考勤组已更新');
  } else {
    if (await backendWrite(hdb.attendanceGroups, 'create', payload)) {
      editing.value = null;
      return;
    }
    hdb.attendanceGroups.push(payload);
    logChange({
      entity: 'attendanceGroup',
      entityId: payload.id,
      entityName: payload.name,
      field: '新增',
      before: '',
      after: groupSnapshot(payload)
    });
    pushToast('success', '考勤组已新增');
  }
  editing.value = null;
}
async function removeGroup(row: HrAttendanceGroup) {
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无考勤编辑权限');
    return;
  }
  // 引用禁删先于 backendWrite：成员已有排班行时删组会让排班失去归属（口径见文件头注释）。
  if (hdb.schedules.some(s => row.memberIds.includes(s.userId))) {
    pushToast('error', `考勤组「${row.name}」成员存在排班记录，请先在排班页清理后再删除`);
    return;
  }
  if (await backendWrite(hdb.attendanceGroups, 'remove', { ids: [row.id] })) return;
  const idx = hdb.attendanceGroups.findIndex(g => g.id === row.id);
  if (idx < 0) return;
  const [removed] = hdb.attendanceGroups.splice(idx, 1);
  logChange({
    entity: 'attendanceGroup',
    entityId: removed.id,
    entityName: removed.name,
    field: '删除',
    before: groupSnapshot(removed),
    after: ''
  });
  pushToast('success', `已删除考勤组 ${removed.name}`, () => {
    // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权（R31 同口径）；
    // 插入点按当前列表状态定位（原 idx 越界则尾插），恢复补「撤销删除」留痕。
    if (!hrCan(HR_PERMS.ATT_EDIT)) return;
    hdb.attendanceGroups.splice(Math.min(idx, hdb.attendanceGroups.length), 0, removed);
    logChange({
      entity: 'attendanceGroup',
      entityId: removed.id,
      entityName: removed.name,
      field: '撤销删除',
      before: '',
      after: groupSnapshot(removed)
    });
  });
}

defineExpose({ groupRows, editing, openCreate, openEdit, saveGroup, removeGroup, goSchedule });
</script>

<template>
  <HrPage title="考勤组">
    <HrCrudTable :rows="groupRows" :columns="columns" :search-keys="['name', 'kindLabel', 'shiftName']">
      <template #toolbar>
        <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建考勤组</NButton>
      </template>
      <template v-if="canEdit" #actions="{ row }">
        <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
        <NPopconfirm positive-text="删除" @positive-click="() => removeGroup(row)">
          <template #trigger>
            <NButton text size="small" type="error">删除</NButton>
          </template>
          删除考勤组「{{ row.name }}」？删除后可在提示内撤销。
        </NPopconfirm>
      </template>
    </HrCrudTable>
    <NModal
      :show="!!editing"
      preset="card"
      :title="editingId ? '编辑考勤组' : '新建考勤组'"
      class="hr-group__modal"
      @update:show="
        (v: boolean) => {
          if (!v) editing = null;
        }
      "
    >
      <template v-if="editing">
        <NAlert v-if="editing.kind === 'scheduled'" type="info" :bordered="false" class="hr-group__hint">
          排班制考勤组的成员班次请在排班页安排。
          <NButton text type="primary" size="small" @click="goSchedule">去排班</NButton>
        </NAlert>
        <HrForm ref="formRef" v-model="editing" :sections="sections" />
        <!-- 多选/开关超出 HrForm 单选 select 能力，引擎不动，页面按 NFormItem 同版式直渲。 -->
        <NFormItem label="组成员">
          <NSelect
            :value="editing.memberIds"
            :options="memberOptions"
            multiple
            filterable
            placeholder="选择在职员工"
            @update:value="(v: string[]) => setEditField('memberIds', v)"
          />
        </NFormItem>
        <NFormItem label="所属部门">
          <!-- NTreeSelect（R6 自动导入）：部门量级小关闭虚拟滚动，全量节点真实渲染（jsdom 可测）。 -->
          <NTreeSelect
            :value="editing.deptIds"
            :options="deptOptions"
            multiple
            filterable
            :virtual-scroll="false"
            placeholder="选择部门"
            @update:value="(v: string[]) => setEditField('deptIds', v)"
          />
        </NFormItem>
        <NFormItem label="允许加班">
          <NSwitch
            :value="editing.overtimeEnabled"
            @update:value="(v: boolean) => setEditField('overtimeEnabled', v)"
          />
        </NFormItem>
        <NButton type="primary" block class="hr-group__save" @click="saveGroup">保存</NButton>
      </template>
    </NModal>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-group__modal) {
  width: 640px;
}
.hr-group__hint {
  margin-bottom: 10px;
}
.hr-group__save {
  margin-top: 12px;
}
</style>

<script setup lang="ts">
// 20261116-chenweihua：培训计划（P3 Task 10，FR-TRN-02）。计划 CRUD（名称/年度/课程组合多选/预算/
// 适用部门多选）；课程组合与适用部门多选超出 HrForm 单选 select 能力，引擎不动，页面按 NFormItem
// 同版式直渲（performance/plan.vue 先例）。状态机 draft→active→closed 为页面状态门：启用前课程/部门/
// 预算/年度数据门复核（R32 先于 backendWrite，防历史带病草稿启用）；审批预留——processInstanceId
// 恒空直到对接 Flowable（demand.vue 先例）。仅草稿可编辑/可删除；被报名引用的计划禁删。
// 依赖：demo/store、demo/source、core/perms、共享组件。被依赖：/hr/training/plan 路由。
// 约束：页面级 TRN_VIEW 守卫；R31 写入口独立复核收窄后的维护权（I1，indicator.vue 先例：计划维护是
// 全局配置动作——演示态收窄 hrAdmin，deptManager 拒；后台态仍按 TRN_EDIT 码走，后端限权）；
// R29 授权收回即关闭残留编辑弹窗；R44 写入口 in-flight 守卫；syncFailed 数组身份判定（leave-balance
// 先例）；草稿 id 打开弹窗一次生成挂 editing 模型（HrForm 全量 emit 浅合并保 id），失败重试复用防重复落库。
import { computed, ref, watch } from 'vue';
import type { HrTrainingPlan } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode, demoRole } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.TRN_VIEW));
// I1（indicator.vue 先例）：计划维护是全局配置动作——演示态收窄 hrAdmin（deptManager 拒），后台态按码走。
// 写按钮可见性、R31 写入口复核与 R42 撤销闭包共用此口径，防三处漂移。
function canMaintainLibrary(): boolean {
  return demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.TRN_EDIT);
}
const canEdit = computed(canMaintainLibrary);

const STATUS_TEXT: Record<HrTrainingPlan['status'], string> = { draft: '草稿', active: '启用中', closed: '已关闭' };
// 页面状态门：closed 终态；启用/关闭走收窄后的维护权（I1，审批预留，将来 Flowable 回调替换启用入口）。
const PLAN_TRANSITIONS: Record<string, Partial<Record<string, HrTrainingPlan['status']>>> = {
  draft: { activate: 'active' },
  active: { close: 'closed' },
  closed: {}
};
const ACTION_TOAST: Record<string, string> = { activate: '计划已启用', close: '计划已关闭' };

const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d])));
const courseMap = computed(() => new Map(hdb.courses.map(c => [c.id, c])));
// 课程数/适用部门文本为派生展示字段不落库。
const planRows = computed(() =>
  hdb.trainingPlans.map(p => ({
    ...p,
    courseCount: p.courseIds.length,
    scopeText: p.scopeDeptIds.map(id => deptMap.value.get(id)?.name ?? id).join('、'),
    statusText: STATUS_TEXT[p.status]
  }))
);
// I1：列定义随收窄写权重投影（indicator.vue 先例）：借读 canEdit 建立响应式依赖，
// 以 columns 数组身份变化驱动引擎重算，防降权后行内写按钮残留 DOM（写门仍由 R31 独立复核）。
const columns = computed(() => {
  // eslint-disable-next-line no-void -- 仅借读建立响应式依赖驱动列重投影，不取副作用
  void canEdit.value;
  return [
    { key: 'name', title: '计划名称', width: 200 },
    { key: 'year', title: '年度', width: 70 },
    { key: 'courseCount', title: '课程数', width: 80, render: (r: any) => `${r.courseCount} 门` },
    { key: 'budget', title: '预算(元)', width: 100 },
    { key: 'scopeText', title: '适用部门', width: 200 },
    { key: 'statusText', title: '状态', width: 80 }
  ];
});

const deptOptions = computed(() => hdb.depts.map(d => ({ label: d.name, value: d.id })));
const courseOptions = computed(() => hdb.courses.map(c => ({ label: c.name, value: c.id })));
const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections: HrSection[] = [
  {
    title: '计划信息',
    fields: [
      { key: 'name', label: '计划名称', type: 'text', required: true },
      { key: 'year', label: '年度', type: 'number', required: true },
      { key: 'budget', label: '预算(元)', type: 'number', required: true }
    ]
  }
];

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 TRN_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
// 页面直渲的多选统一走此写入口，弹窗关闭后迟到的 update 事件不落空引用（group.vue 先例）。
function setEditField(key: string, v: unknown) {
  if (editing.value) editing.value[key] = v;
}
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = { id: nextId('TP'), name: '', year: null, courseIds: [], budget: null, scopeDeptIds: [] };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）；仅草稿可编辑。
  const src = hdb.trainingPlans.find(p => p.id === row.id);
  if (!src) return;
  if (src.status !== 'draft') {
    pushToast('error', '仅草稿状态可编辑');
    return;
  }
  editingId.value = src.id;
  editing.value = {
    name: src.name,
    year: src.year,
    courseIds: [...src.courseIds],
    budget: src.budget,
    scopeDeptIds: [...src.scopeDeptIds]
  };
}
// 写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
function planSnapshot(p: Pick<HrTrainingPlan, 'name' | 'year' | 'courseIds' | 'budget' | 'scopeDeptIds'>): string {
  return `${p.name}/${p.year}年/${p.courseIds.length}门课程/预算${p.budget}/${p.scopeDeptIds.length}部门`;
}
// 组合/范围/预算/年度数据门（保存与启用共用，口径唯一）。空串=通过。
function planFieldsError(p: Pick<HrTrainingPlan, 'year' | 'courseIds' | 'budget' | 'scopeDeptIds'>): string {
  if (!Number.isInteger(p.year) || p.year < 1000 || p.year > 9999) return '年度须为四位整数年份';
  if (!p.courseIds.length) return '计划课程必选';
  const badCourse = p.courseIds.find(id => !courseMap.value.get(id));
  if (badCourse) return `课程不存在：${badCourse}`;
  if (!Number.isFinite(p.budget) || p.budget < 0) return '预算须为非负有效数字';
  if (!p.scopeDeptIds.length) return '适用部门必选';
  const badDept = p.scopeDeptIds.find(id => !deptMap.value.get(id));
  if (badDept) return `部门不存在：${badDept}`;
  return '';
}
// 写前解析：数据门+编辑按 id 重解析真源并复核草稿状态门。通过返回 payload，拒绝返回提示文案。
function resolvePlan(model: Record<string, any>): HrTrainingPlan | string {
  const draft = {
    year: Number(model.year),
    courseIds: (model.courseIds ?? []) as string[],
    budget: Number(model.budget),
    scopeDeptIds: (model.scopeDeptIds ?? []) as string[]
  };
  const err = planFieldsError(draft);
  if (err) return err;
  const src = editingId.value ? hdb.trainingPlans.find(p => p.id === editingId.value) : undefined;
  if (editingId.value && !src) return '计划不存在或已被删除';
  if (src && src.status !== 'draft') return '仅草稿状态可编辑';
  return {
    id: editingId.value ?? model.id,
    name: String(model.name ?? '').trim(),
    ...draft,
    courseIds: [...draft.courseIds],
    scopeDeptIds: [...draft.scopeDeptIds],
    status: 'draft',
    processInstanceId: src?.processInstanceId ?? ''
  };
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function savePlan() {
  if (writing) {
    pushToast('error', '计划写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!editingId.value && !model.id) model.id = nextId('TP');
  const draft = resolvePlan(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.trainingPlans.find(p => p.id === draft.id) : undefined;
  const before = src ? planSnapshot(src) : '';
  writing = true;
  try {
    const beforePlans = hdb.trainingPlans;
    const handled = await backendWrite(hdb.trainingPlans, isEdit ? 'update' : 'create', draft);
    if (syncFailed(handled, beforePlans, hdb.trainingPlans)) return;
    if (!handled) {
      if (src) Object.assign(src, draft);
      else hdb.trainingPlans.push(draft);
      logChange({
        entity: 'trainingPlan',
        entityId: draft.id,
        entityName: draft.name,
        field: isEdit ? '编辑' : '新增',
        before,
        after: planSnapshot(draft)
      });
      pushToast('success', isEdit ? '培训计划已更新' : '培训计划已保存（草稿）');
    }
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}
async function removePlan(row: { id: string }) {
  if (writing) {
    pushToast('error', '计划写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  const src = hdb.trainingPlans.find(p => p.id === row.id);
  if (!src) return;
  if (src.status !== 'draft') {
    pushToast('error', '仅草稿状态可删除');
    return;
  }
  // 引用禁删先于 backendWrite：被报名引用的计划删掉会让报名记录失去计划依据。
  const refs = hdb.trainingEnrollments.filter(e => e.planId === src.id).length;
  if (refs) {
    pushToast('error', `计划「${src.name}」被 ${refs} 条报名引用，禁止删除`);
    return;
  }
  writing = true;
  try {
    const beforePlans = hdb.trainingPlans;
    const handled = await backendWrite(hdb.trainingPlans, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforePlans, hdb.trainingPlans)) return;
    if (handled) return;
    const idx = hdb.trainingPlans.findIndex(p => p.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.trainingPlans.splice(idx, 1);
    const snapshot = planSnapshot(removed);
    logChange({
      entity: 'trainingPlan',
      entityId: removed.id,
      entityName: removed.name,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除培训计划 ${removed.name}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核收窄后的维护权（I1 同口径）；
      // 插入点按当前列表状态定位。
      if (!canMaintainLibrary()) return;
      hdb.trainingPlans.splice(Math.min(idx, hdb.trainingPlans.length), 0, removed);
      logChange({
        entity: 'trainingPlan',
        entityId: removed.id,
        entityName: removed.name,
        field: '撤销删除',
        before: '',
        after: snapshot
      });
    });
  } finally {
    writing = false;
  }
}
// 状态流转统一入口：启用/关闭走收窄后的维护权（I1，审批预留）；状态门+启用前数据门先于
// backendWrite（R32，草稿可能存于校验放宽前的历史数据），非法迁移不改任何状态。
async function planAction(row: { id: string }, action: 'activate' | 'close') {
  if (writing) {
    pushToast('error', '计划写入进行中');
    return;
  }
  if (!canEdit.value) {
    pushToast('error', '无培训编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）。
  const src = hdb.trainingPlans.find(p => p.id === row.id);
  if (!src) return;
  const next = PLAN_TRANSITIONS[src.status]?.[action];
  if (!next) {
    pushToast('error', `计划状态「${STATUS_TEXT[src.status]}」不允许该操作`);
    return;
  }
  if (action === 'activate') {
    const err = planFieldsError(src);
    if (err) {
      pushToast('error', `${err}，须修正后才能启用`);
      return;
    }
  }
  writing = true;
  try {
    const beforePlans = hdb.trainingPlans;
    const handled = await backendWrite(hdb.trainingPlans, 'update', { ...src, status: next });
    if (syncFailed(handled, beforePlans, hdb.trainingPlans)) return;
    if (!handled) {
      const before = src.status;
      src.status = next;
      logChange({
        entity: 'trainingPlan',
        entityId: src.id,
        entityName: src.name,
        field: '状态',
        before,
        after: next
      });
      pushToast('success', ACTION_TOAST[action]);
    }
  } finally {
    writing = false;
  }
}

defineExpose({ planRows, editing, editingId, openCreate, openEdit, savePlan, removePlan, planAction });
</script>

<template>
  <HrPage title="培训计划">
    <template v-if="canView">
      <HrCrudTable :rows="planRows" :columns="columns" :search-keys="['name', 'scopeText', 'statusText']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建计划</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton v-if="row.status === 'draft'" text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NButton v-if="row.status === 'draft'" text size="small" @click="planAction(row, 'activate')">启用</NButton>
          <NButton v-if="row.status === 'active'" text size="small" type="warning" @click="planAction(row, 'close')">
            关闭
          </NButton>
          <NPopconfirm v-if="row.status === 'draft'" positive-text="删除" @positive-click="() => removePlan(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除培训计划「{{ row.name }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑计划' : '新建计划'"
        class="hr-trn-plan__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <!-- 多选超出 HrForm 单选 select 能力，引擎不动，页面按 NFormItem 同版式直渲（performance/plan.vue 先例）。 -->
          <NFormItem label="课程组合" required>
            <NSelect
              :value="editing.courseIds"
              :options="courseOptions"
              multiple
              filterable
              placeholder="选择计划课程"
              @update:value="(v: string[]) => setEditField('courseIds', v)"
            />
          </NFormItem>
          <NFormItem label="适用部门" required>
            <NSelect
              :value="editing.scopeDeptIds"
              :options="deptOptions"
              multiple
              filterable
              placeholder="选择适用部门"
              @update:value="(v: string[]) => setEditField('scopeDeptIds', v)"
            />
          </NFormItem>
          <NButton type="primary" block class="hr-trn-plan__save" @click="savePlan">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-trn-plan__denied">
      <NEmpty description="无培训查看权限（hr:trn:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-trn-plan__modal) {
  width: 680px;
}
.hr-trn-plan__save {
  margin-top: 12px;
}
.hr-trn-plan__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

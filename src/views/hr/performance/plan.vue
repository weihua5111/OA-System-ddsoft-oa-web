<script setup lang="ts">
// 20261116-chenweihua：考核方案（P3 Task 7，FR-PER-02 / TC-PER-01）。方案 CRUD（名称/周期
// month|quarter|halfYear|year/适用部门多选/KPI 模板行项目 indicatorId+weight/强制分布 gradeRatios）。
// 权重合计 100 校验消费 logic-talent.validateWeights（容差 0.01，raw 判定口径见 T2 审查 Minor-1）；
// 行项目权重须落在指标权重范围内（FR-PER-01 权重范围的消费口径）；分布比例合计同经 validateWeights。
// 适用部门多选超出 HrForm 单选 select 能力，引擎不动，页面按 NFormItem 同版式直渲（group.vue 先例）。
// 状态机 draft→active→closed 为页面状态门：启用前权重+分布双门复核（R32 数据门先于 backendWrite，
// 防校验靶草稿带病启用）；审批预留——processInstanceId 恒空直到对接 Flowable（demand.vue 先例）。
// 仅草稿可编辑/可删除；被考核任务引用的方案禁删（删掉会让任务失去方案依据）。
// 依赖：demo/store、demo/source、demo/logic-talent、core/perms、共享组件。被依赖：/hr/performance/plan 路由。
// 约束：页面级 PERF_VIEW 守卫；R31 写入口独立复核收窄后的方案维护权（I1，P3-T7 审查：方案维护是
// 全局配置动作，非本部门 managerScore——演示态收窄 hrAdmin，deptManager 持 PERF_EDIT 仍拒，该码留给
// Task 8 本部门上级评消费；后台态仍按 PERF_EDIT 码走，后端限权）；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫；syncFailed 数组身份判定（leave-balance 先例）；草稿 id 打开弹窗一次生成
// 挂 editing 模型（HrForm 全量 emit 浅合并保 id），失败重试复用防重复落库。
import { computed, ref, watch } from 'vue';
import type { HrPerfPlan } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode, demoRole } from '../demo/mode';
import { validateWeights } from '../demo/logic-talent';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.PERF_VIEW));
// I1（P3-T7 审查）：方案维护是全局配置动作——演示态收窄 hrAdmin（deptManager 拒），后台态按码走。
// 写按钮可见性、R31 写入口复核与 R42 撤销闭包共用此口径，防三处漂移。
function canMaintainLibrary(): boolean {
  return demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.PERF_EDIT);
}
const canEdit = computed(canMaintainLibrary);

const CYCLE_TEXT: Record<HrPerfPlan['cycle'], string> = {
  month: '月度',
  quarter: '季度',
  halfYear: '半年',
  year: '年度'
};
const CYCLE_OPTIONS = [
  { label: '月度', value: 'month' },
  { label: '季度', value: 'quarter' },
  { label: '半年', value: 'halfYear' },
  { label: '年度', value: 'year' }
];
const STATUS_TEXT: Record<HrPerfPlan['status'], string> = { draft: '草稿', active: '启用中', closed: '已关闭' };
// 页面状态门：closed 终态；启用/关闭走收窄后的方案维护权（I1，审批预留，将来 Flowable 回调替换启用入口）。
const PLAN_TRANSITIONS: Record<string, Partial<Record<string, HrPerfPlan['status']>>> = {
  draft: { activate: 'active' },
  active: { close: 'closed' },
  closed: {}
};
const ACTION_TOAST: Record<string, string> = { activate: '方案已启用', close: '方案已关闭' };

const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d])));
const indicatorMap = computed(() => new Map(hdb.perfIndicators.map(it => [it.id, it])));
function indicatorName(id: string): string {
  return indicatorMap.value.get(id)?.name ?? id;
}
// 权重合计/分布文本为派生展示字段不落库；合计与保存门同用 validateWeights（口径唯一）。
const planRows = computed(() =>
  hdb.perfPlans.map(p => {
    const w = validateWeights(p.items);
    return {
      ...p,
      cycleText: CYCLE_TEXT[p.cycle],
      scopeText: p.scopeDeptIds.map(id => deptMap.value.get(id)?.name ?? id).join('、'),
      weightSum: w.sum,
      weightOk: w.ok,
      weightText: w.ok ? `${w.sum}` : `${w.sum}（≠100）`,
      ratioText: p.gradeRatios.map(r => `${r.grade}${r.ratio}`).join('/'),
      statusText: STATUS_TEXT[p.status]
    };
  })
);
// I1：列定义随收窄写权重投影。引擎操作列按 slots.actions 存在性追加，而 slots 是 Vue 内部
// 非响应式对象，角色切换不会使引擎 tableColumns 缓存失效——此处借读 canEdit 建立依赖，
// 以 columns 数组身份变化驱动引擎重算，防降权后行内写按钮残留 DOM（写门仍由 R31 独立复核）。
const columns = computed(() => {
  // eslint-disable-next-line no-void -- 仅借读建立响应式依赖驱动列重投影，不取副作用
  void canEdit.value;
  return [
    { key: 'name', title: '方案名称', width: 180 },
    { key: 'cycleText', title: '周期', width: 70 },
    { key: 'scopeText', title: '适用部门', width: 180 },
    { key: 'weightText', title: '权重合计(%)', width: 110 },
    { key: 'ratioText', title: '强制分布(%)', width: 160 },
    { key: 'statusText', title: '状态', width: 80 }
  ];
});

const deptOptions = computed(() => hdb.depts.map(d => ({ label: d.name, value: d.id })));
const indicatorOptions = computed(() => hdb.perfIndicators.map(it => ({ label: it.name, value: it.id })));
const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: '方案信息',
    fields: [
      { key: 'name', label: '方案名称', type: 'text', required: true },
      { key: 'cycle', label: '考核周期', type: 'select', required: true, options: CYCLE_OPTIONS },
      {
        key: 'items',
        label: 'KPI 模板（权重合计须为 100）',
        type: 'rows',
        required: true,
        rowColumns: [
          { key: 'indicatorId', label: '指标', type: 'select', options: indicatorOptions.value },
          { key: 'weight', label: '权重(%)', type: 'number' }
        ]
      },
      {
        key: 'gradeRatios',
        label: '强制分布比例（合计须为 100，等级序即分数线序 S/A/B/C/D）',
        type: 'rows',
        required: true,
        rowColumns: [
          { key: 'grade', label: '等级', type: 'text' },
          { key: 'ratio', label: '比例(%)', type: 'number' }
        ]
      }
    ]
  }
]);
// 权重合计预览：与保存门同用 validateWeights；未配行项目时也展示合计 0 提示。
const planPreview = computed(() => {
  const m = editing.value;
  if (!m) return '';
  const w = validateWeights((m.items ?? []) as { weight: number }[]);
  return `KPI 权重合计 ${w.sum}${w.ok ? '（合格）' : '，须为 100（容差 0.01）'}`;
});

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 PERF_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
// 页面直渲的多选统一走此写入口，弹窗关闭后迟到的 update 事件不落空引用（group.vue 先例）。
function setEditField(key: string, v: unknown) {
  if (editing.value) editing.value[key] = v;
}
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = { id: nextId('PP'), name: '', cycle: null, scopeDeptIds: [], items: [], gradeRatios: [] };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）；仅草稿可编辑。
  const src = hdb.perfPlans.find(p => p.id === row.id);
  if (!src) return;
  if (src.status !== 'draft') {
    pushToast('error', '仅草稿状态可编辑');
    return;
  }
  editingId.value = src.id;
  editing.value = {
    name: src.name,
    cycle: src.cycle,
    scopeDeptIds: [...src.scopeDeptIds],
    items: src.items.map(x => ({ ...x })),
    gradeRatios: src.gradeRatios.map(r => ({ ...r }))
  };
}
// 写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
function planSnapshot(p: Pick<HrPerfPlan, 'name' | 'cycle' | 'scopeDeptIds' | 'items' | 'gradeRatios'>): string {
  const items = p.items.map(x => `${indicatorName(x.indicatorId)}×${x.weight}`).join('、');
  const ratios = p.gradeRatios.map(r => `${r.grade}${r.ratio}%`).join('/');
  return `${p.name}/${CYCLE_TEXT[p.cycle]}/${p.scopeDeptIds.length}部门/${items}/${ratios}`;
}
// 行项目门：指标存在且不重复、权重为大于 0 的有效数字且落在指标权重范围内。空串=通过。
function itemsError(rows: any[]): string {
  if (!rows.length) return 'KPI 模板行项目必配';
  const seen = new Set<string>();
  for (const r of rows) {
    const ind = indicatorMap.value.get(r.indicatorId);
    if (!ind) return `指标不存在：${r.indicatorId || '（未选择）'}`;
    if (seen.has(ind.id)) return `指标重复：${ind.name}`;
    seen.add(ind.id);
    const w = Number(r.weight);
    if (!Number.isFinite(w) || w <= 0) return `指标「${ind.name}」权重须为大于 0 的有效数字`;
    if (w < ind.weightMin || w > ind.weightMax) {
      return `指标「${ind.name}」权重 ${w} 超出指标权重范围 ${ind.weightMin}~${ind.weightMax}`;
    }
  }
  return '';
}
// 分布门：等级名必填且不重复、比例 0~100 有效数字、合计 100（validateWeights 同口径）。空串=通过。
function ratiosError(rows: any[]): string {
  if (!rows.length) return '强制分布比例必配';
  const seen = new Set<string>();
  for (const r of rows) {
    const grade = String(r.grade ?? '').trim();
    if (!grade) return '等级名称必填';
    if (seen.has(grade)) return `等级重复：${grade}`;
    seen.add(grade);
    const ratio = Number(r.ratio);
    if (!Number.isFinite(ratio) || ratio < 0 || ratio > 100) return `等级「${grade}」比例须为 0~100 的有效数字`;
  }
  const sum = validateWeights(rows.map(r => ({ weight: Number(r.ratio) })));
  if (!sum.ok) return `强制分布比例合计 ${sum.sum}，须为 100`;
  return '';
}
// 写前数据门：周期/适用部门/行项目/权重合计/分布逐门校验。通过返回 payload，拒绝返回提示文案；
// 编辑按 id 重解析真源并复核草稿状态门。权重不做 round2——>2 位小数越界须以 raw 合计拒绝。
function resolvePlan(model: Record<string, any>): HrPerfPlan | string {
  if (!CYCLE_TEXT[model.cycle as HrPerfPlan['cycle']]) return '考核周期无效';
  const scopeDeptIds = (model.scopeDeptIds ?? []) as string[];
  if (!scopeDeptIds.length) return '适用部门必选';
  const badDept = scopeDeptIds.find(id => !deptMap.value.get(id));
  if (badDept) return `部门不存在：${badDept}`;
  const items = (model.items ?? []) as any[];
  const itemErr = itemsError(items);
  if (itemErr) return itemErr;
  const w = validateWeights(items.map(r => ({ weight: Number(r.weight) })));
  if (!w.ok) return `KPI 权重合计 ${w.sum}，须为 100（容差 0.01）`;
  const ratios = (model.gradeRatios ?? []) as any[];
  const ratioErr = ratiosError(ratios);
  if (ratioErr) return ratioErr;
  const src = editingId.value ? hdb.perfPlans.find(p => p.id === editingId.value) : undefined;
  if (editingId.value && !src) return '方案不存在或已被删除';
  if (src && src.status !== 'draft') return '仅草稿状态可编辑';
  return {
    id: editingId.value ?? model.id,
    name: String(model.name ?? '').trim(),
    cycle: model.cycle,
    scopeDeptIds: [...scopeDeptIds],
    items: items.map(r => ({ indicatorId: r.indicatorId, weight: Number(r.weight) })),
    gradeRatios: ratios.map(r => ({ grade: String(r.grade).trim(), ratio: Number(r.ratio) })),
    status: 'draft',
    processInstanceId: src?.processInstanceId ?? ''
  };
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function savePlan() {
  if (writing) {
    pushToast('error', '方案写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!editingId.value && !model.id) model.id = nextId('PP');
  const draft = resolvePlan(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.perfPlans.find(p => p.id === draft.id) : undefined;
  const before = src ? planSnapshot(src) : '';
  writing = true;
  try {
    const beforePlans = hdb.perfPlans;
    const handled = await backendWrite(hdb.perfPlans, isEdit ? 'update' : 'create', draft);
    if (syncFailed(handled, beforePlans, hdb.perfPlans)) return;
    if (!handled) {
      if (src) Object.assign(src, draft);
      else hdb.perfPlans.push(draft);
      logChange({
        entity: 'perfPlan',
        entityId: draft.id,
        entityName: draft.name,
        field: isEdit ? '编辑' : '新增',
        before,
        after: planSnapshot(draft)
      });
      pushToast('success', isEdit ? '考核方案已更新' : '考核方案已保存（草稿）');
    }
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}
async function removePlan(row: { id: string }) {
  if (writing) {
    pushToast('error', '方案写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  const src = hdb.perfPlans.find(p => p.id === row.id);
  if (!src) return;
  if (src.status !== 'draft') {
    pushToast('error', '仅草稿状态可删除');
    return;
  }
  // 引用禁删先于 backendWrite：被任务引用的方案删掉会让考核任务失去方案依据。
  const refs = hdb.perfTasks.filter(t => t.planId === src.id).length;
  if (refs) {
    pushToast('error', `方案「${src.name}」被 ${refs} 个考核任务引用，禁止删除`);
    return;
  }
  writing = true;
  try {
    const beforePlans = hdb.perfPlans;
    const handled = await backendWrite(hdb.perfPlans, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforePlans, hdb.perfPlans)) return;
    if (handled) return;
    const idx = hdb.perfPlans.findIndex(p => p.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.perfPlans.splice(idx, 1);
    const snapshot = planSnapshot(removed);
    logChange({
      entity: 'perfPlan',
      entityId: removed.id,
      entityName: removed.name,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除考核方案 ${removed.name}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核收窄后的方案维护权（I1 同口径）；
      // 插入点按当前列表状态定位。
      if (!canMaintainLibrary()) return;
      hdb.perfPlans.splice(Math.min(idx, hdb.perfPlans.length), 0, removed);
      logChange({
        entity: 'perfPlan',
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
// 启用前数据门（R32）：草稿可能存于校验放宽前的历史数据，权重/分布合计须复核合格才准启用。
function activateError(src: HrPerfPlan): string {
  const w = validateWeights(src.items);
  if (!w.ok) return `权重合计 ${w.sum}，须为 100 才能启用`;
  const r = validateWeights(src.gradeRatios.map(x => ({ weight: x.ratio })));
  if (!r.ok) return `强制分布比例合计 ${r.sum}，须为 100 才能启用`;
  return '';
}
// 状态流转统一入口：启用/关闭走收窄后的方案维护权（I1，审批预留）；状态门先于 backendWrite（R32），
// 非法迁移不改任何状态。
async function planAction(row: { id: string }, action: 'activate' | 'close') {
  if (writing) {
    pushToast('error', '方案写入进行中');
    return;
  }
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）。
  const src = hdb.perfPlans.find(p => p.id === row.id);
  if (!src) return;
  const next = PLAN_TRANSITIONS[src.status]?.[action];
  if (!next) {
    pushToast('error', `方案状态「${STATUS_TEXT[src.status]}」不允许该操作`);
    return;
  }
  if (action === 'activate') {
    const err = activateError(src);
    if (err) {
      pushToast('error', err);
      return;
    }
  }
  writing = true;
  try {
    const beforePlans = hdb.perfPlans;
    const handled = await backendWrite(hdb.perfPlans, 'update', { ...src, status: next });
    if (syncFailed(handled, beforePlans, hdb.perfPlans)) return;
    if (!handled) {
      const before = src.status;
      src.status = next;
      logChange({
        entity: 'perfPlan',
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

defineExpose({ planRows, editing, editingId, planPreview, openCreate, openEdit, savePlan, removePlan, planAction });
</script>

<template>
  <HrPage title="绩效方案">
    <template v-if="canView">
      <HrCrudTable :rows="planRows" :columns="columns" :search-keys="['name', 'scopeText']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建方案</NButton>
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
            删除考核方案「{{ row.name }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑方案' : '新建方案'"
        class="hr-plan__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <!-- 多选超出 HrForm 单选 select 能力，引擎不动，页面按 NFormItem 同版式直渲（group.vue 先例）。 -->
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
          <div class="hr-plan__preview">{{ planPreview }}</div>
          <NButton type="primary" block class="hr-plan__save" @click="savePlan">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-plan__denied">
      <NEmpty description="无绩效查看权限（hr:perf:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-plan__modal) {
  width: 720px;
}
.hr-plan__preview {
  margin-top: 8px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-plan__save {
  margin-top: 12px;
}
.hr-plan__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

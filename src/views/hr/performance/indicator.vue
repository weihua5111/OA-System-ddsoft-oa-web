<script setup lang="ts">
// 20261116-chenweihua：绩效指标库（P3 Task 7，FR-PER-01）。指标 CRUD（名称/定义口径/数据来源
// manual|system|okr/权重范围 weightMin~weightMax/适用序列）；名称不重名（指标名是方案行项目与
// 留痕快照的解析依据）；权重范围 0~100 且下限不高于上限、上限大于 0（全 0 范围无考核意义）；
// 被考核方案引用的指标禁删（删掉会让方案 KPI 模板失去指标依据，salary-structure 引用禁删先例）。
// 依赖：demo/store、demo/source、core/perms、共享组件。被依赖：/hr/performance/indicator 路由。
// 约束：页面级 PERF_VIEW 守卫；R31 写入口独立复核收窄后的库维护权（I1，P3-T7 审查：指标库维护是
// 全局配置动作，非本部门 managerScore——演示态收窄 hrAdmin，deptManager 持 PERF_EDIT 仍拒，该码留给
// Task 8 本部门上级评消费；后台态仍按 PERF_EDIT 码走，后端限权）；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫；syncFailed 数组身份判定（leave-balance 先例）；草稿 id 打开弹窗一次生成
// 挂 editing 模型（HrForm 全量 emit 浅合并保 id），失败重试复用防重复落库。
import { computed, ref, watch } from 'vue';
import type { HrPerfIndicator } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode, demoRole } from '../demo/mode';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.PERF_VIEW));
// I1（P3-T7 审查）：库维护是全局配置动作——演示态收窄 hrAdmin（deptManager 拒），后台态按码走。
// 写按钮可见性、R31 写入口复核与 R42 撤销闭包共用此口径，防三处漂移。
function canMaintainLibrary(): boolean {
  return demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.PERF_EDIT);
}
const canEdit = computed(canMaintainLibrary);

const SOURCE_TEXT: Record<HrPerfIndicator['dataSource'], string> = { manual: '手工', system: '系统', okr: 'OKR' };
const SOURCE_OPTIONS = [
  { label: '手工', value: 'manual' },
  { label: '系统', value: 'system' },
  { label: 'OKR', value: 'okr' }
];
// 适用序列词表与种子 SEQUENCES 同口径（管理/专业/技术/操作），select 收窄防自由文本漂移。
const SEQUENCE_OPTIONS = ['管理', '专业', '技术', '操作'].map(s => ({ label: s, value: s }));

function refCountOf(indicatorId: string): number {
  return hdb.perfPlans.filter(p => p.items.some(it => it.indicatorId === indicatorId)).length;
}
// 引用计数/来源文案/权重范围文本为派生展示字段不落库；删除守卫与列展示同一口径。
const indicatorRows = computed(() =>
  hdb.perfIndicators.map(it => ({
    ...it,
    sourceText: SOURCE_TEXT[it.dataSource],
    weightText: `${it.weightMin}~${it.weightMax}`,
    refCount: refCountOf(it.id)
  }))
);
// I1：列定义随收窄写权重投影。引擎操作列按 slots.actions 存在性追加，而 slots 是 Vue 内部
// 非响应式对象，角色切换不会使引擎 tableColumns 缓存失效——此处借读 canEdit 建立依赖，
// 以 columns 数组身份变化驱动引擎重算，防降权后行内写按钮残留 DOM（写门仍由 R31 独立复核）。
const columns = computed(() => {
  // eslint-disable-next-line no-void -- 仅借读建立响应式依赖驱动列重投影，不取副作用
  void canEdit.value;
  return [
    { key: 'name', title: '指标名称', width: 160 },
    { key: 'sourceText', title: '数据来源', width: 90 },
    { key: 'weightText', title: '权重范围(%)', width: 110 },
    { key: 'sequence', title: '适用序列', width: 90 },
    { key: 'refCount', title: '方案引用', width: 100, render: (r: any) => `${r.refCount} 个方案` }
  ];
});

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: '指标信息',
    fields: [
      { key: 'name', label: '指标名称', type: 'text', required: true },
      { key: 'dataSource', label: '数据来源', type: 'select', required: true, options: SOURCE_OPTIONS },
      { key: 'definition', label: '定义与计算口径', type: 'textarea', required: true },
      { key: 'weightMin', label: '权重下限(%)', type: 'number', required: true },
      { key: 'weightMax', label: '权重上限(%)', type: 'number', required: true },
      { key: 'sequence', label: '适用序列', type: 'select', required: true, options: SEQUENCE_OPTIONS }
    ]
  }
]);

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 PERF_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = {
    id: nextId('PI'),
    name: '',
    definition: '',
    dataSource: null,
    weightMin: null,
    weightMax: null,
    sequence: null
  };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）。
  const src = hdb.perfIndicators.find(it => it.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = {
    name: src.name,
    definition: src.definition,
    dataSource: src.dataSource,
    weightMin: src.weightMin,
    weightMax: src.weightMax,
    sequence: src.sequence
  };
}
// 写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
function indicatorSnapshot(
  it: Pick<HrPerfIndicator, 'name' | 'dataSource' | 'weightMin' | 'weightMax' | 'sequence'>
): string {
  return `${it.name}/${SOURCE_TEXT[it.dataSource]}/${it.weightMin}~${it.weightMax}/${it.sequence}`;
}
// 写前数据门：来源合法、名称不重名（排除自身）、权重范围 0~100 有效数字且上限>0、下限≤上限。
// Number(null)=0/Number(undefined)=NaN 均被有效数字门或 required 拦下。空串=通过。
function indicatorFieldsError(model: Record<string, any>): string {
  if (!SOURCE_TEXT[model.dataSource as HrPerfIndicator['dataSource']]) return '数据来源无效';
  const name = String(model.name ?? '').trim();
  const selfId = editingId.value ?? model.id;
  if (hdb.perfIndicators.some(it => it.name === name && it.id !== selfId)) return `指标名称已存在：${name}`;
  const min = Number(model.weightMin);
  const max = Number(model.weightMax);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max > 100 || max <= 0) {
    return '权重范围须为 0~100 的有效数字且上限大于 0';
  }
  if (min > max) return '权重下限不得高于上限';
  return '';
}
// 演示态落库+留痕（后台态由 backendWrite 回填，不本地双写）：编辑按 id 更新真源不重复落库，新增尾插。
function applyLocalIndicator(args: { payload: HrPerfIndicator; src?: HrPerfIndicator; before: string }): void {
  const { payload, src, before } = args;
  if (src) Object.assign(src, payload);
  else hdb.perfIndicators.push(payload);
  logChange({
    entity: 'perfIndicator',
    entityId: payload.id,
    entityName: payload.name,
    field: src ? '编辑' : '新增',
    before,
    after: indicatorSnapshot(payload)
  });
  pushToast('success', src ? '绩效指标已更新' : '绩效指标已新增');
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveIndicator() {
  if (writing) {
    pushToast('error', '指标写入进行中');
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
  if (!editingId.value && !model.id) model.id = nextId('PI');
  const err = indicatorFieldsError(model);
  if (err) {
    pushToast('error', err);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.perfIndicators.find(it => it.id === editingId.value) : undefined;
  if (isEdit && !src) {
    pushToast('error', '指标不存在或已被删除');
    return;
  }
  const payload: HrPerfIndicator = {
    id: editingId.value ?? model.id,
    name: String(model.name).trim(),
    definition: String(model.definition ?? '').trim(),
    dataSource: model.dataSource,
    weightMin: Number(model.weightMin),
    weightMax: Number(model.weightMax),
    sequence: String(model.sequence)
  };
  const before = src ? indicatorSnapshot(src) : '';
  writing = true;
  try {
    const beforeIndicators = hdb.perfIndicators;
    const handled = await backendWrite(hdb.perfIndicators, isEdit ? 'update' : 'create', payload);
    if (syncFailed(handled, beforeIndicators, hdb.perfIndicators)) return;
    if (!handled) applyLocalIndicator({ payload, src, before });
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}
async function removeIndicator(row: { id: string }) {
  if (writing) {
    pushToast('error', '指标写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  const src = hdb.perfIndicators.find(it => it.id === row.id);
  if (!src) return;
  // 引用禁删先于 backendWrite：被方案引用的指标删掉会让 KPI 模板失去指标依据。
  const refs = refCountOf(src.id);
  if (refs) {
    pushToast('error', `指标「${src.name}」被 ${refs} 个方案引用，禁止删除`);
    return;
  }
  writing = true;
  try {
    const beforeIndicators = hdb.perfIndicators;
    const handled = await backendWrite(hdb.perfIndicators, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforeIndicators, hdb.perfIndicators)) return;
    if (handled) return;
    const idx = hdb.perfIndicators.findIndex(it => it.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.perfIndicators.splice(idx, 1);
    const snapshot = indicatorSnapshot(removed);
    logChange({
      entity: 'perfIndicator',
      entityId: removed.id,
      entityName: removed.name,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除绩效指标 ${removed.name}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核收窄后的库维护权（I1 同口径）；
      // 插入点按当前列表状态定位。
      if (!canMaintainLibrary()) return;
      hdb.perfIndicators.splice(Math.min(idx, hdb.perfIndicators.length), 0, removed);
      logChange({
        entity: 'perfIndicator',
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

defineExpose({ indicatorRows, editing, editingId, openCreate, openEdit, saveIndicator, removeIndicator });
</script>

<template>
  <HrPage title="绩效指标">
    <template v-if="canView">
      <HrCrudTable :rows="indicatorRows" :columns="columns" :search-keys="['name', 'definition', 'sequence']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建指标</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NPopconfirm positive-text="删除" @positive-click="() => removeIndicator(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除绩效指标「{{ row.name }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑指标' : '新建指标'"
        class="hr-indicator__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-indicator__save" @click="saveIndicator">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-indicator__denied">
      <NEmpty description="无绩效查看权限（hr:perf:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-indicator__modal) {
  width: 640px;
}
.hr-indicator__save {
  margin-top: 12px;
}
.hr-indicator__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

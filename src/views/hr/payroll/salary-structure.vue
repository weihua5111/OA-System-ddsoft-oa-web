<script setup lang="ts">
// 20261116-chenweihua：薪资结构管理（P2 Task 4，FR-PAY-01 / TC-PAY-01）。结构 CRUD（name/scope）+
// 薪资项行项目编辑（HrForm rows：name/kind/taxable/socialBase/formula/amount，布尔以 '1'/'0' select
// 承载，R49 选项值收窄）；公式变量存在性门（structure/formula 白名单）；被定薪档案引用的结构禁删、
// 被定薪版本引用的薪资项禁删（删掉会让版本链明细失去项名依据）。留痕只记名称/范围/项构成不写金额。
// 依赖：demo/store、demo/source、demo/logic-payroll、core/perms、共享组件。被依赖：/hr/payroll/salary-structure 路由。
// 约束：页面级 PAY_VIEW 守卫；R31 写入口独立复核 hrCan(PAY_EDIT)；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫；结构+薪资项成对写入逐笔 syncFailed 判定（leave-balance 先例），
// 跨记录非事务，整体原子性待后端批量端点，前端不承诺；草稿 id 打开弹窗/首次保存时一次生成挂 editing
// 模型与行对象，失败重试复用（防结构成功后项失败换 id 重发产孤儿结构/重复薪资项）。
import { computed, ref, watch } from 'vue';
import type { HrSalaryItem, HrSalaryStructure } from '@/types/api/hr/payroll';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { round2 } from '../demo/logic-payroll';
import { HR_PERMS, hrCan } from '../core/perms';
import { FORMULA_VARS, unknownFormulaVars } from './structure/formula';

const canView = computed(() => hrCan(HR_PERMS.PAY_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.PAY_EDIT));

function refCountOf(structureId: string): number {
  return hdb.salaryProfiles.filter(p => p.structureId === structureId).length;
}
// 引用计数/项数为派生展示字段不落库；删除守卫与列展示同一口径。
const structureRows = computed(() =>
  hdb.salaryStructures.map(s => ({ ...s, itemCount: s.itemIds.length, refCount: refCountOf(s.id) }))
);
const columns = [
  { key: 'name', title: '结构名称', width: 160 },
  { key: 'scope', title: '适用范围', width: 200 },
  { key: 'itemCount', title: '薪资项', width: 90, render: (r: any) => `${r.itemCount} 项` },
  { key: 'refCount', title: '定薪引用', width: 100, render: (r: any) => `${r.refCount} 人` }
];

const BOOL_OPTIONS = [
  { label: '是', value: '1' },
  { label: '否', value: '0' }
];
const KIND_OPTIONS = [
  { label: '增项', value: 'earning' },
  { label: '减项', value: 'deduction' }
];
const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: '结构信息',
    fields: [
      { key: 'name', label: '结构名称', type: 'text', required: true },
      { key: 'scope', label: '适用范围', type: 'text', required: true },
      {
        key: 'items',
        label: '薪资项',
        type: 'rows',
        required: true,
        rowColumns: [
          { key: 'name', label: '项名称', type: 'text' },
          { key: 'kind', label: '增减', type: 'select', options: KIND_OPTIONS },
          { key: 'taxable', label: '计税', type: 'select', options: BOOL_OPTIONS },
          { key: 'socialBase', label: '计社保基数', type: 'select', options: BOOL_OPTIONS },
          { key: 'formula', label: '计算公式', type: 'text' },
          { key: 'amount', label: '默认金额', type: 'number' }
        ]
      }
    ]
  }
]);

// R29：编辑权收回即关闭残留编辑弹窗（假期类型页同口径）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型（HrForm 全量 emit 浅合并保键），失败重试复用防孤儿结构。
  editing.value = { id: nextId('ST'), name: '', scope: '', items: [] };
}
function itemsOf(structureId: string): HrSalaryItem[] {
  const st = hdb.salaryStructures.find(s => s.id === structureId);
  if (!st) return [];
  return st.itemIds.map(id => hdb.salaryItems.find(it => it.id === id)).filter((it): it is HrSalaryItem => Boolean(it));
}
function openEdit(row: HrSalaryStructure) {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）；布尔转选项值回显。
  const src = hdb.salaryStructures.find(s => s.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = {
    name: src.name,
    scope: src.scope,
    items: itemsOf(src.id).map(it => ({
      id: it.id,
      name: it.name,
      kind: it.kind,
      taxable: it.taxable ? '1' : '0',
      socialBase: it.socialBase ? '1' : '0',
      formula: it.formula,
      amount: it.amount
    }))
  };
}
// 留痕快照只记名称/范围/项构成，不写金额（金额敏感口径统一走 maskSalary，结构默认值无个人薪资语义故省略）。
function structureSnapshot(name: string, scope: string, items: { name: string; kind: string }[]): string {
  return `${name}/${scope}/${items.map(it => `${it.name}(${it.kind === 'earning' ? '增' : '减'})`).join('、')}`;
}
// 行项目门：名称必填且不重名、增减类型合法、金额非负有效数字（NaN/null 先拦，NaN<0 恒 false 会绕过区间门）、
// 公式点号变量须在白名单（TC-PAY-01）。空串=通过。
function rowsError(rows: any[]): string {
  const names = new Set<string>();
  for (const r of rows) {
    const name = String(r.name ?? '').trim();
    if (!name) return '薪资项名称必填';
    if (names.has(name)) return `薪资项名称重复：${name}`;
    names.add(name);
    if (r.kind !== 'earning' && r.kind !== 'deduction') return `薪资项「${name}」增减类型无效`;
    const amount = r.amount === null || r.amount === undefined ? Number.NaN : Number(r.amount);
    if (!Number.isFinite(amount) || amount < 0) return `薪资项「${name}」金额须为非负有效数字`;
    const unknown = unknownFormulaVars(String(r.formula ?? ''));
    if (unknown.length) return `公式变量不存在：${unknown.join('、')}（可用：${FORMULA_VARS.join('、')}）`;
  }
  return '';
}
// 成对写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，中止后续写入保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 被定薪版本引用的薪资项禁删守卫：版本明细按 itemId 解析项名，删掉会让历史版本链失去项名依据。
function removedItemBlocked(structureId: string, removedIds: string[]): boolean {
  if (!removedIds.length) return false;
  const profileIds = new Set(hdb.salaryProfiles.filter(p => p.structureId === structureId).map(p => p.id));
  const referenced = new Set(
    hdb.salaryProfileVersions.filter(v => profileIds.has(v.profileId)).flatMap(v => v.items.map(x => x.itemId))
  );
  return removedIds.some(id => referenced.has(id));
}
// 演示态落库+留痕（后台态由 backendWrite 回填，不本地双写）：编辑按 id 更新真源不重复落库，新增尾插。
function applyLocalStructure(args: {
  payload: HrSalaryStructure;
  items: HrSalaryItem[];
  oldItems: HrSalaryItem[];
  removedIds: string[];
  isEdit: boolean;
}): void {
  const { payload, items, oldItems, removedIds, isEdit } = args;
  const snapshot = structureSnapshot(payload.name, payload.scope, items);
  if (isEdit) {
    const target = hdb.salaryStructures.find(s => s.id === payload.id);
    if (!target) return;
    const before = structureSnapshot(target.name, target.scope, oldItems);
    Object.assign(target, payload);
    for (const it of items) {
      const old = hdb.salaryItems.find(x => x.id === it.id);
      if (old) Object.assign(old, it);
      else hdb.salaryItems.push(it);
    }
    hdb.salaryItems = hdb.salaryItems.filter(it => !removedIds.includes(it.id));
    logChange({
      entity: 'salaryStructure',
      entityId: target.id,
      entityName: target.name,
      field: '薪资结构',
      before,
      after: snapshot
    });
    pushToast('success', '薪资结构已更新');
  } else {
    hdb.salaryStructures.push(payload);
    hdb.salaryItems.push(...items);
    logChange({
      entity: 'salaryStructure',
      entityId: payload.id,
      entityName: payload.name,
      field: '新增',
      before: '',
      after: snapshot
    });
    pushToast('success', '薪资结构已新增');
  }
}
// 草稿 id 一次生成挂 editing 模型/行对象（HrForm 全量 emit 与单元格更新均浅合并保 id），失败重试复用：
// 结构成功后项失败若换新 id 重发，首笔结构即成孤儿、薪资项重复落库（残留无 id 模型在此补一次）。
function ensureDraftIds(model: Record<string, any>, rows: any[]) {
  if (!editingId.value && !model.id) model.id = nextId('ST');
  for (const r of rows) {
    if (!r.id) r.id = nextId('SI');
  }
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveStructure() {
  if (writing) {
    pushToast('error', '结构写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  const rows = model.items as any[];
  const rowErr = rowsError(rows);
  if (rowErr) {
    pushToast('error', rowErr);
    return;
  }
  ensureDraftIds(model, rows);
  const structureId = editingId.value ?? model.id;
  const oldItems = editingId.value ? itemsOf(editingId.value) : [];
  const newIds = new Set(rows.map(r => r.id).filter(Boolean));
  const removedIds = oldItems.filter(it => !newIds.has(it.id)).map(it => it.id);
  if (removedItemBlocked(structureId, removedIds)) {
    pushToast('error', '薪资项被定薪版本引用，禁止删除');
    return;
  }
  const items: HrSalaryItem[] = rows.map(r => ({
    id: r.id,
    structureId,
    name: String(r.name).trim(),
    kind: r.kind,
    taxable: r.taxable === '1',
    socialBase: r.socialBase === '1',
    formula: String(r.formula ?? '').trim(),
    amount: round2(Number(r.amount))
  }));
  const payload: HrSalaryStructure = {
    id: structureId,
    name: String(model.name).trim(),
    scope: String(model.scope).trim(),
    itemIds: items.map(it => it.id)
  };
  const existingItemIds = new Set(oldItems.map(it => it.id));
  writing = true;
  try {
    const beforeStructures = hdb.salaryStructures;
    const handled = await backendWrite(hdb.salaryStructures, editingId.value ? 'update' : 'create', payload);
    if (syncFailed(handled, beforeStructures, hdb.salaryStructures)) return;
    for (const it of items) {
      const beforeItems = hdb.salaryItems;
      // eslint-disable-next-line no-await-in-loop -- 结构+薪资项成对串行：后台态逐笔同步后才写下一笔
      await backendWrite(hdb.salaryItems, existingItemIds.has(it.id) ? 'update' : 'create', it);
      if (syncFailed(handled, beforeItems, hdb.salaryItems)) return;
    }
    if (removedIds.length) {
      const beforeItems = hdb.salaryItems;
      await backendWrite(hdb.salaryItems, 'remove', { ids: removedIds });
      if (syncFailed(handled, beforeItems, hdb.salaryItems)) return;
    }
    if (!handled) {
      applyLocalStructure({ payload, items, oldItems, removedIds, isEdit: editingId.value !== null });
    }
    editing.value = null;
  } finally {
    writing = false;
  }
}
async function removeStructure(row: HrSalaryStructure) {
  if (writing) {
    pushToast('error', '结构写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  // 引用禁删先于 backendWrite：被定薪引用的结构删掉会让档案失去薪资项与核算依据。
  const refs = refCountOf(row.id);
  if (refs) {
    pushToast('error', `薪资结构「${row.name}」被定薪档案引用（${refs} 人），禁止删除`);
    return;
  }
  const removedItems = itemsOf(row.id);
  writing = true;
  try {
    const beforeStructures = hdb.salaryStructures;
    const handled = await backendWrite(hdb.salaryStructures, 'remove', { ids: [row.id] });
    if (syncFailed(handled, beforeStructures, hdb.salaryStructures)) return;
    if (removedItems.length) {
      const beforeItems = hdb.salaryItems;
      await backendWrite(hdb.salaryItems, 'remove', { ids: removedItems.map(it => it.id) });
      if (syncFailed(handled, beforeItems, hdb.salaryItems)) return;
    }
    if (handled) return;
    const idx = hdb.salaryStructures.findIndex(s => s.id === row.id);
    if (idx < 0) return;
    const [removed] = hdb.salaryStructures.splice(idx, 1);
    hdb.salaryItems = hdb.salaryItems.filter(it => it.structureId !== removed.id);
    const snapshot = structureSnapshot(removed.name, removed.scope, removedItems);
    logChange({
      entity: 'salaryStructure',
      entityId: removed.id,
      entityName: removed.name,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除薪资结构 ${removed.name}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权；插入点按当前列表状态定位，
      // 结构+薪资项一并恢复，补「撤销删除」留痕。
      if (!hrCan(HR_PERMS.PAY_EDIT)) return;
      hdb.salaryStructures.splice(Math.min(idx, hdb.salaryStructures.length), 0, removed);
      hdb.salaryItems.push(...removedItems);
      logChange({
        entity: 'salaryStructure',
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

defineExpose({ structureRows, editing, openCreate, openEdit, saveStructure, removeStructure });
</script>

<template>
  <HrPage title="薪资结构">
    <template v-if="canView">
      <HrCrudTable :rows="structureRows" :columns="columns" :search-keys="['name', 'scope']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建结构</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NPopconfirm positive-text="删除" @positive-click="() => removeStructure(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除薪资结构「{{ row.name }}」及其薪资项？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑结构' : '新建结构'"
        class="hr-structure__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-structure__save" @click="saveStructure">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-structure__denied">
      <NEmpty description="无薪酬查看权限（hr:pay:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-structure__modal) {
  width: 720px;
}
.hr-structure__save {
  margin-top: 12px;
}
.hr-structure__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

<script setup lang="ts">
// 20261116-chenweihua：定薪档案（P2 Task 4，FR-PAY-02 / TC-PAY-02）。定薪列表（员工/结构/当前版本
// 生效日/基本工资）+版本链抽屉（profile/version-drawer，HrTimeline+版本明细）+手动定薪/调薪入口
// （PAY_EDIT，新版本 effectDate+sourceDoc 留痕）。双投影口径：salaryProfileVersions 与 P0 salaryHistory
// 演示期双投影（P0 effectTransfer 只写 salaryHistory，本页只写 salaryProfileVersions），版本链以本集合
// 为准，后端统一后单一真源，不跨写 P0 集合。薪资金额展示侧按 SALARY_VIEW 掩码「授权可见」（P0 R49），
// 编辑态同法（transfer.vue 先例）：无 SALARY_VIEW 时弹窗金额行只读占位、草稿不灌明文，保存金额键不入草稿
// 沿用原版本值（定薪无原版本取结构默认值）；写入侧留痕一律 maskSalary（台账对 deptManager 可见，明文不得入留痕）。
// 依赖：demo/store、demo/source、demo/logic、demo/logic-payroll、core/perms、共享组件。被依赖：/hr/payroll/salary-profile 路由。
// 约束：页面级 PAY_VIEW 守卫；R31 写入口独立复核 hrCan(PAY_EDIT)；R29 授权收回即关闭残留定薪/调薪弹窗
// （版本链查看属 PAY_VIEW，不收）；R44 in-flight 守卫；版本+档案成对写入逐笔 syncFailed（leave-balance 先例）；
// 草稿 id 打开弹窗时一次生成挂 editing 模型，失败重试复用（防版本成功后档案失败换 id 重发产幻影版本）。
import { computed, ref, watch } from 'vue';
import type { HrEmployee } from '@/types/api/hr/core';
import type { HrSalaryProfile, HrSalaryProfileVersion, HrSalaryStructure } from '@/types/api/hr/payroll';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { maskSalary } from '../demo/logic';
import { round2 } from '../demo/logic-payroll';
import { HR_PERMS, hrCan } from '../core/perms';
import VersionDrawer from './profile/version-drawer.vue';

const canView = computed(() => hrCan(HR_PERMS.PAY_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.PAY_EDIT));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));

const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const structureMap = computed(() => new Map(hdb.salaryStructures.map(s => [s.id, s])));
function baseItemOf(structureId: string) {
  return hdb.salaryItems.find(it => it.structureId === structureId && it.name === '基本工资');
}
// 派生展示行（姓名/结构名/生效日/基本工资不落库）；基本工资按当前版本 items 解析，缺项记 0 不臆造。
// 掩码串在行投影期生成（R49）：授权变化→rows 重算→NDataTable 感知数据变化重渲单元格；
// 若只在列 render 闭包读授权，columns/data 引用均不变，表格停留在旧掩码态。
const profileRows = computed(() =>
  hdb.salaryProfiles.map(p => {
    const emp = empMap.value.get(p.userId);
    const version = hdb.salaryProfileVersions.find(v => v.id === p.currentVersionId);
    const baseItem = baseItemOf(p.structureId);
    const baseSalary = version?.items.find(x => x.itemId === baseItem?.id)?.amount ?? 0;
    return {
      ...p,
      userName: emp?.name ?? p.userId,
      employeeNo: emp?.employeeNo ?? '',
      structureName: structureMap.value.get(p.structureId)?.name ?? p.structureId,
      effectDate: version?.effectDate ?? '',
      baseSalary,
      baseSalaryText: canSalary.value ? String(baseSalary) : '授权可见'
    };
  })
);
const columns = [
  { key: 'userName', title: '员工', width: 160, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'structureName', title: '薪资结构', width: 160 },
  { key: 'effectDate', title: '当前版本生效日', width: 130 },
  { key: 'baseSalaryText', title: '基本工资', width: 110 }
];

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
// 手动定薪对象仅限在职且无档案者（一人一档，重复定薪走调薪）；调薪时员工/结构固定不入选。
const settingEmployeeOptions = computed(() => {
  const profiled = new Set(hdb.salaryProfiles.map(p => p.userId));
  return hdb.employees
    .filter(e => (e.empStatus === 'regular' || e.empStatus === 'probation') && !profiled.has(e.id))
    .map(e => ({ label: `${e.name}（${e.employeeNo}）`, value: e.id }));
});
const structureOptions = computed(() => hdb.salaryStructures.map(s => ({ label: s.name, value: s.id })));
const sections = computed<HrSection[]>(() => [
  {
    title: editingId.value ? '调薪信息' : '定薪信息',
    fields: [
      ...(editingId.value
        ? []
        : [
            {
              key: 'userId',
              label: '员工',
              type: 'select' as const,
              required: true,
              options: settingEmployeeOptions.value
            },
            {
              key: 'structureId',
              label: '薪资结构',
              type: 'select' as const,
              required: true,
              options: structureOptions.value
            }
          ]),
      { key: 'effectDate', label: '生效日期', type: 'date' as const, required: true },
      { key: 'sourceDoc', label: '来源单据', type: 'text' as const, required: true }
    ]
  }
]);
// 金额行按结构薪资项预填（项名权威来自结构，只填金额）；定薪取结构默认值，调薪取当前版本金额。
// R49 编辑态掩码：无 SALARY_VIEW 时不灌明文（null 占位，模板渲「授权可见」只读占位），保存时金额键不入草稿。
function prefillItems(structureId: string, versionId?: string) {
  const st = structureMap.value.get(structureId);
  if (!st || !editing.value) return;
  const version = versionId ? hdb.salaryProfileVersions.find(v => v.id === versionId) : undefined;
  editing.value.items = st.itemIds.map(id => {
    const it = hdb.salaryItems.find(x => x.id === id);
    return {
      itemId: id,
      name: it?.name ?? id,
      amount: canSalary.value ? (version?.items.find(x => x.itemId === id)?.amount ?? it?.amount ?? 0) : null
    };
  });
}
// 定薪态切换结构即按新结构重建金额行（调薪态结构固定，不重建以免覆盖当前版本预填）。
watch(
  () => editing.value?.structureId,
  (sid, old) => {
    if (!editing.value || editingId.value || !sid || sid === old) return;
    prefillItems(sid);
  }
);
// R29：编辑权收回即关闭残留定薪/调薪弹窗（版本链查看属 PAY_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
// R49 编辑态掩码：授权变化即重建金额行——收回 SALARY_VIEW 时已灌入草稿的明文即清（防残留模型泄露），
// 补授权时按原值重填（未保存修改让位于掩码闭合，transfer.vue 编辑态隐藏薪资同口径）。
watch(canSalary, () => {
  if (!editing.value) return;
  const p = editingId.value ? hdb.salaryProfiles.find(x => x.id === editingId.value) : undefined;
  const sid = p?.structureId ?? editing.value.structureId;
  if (sid) prefillItems(sid, p?.currentVersionId);
});
function openSetting() {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型（HrForm 全量 emit 浅合并保键），失败重试复用防幻影版本/孤儿档案。
  editing.value = {
    draftId: nextId('SP'),
    versionId: nextId('SPV'),
    userId: null,
    structureId: null,
    effectDate: null,
    sourceDoc: '',
    items: []
  };
}
function openAdjust(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）。
  const p = hdb.salaryProfiles.find(x => x.id === row.id);
  if (!p) return;
  editingId.value = p.id;
  // 版本 id 一次生成挂模型：版本成功后档案失败重试复用，不另起新 id 产幻影版本。
  editing.value = {
    versionId: nextId('SPV'),
    userId: p.userId,
    structureId: p.structureId,
    effectDate: null,
    sourceDoc: '',
    items: []
  };
  prefillItems(p.structureId, p.currentVersionId);
}
function setItemAmount(idx: number, v: number | null) {
  // R49：掩码态金额写入口闭合，残留直调也不得把金额灌入草稿。
  if (!editing.value || !canSalary.value) return;
  editing.value.items = editing.value.items.map((r: any, i: number) => (i === idx ? { ...r, amount: v } : r));
}
// 成对写入逐笔成功判定（leave-balance 先例）：以回填数组身份判定，未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
interface ProfileDraft {
  emp: HrEmployee;
  structure: HrSalaryStructure;
  effectDate: string;
  sourceDoc: string;
  items: { itemId: string; amount: number }[];
}
// R49 编辑态掩码的保存侧闭合：无 SALARY_VIEW 时金额键不入草稿——调薪沿用当前版本金额、定薪取结构默认值
// （模型金额是 null 占位或 HrForm 全量 emit 回流残值，一律不信任），防持 PAY_EDIT 者借保存覆写/窥探金额。
function trustedItems(model: Record<string, any>, structure: HrSalaryStructure): any[] {
  if (canSalary.value) return model.items as any[];
  const profile = editingId.value ? hdb.salaryProfiles.find(p => p.id === editingId.value) : undefined;
  const version = hdb.salaryProfileVersions.find(v => v.id === profile?.currentVersionId);
  return structure.itemIds.map(id => {
    const it = hdb.salaryItems.find(x => x.id === id);
    return {
      itemId: id,
      name: it?.name ?? id,
      amount: version?.items.find(x => x.itemId === id)?.amount ?? it?.amount ?? 0
    };
  });
}
// 写前数据门：在职/结构存在/一人一档/生效日格式/金额非负有效数字（NaN/null 先拦，NaN<0 恒 false 会绕过区间门）。
// 通过返回草稿，拒绝返回提示文案（调用方弹错中止）。
function resolveDraft(model: Record<string, any>): ProfileDraft | string {
  const emp = empMap.value.get(model.userId);
  if (!emp || (emp.empStatus !== 'regular' && emp.empStatus !== 'probation')) return '仅在职员工可定薪';
  const structure = structureMap.value.get(model.structureId);
  if (!structure) return '薪资结构不存在';
  // 一人一档：已有档案者残留模型直调也拒（重复定薪会让版本链失去唯一归属）。
  if (!editingId.value && hdb.salaryProfiles.some(p => p.userId === emp.id)) return '该员工已有定薪档案，请走调薪';
  const effectDate = String(model.effectDate ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectDate)) return '生效日期须为有效日期';
  const rows = trustedItems(model, structure);
  for (const r of rows) {
    const amount = r.amount === null || r.amount === undefined ? Number.NaN : Number(r.amount);
    if (!Number.isFinite(amount) || amount < 0) return `薪资项「${r.name}」金额须为非负有效数字`;
  }
  return {
    emp,
    structure,
    effectDate,
    sourceDoc: String(model.sourceDoc).trim(),
    items: rows.map(r => ({ itemId: r.itemId, amount: round2(Number(r.amount)) }))
  };
}
// currentVersion 口径：生效日≤本地今天的版本中取最新（同日取后写入者）；全在未来则回落 fallback
// （调薪保持原当前版、定薪落首版，种子 currentVersionId 同口径）。Task 7 核算按 effectDate≤月末另行解析。
function resolveCurrentVersionId(profileId: string, version: HrSalaryProfileVersion, fallback: string): string {
  const today = localTimestamp().slice(0, 10);
  const candidates = [...hdb.salaryProfileVersions.filter(v => v.profileId === profileId), version].filter(
    v => v.effectDate <= today
  );
  if (!candidates.length) return fallback;
  return candidates.reduce((a, b) => (b.effectDate >= a.effectDate ? b : a)).id;
}
function baseAmountOf(v: HrSalaryProfileVersion | undefined, structureId: string): number {
  return v?.items.find(x => x.itemId === baseItemOf(structureId)?.id)?.amount ?? 0;
}
// 写入侧留痕一律掩码（R49）：台账对 deptManager 可见，明文金额不得入留痕。
function profileLogPair(
  old: HrSalaryProfile | undefined,
  version: HrSalaryProfileVersion,
  structureId: string
): { before: string; after: string } {
  const oldVersion = old ? hdb.salaryProfileVersions.find(v => v.id === old.currentVersionId) : undefined;
  const before = old
    ? `${oldVersion?.effectDate ?? ''} 基本工资${maskSalary(baseAmountOf(oldVersion, structureId))}`
    : '';
  const after = `${version.effectDate} 生效 ${version.sourceDoc} 基本工资${maskSalary(baseAmountOf(version, structureId))}`;
  return { before, after };
}
// 演示态落库+留痕（后台态由 backendWrite 回填，不本地双写）；调薪目标中途被删则中止返回 false。
function applyLocalProfile(args: {
  version: HrSalaryProfileVersion;
  payload: HrSalaryProfile;
  isEdit: boolean;
  entityName: string;
  before: string;
  after: string;
}): boolean {
  const { version, payload, isEdit, entityName, before, after } = args;
  const target = isEdit ? hdb.salaryProfiles.find(p => p.id === payload.id) : undefined;
  if (isEdit && !target) return false;
  hdb.salaryProfileVersions.push(version);
  if (target) Object.assign(target, payload);
  else hdb.salaryProfiles.push(payload);
  logChange({
    entity: 'salaryProfile',
    entityId: payload.id,
    entityName,
    field: isEdit ? '调薪' : '定薪',
    before,
    after,
    sourceDoc: version.sourceDoc
  });
  pushToast('success', isEdit ? '调薪已保存' : '定薪已保存');
  return true;
}
// 草稿 id 一次生成挂 editing 模型（openSetting/openAdjust 已挂；残留无 id 模型在此补一次），
// 失败重试复用：版本成功后档案失败若换新 id 重发，首笔版本即成幻影。
function ensureDraftIds(model: Record<string, any>) {
  if (!model.versionId) model.versionId = nextId('SPV');
  if (!editingId.value && !model.draftId) model.draftId = nextId('SP');
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveProfile() {
  if (writing) {
    pushToast('error', '定薪写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  const draft = resolveDraft(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  ensureDraftIds(model);
  const profileId = editingId.value ?? model.draftId;
  const old = editingId.value ? hdb.salaryProfiles.find(p => p.id === editingId.value) : undefined;
  if (editingId.value && !old) return;
  const version: HrSalaryProfileVersion = {
    id: model.versionId,
    profileId,
    effectDate: draft.effectDate,
    items: draft.items,
    sourceDoc: draft.sourceDoc
  };
  const payload: HrSalaryProfile = {
    id: profileId,
    userId: draft.emp.id,
    structureId: draft.structure.id,
    currentVersionId: resolveCurrentVersionId(profileId, version, old?.currentVersionId ?? version.id)
  };
  const { before, after } = profileLogPair(old, version, draft.structure.id);
  writing = true;
  try {
    // 版本+档案成对写入：版本先落（档案 currentVersionId 引用它），失败即中止不更新档案。
    const beforeVersions = hdb.salaryProfileVersions;
    const handled = await backendWrite(hdb.salaryProfileVersions, 'create', version);
    if (syncFailed(handled, beforeVersions, hdb.salaryProfileVersions)) return;
    const beforeProfiles = hdb.salaryProfiles;
    await backendWrite(hdb.salaryProfiles, old ? 'update' : 'create', payload);
    if (syncFailed(handled, beforeProfiles, hdb.salaryProfiles)) return;
    const localOk =
      handled ||
      applyLocalProfile({
        version,
        payload,
        isEdit: old !== undefined,
        entityName: `${draft.emp.name} ${draft.structure.name}`,
        before,
        after
      });
    if (!localOk) return;
    editing.value = null;
  } finally {
    writing = false;
  }
}

const versionProfile = ref<HrSalaryProfile | null>(null);
function openVersions(row: { id: string }) {
  // 按 id 重解析真源（R39 同口径）：抽屉须跟随真源刷新。
  versionProfile.value = hdb.salaryProfiles.find(p => p.id === row.id) ?? null;
}
const adjustTarget = computed(() => {
  const p = editingId.value ? hdb.salaryProfiles.find(x => x.id === editingId.value) : undefined;
  if (!p) return '';
  return `${empMap.value.get(p.userId)?.name ?? p.userId} · ${structureMap.value.get(p.structureId)?.name ?? p.structureId}`;
});

defineExpose({
  profileRows,
  canSalary,
  editing,
  editingId,
  openSetting,
  openAdjust,
  setItemAmount,
  saveProfile,
  openVersions,
  versionProfile
});
</script>

<template>
  <HrPage title="定薪档案">
    <template v-if="canView">
      <HrCrudTable :rows="profileRows" :columns="columns" :search-keys="['userName', 'employeeNo', 'structureName']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openSetting">手动定薪</NButton>
        </template>
        <template #actions="{ row }">
          <NButton text size="small" type="primary" @click="openVersions(row)">版本链</NButton>
          <NButton v-if="canEdit" text size="small" type="primary" @click="openAdjust(row)">调薪</NButton>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '调薪' : '手动定薪'"
        class="hr-profile__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <div v-if="editingId" class="hr-profile__target">{{ adjustTarget }}</div>
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <div class="hr-profile__items">
            <div v-for="(it, idx) in editing.items as any[]" :key="it.itemId" class="hr-profile__item">
              <span class="hr-profile__item-name">{{ it.name }}</span>
              <!-- R49 编辑态掩码：无 SALARY_VIEW 时金额行只读占位，不渲可编辑输入（transfer.vue 先例同法） -->
              <span v-if="!canSalary" class="hr-profile__item-masked">授权可见</span>
              <NInputNumber
                v-else
                :value="it.amount"
                size="small"
                class="hr-profile__item-amount"
                @update:value="(v: number | null) => setItemAmount(idx, v)"
              />
            </div>
          </div>
          <NButton type="primary" block class="hr-profile__save" @click="saveProfile">保存</NButton>
        </template>
      </NModal>
      <VersionDrawer v-model:profile="versionProfile" :can-salary="canSalary" />
    </template>
    <div v-else class="hr-profile__denied">
      <NEmpty description="无薪酬查看权限（hr:pay:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-profile__modal) {
  width: 640px;
}
.hr-profile__target {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
}
.hr-profile__items {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}
.hr-profile__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.hr-profile__item-name {
  font-size: 13px;
}
.hr-profile__item-amount {
  width: 200px;
}
.hr-profile__item-masked {
  width: 200px;
  font-size: 13px;
  text-align: right;
  opacity: 0.6;
}
.hr-profile__save {
  margin-top: 12px;
}
.hr-profile__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

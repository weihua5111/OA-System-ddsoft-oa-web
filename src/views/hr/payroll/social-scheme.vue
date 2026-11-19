<script setup lang="ts">
// 20261116-chenweihua：社保方案（P2 Task 5，FR-PAY-03）。方案 CRUD（city/year/六险一金比例 unit+personal/
// 基数上下限）；比例以 0-1 小数录入（DTO 契约），表单拍平承载嵌套比例，保存映射回 DTO；比例 0-1 校验
// （NaN/null 先拦，NaN<0 恒 false 会绕过区间门）；同城市同年度唯一；被参保登记引用的方案禁删
// （删掉会让参保失去比例与上下限依据）。比例/上下限是城市政策参数非个人薪资，留痕不涉掩码口径。
// 依赖：demo/store、demo/source、demo/logic-payroll、core/perms、共享组件。被依赖：/hr/payroll/social-scheme 路由。
// 约束：页面级 PAY_VIEW 守卫；R31 写入口独立复核 hrCan(PAY_EDIT)；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫；后台态写经 backendWrite 逐笔 syncFailed 判定（leave-balance 先例）。
import { computed, ref, watch } from 'vue';
import type { HrSocialScheme } from '@/types/api/hr/payroll';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { round2 } from '../demo/logic-payroll';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.PAY_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.PAY_EDIT));

function refCountOf(schemeId: string): number {
  return hdb.socialEnrollments.filter(e => e.schemeId === schemeId).length;
}
// 比例列百分比投影（0.16→16%）；引用计数为派生展示字段不落库，删除守卫与列展示同一口径。
function pct(v: number): string {
  return `${round2(v * 100)}%`;
}
function pairText(p: { unit: number; personal: number }): string {
  return `单位 ${pct(p.unit)} / 个人 ${pct(p.personal)}`;
}
const schemeRows = computed(() =>
  hdb.socialSchemes.map(s => ({
    ...s,
    pensionText: pairText(s.pension),
    medicalText: pairText(s.medical),
    unemploymentText: pairText(s.unemployment),
    injuryText: pct(s.injury.unit),
    maternityText: pct(s.maternity.unit),
    housingFundText: pairText(s.housingFund),
    baseRange: `${s.baseMin} ~ ${s.baseMax}`,
    refCount: refCountOf(s.id)
  }))
);
const columns = [
  { key: 'city', title: '城市', width: 80 },
  { key: 'year', title: '年度', width: 70 },
  { key: 'pensionText', title: '养老', width: 150 },
  { key: 'medicalText', title: '医疗', width: 150 },
  { key: 'unemploymentText', title: '失业', width: 150 },
  { key: 'injuryText', title: '工伤(单位)', width: 90 },
  { key: 'maternityText', title: '生育(单位)', width: 90 },
  { key: 'housingFundText', title: '公积金', width: 150 },
  { key: 'baseRange', title: '基数上下限', width: 130 },
  { key: 'refCount', title: '参保引用', width: 90, render: (r: any) => `${r.refCount} 人` }
];

// 比例字段拍平映射表：表单模型键 ↔ DTO 嵌套键 ↔ 校验点名标签，三处同一真源。
const RATE_FIELDS = [
  { key: 'pensionUnit', label: '养老单位' },
  { key: 'pensionPersonal', label: '养老个人' },
  { key: 'medicalUnit', label: '医疗单位' },
  { key: 'medicalPersonal', label: '医疗个人' },
  { key: 'unemploymentUnit', label: '失业单位' },
  { key: 'unemploymentPersonal', label: '失业个人' },
  { key: 'injuryUnit', label: '工伤单位' },
  { key: 'maternityUnit', label: '生育单位' },
  { key: 'housingFundUnit', label: '公积金单位' },
  { key: 'housingFundPersonal', label: '公积金个人' }
] as const;

const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: '方案信息',
    fields: [
      { key: 'city', label: '参保城市', type: 'text', required: true },
      { key: 'year', label: '生效年度', type: 'number', required: true },
      { key: 'baseMin', label: '基数下限', type: 'number', required: true },
      { key: 'baseMax', label: '基数上限', type: 'number', required: true }
    ]
  },
  {
    title: '缴费比例（0-1 小数，如 0.16 表示 16%）',
    fields: RATE_FIELDS.map(f => ({ key: f.key, label: f.label, type: 'number' as const, required: true }))
  }
]);

// R29：编辑权收回即关闭残留编辑弹窗（salary-structure 同口径）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
function emptyModel(): Record<string, any> {
  const model: Record<string, any> = {
    city: '',
    year: Number(localTimestamp().slice(0, 4)),
    baseMin: null,
    baseMax: null
  };
  RATE_FIELDS.forEach(f => {
    model[f.key] = 0;
  });
  return model;
}
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  editingId.value = null;
  editing.value = emptyModel();
}
// 嵌套 DTO 拍平回显；列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）。
function toModel(s: HrSocialScheme): Record<string, any> {
  return {
    city: s.city,
    year: s.year,
    pensionUnit: s.pension.unit,
    pensionPersonal: s.pension.personal,
    medicalUnit: s.medical.unit,
    medicalPersonal: s.medical.personal,
    unemploymentUnit: s.unemployment.unit,
    unemploymentPersonal: s.unemployment.personal,
    injuryUnit: s.injury.unit,
    maternityUnit: s.maternity.unit,
    housingFundUnit: s.housingFund.unit,
    housingFundPersonal: s.housingFund.personal,
    baseMin: s.baseMin,
    baseMax: s.baseMax
  };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const src = hdb.socialSchemes.find(s => s.id === row.id);
  if (!src) return;
  editingId.value = src.id;
  editing.value = toModel(src);
}
function toScheme(model: Record<string, any>, id: string): HrSocialScheme {
  return {
    id,
    city: String(model.city).trim(),
    year: Number(model.year),
    pension: { unit: Number(model.pensionUnit), personal: Number(model.pensionPersonal) },
    medical: { unit: Number(model.medicalUnit), personal: Number(model.medicalPersonal) },
    unemployment: { unit: Number(model.unemploymentUnit), personal: Number(model.unemploymentPersonal) },
    injury: { unit: Number(model.injuryUnit) },
    maternity: { unit: Number(model.maternityUnit) },
    housingFund: { unit: Number(model.housingFundUnit), personal: Number(model.housingFundPersonal) },
    baseMin: round2(Number(model.baseMin)),
    baseMax: round2(Number(model.baseMax))
  };
}
// 写前数据门：年度有效、比例 0-1（NaN/null 先拦）、基数非负且下限≤上限。空串=通过。
function schemeError(model: Record<string, any>): string {
  const year = Number(model.year);
  if (!Number.isInteger(year) || year < 1970 || year > 2100) return '年度须为有效年份';
  for (const f of RATE_FIELDS) {
    const v = model[f.key] === null || model[f.key] === undefined ? Number.NaN : Number(model[f.key]);
    if (!Number.isFinite(v) || v < 0 || v > 1) return `比例「${f.label}」须为 0-1 之间的有效数字`;
  }
  const min = model.baseMin === null || model.baseMin === undefined ? Number.NaN : Number(model.baseMin);
  const max = model.baseMax === null || model.baseMax === undefined ? Number.NaN : Number(model.baseMax);
  if (!Number.isFinite(min) || min < 0 || !Number.isFinite(max) || max < 0) return '基数须为非负有效数字';
  if (min > max) return '基数下限不得高于上限';
  return '';
}
function schemeSnapshot(s: HrSocialScheme): string {
  const rates = RATE_FIELDS.map(f => `${f.label}${pct(Number(toModel(s)[f.key]))}`).join('、');
  return `${s.city}/${s.year}/基数${s.baseMin}-${s.baseMax}/${rates}`;
}
// 成对写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由不代表成功，
// 成功回填必整体替换数组（reloadDataset），故以回填数组身份判定：未变即失败，保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveScheme() {
  if (writing) {
    pushToast('error', '方案写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  const err = schemeError(model);
  if (err) {
    pushToast('error', err);
    return;
  }
  const payload = toScheme(model, editingId.value ?? nextId('SS'));
  // 同城市同年度唯一（编辑排除自身）：重复方案会让参保登记与核算取数歧义。
  const dup = hdb.socialSchemes.some(s => s.city === payload.city && s.year === payload.year && s.id !== payload.id);
  if (dup) {
    pushToast('error', '该城市该年度已有社保方案');
    return;
  }
  const isEdit = editingId.value !== null;
  const old = isEdit ? hdb.socialSchemes.find(s => s.id === payload.id) : undefined;
  if (isEdit && !old) return;
  writing = true;
  try {
    const beforeSchemes = hdb.socialSchemes;
    const handled = await backendWrite(hdb.socialSchemes, isEdit ? 'update' : 'create', payload);
    if (syncFailed(handled, beforeSchemes, hdb.socialSchemes)) return;
    if (!handled) {
      // 演示态落库+留痕（后台态由 backendWrite 回填，不本地双写）。
      const snapshot = schemeSnapshot(payload);
      if (old) {
        const before = schemeSnapshot(old);
        Object.assign(old, payload);
        logChange({
          entity: 'socialScheme',
          entityId: old.id,
          entityName: `${old.city} ${old.year}`,
          field: '社保方案',
          before,
          after: snapshot
        });
        pushToast('success', '社保方案已更新');
      } else {
        hdb.socialSchemes.push(payload);
        logChange({
          entity: 'socialScheme',
          entityId: payload.id,
          entityName: `${payload.city} ${payload.year}`,
          field: '新增',
          before: '',
          after: snapshot
        });
        pushToast('success', '社保方案已新增');
      }
    }
    editing.value = null;
  } finally {
    writing = false;
  }
}
async function removeScheme(row: { id: string }) {
  if (writing) {
    pushToast('error', '方案写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无薪酬编辑权限');
    return;
  }
  const src = hdb.socialSchemes.find(s => s.id === row.id);
  if (!src) return;
  // 引用禁删先于 backendWrite：被参保引用的方案删掉会让参保失去比例与上下限依据。
  const refs = refCountOf(src.id);
  if (refs) {
    pushToast('error', `社保方案「${src.city} ${src.year}」被参保登记引用（${refs} 人），禁止删除`);
    return;
  }
  writing = true;
  try {
    const beforeSchemes = hdb.socialSchemes;
    const handled = await backendWrite(hdb.socialSchemes, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforeSchemes, hdb.socialSchemes)) return;
    if (handled) return;
    const idx = hdb.socialSchemes.findIndex(s => s.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.socialSchemes.splice(idx, 1);
    const snapshot = schemeSnapshot(removed);
    logChange({
      entity: 'socialScheme',
      entityId: removed.id,
      entityName: `${removed.city} ${removed.year}`,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除社保方案 ${removed.city} ${removed.year}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权；插入点按当前列表状态定位。
      if (!hrCan(HR_PERMS.PAY_EDIT)) return;
      hdb.socialSchemes.splice(Math.min(idx, hdb.socialSchemes.length), 0, removed);
      logChange({
        entity: 'socialScheme',
        entityId: removed.id,
        entityName: `${removed.city} ${removed.year}`,
        field: '撤销删除',
        before: '',
        after: snapshot
      });
    });
  } finally {
    writing = false;
  }
}

defineExpose({ schemeRows, editing, editingId, openCreate, openEdit, saveScheme, removeScheme });
</script>

<template>
  <HrPage title="社保方案">
    <template v-if="canView">
      <HrCrudTable :rows="schemeRows" :columns="columns" :search-keys="['city']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建方案</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NPopconfirm positive-text="删除" @positive-click="() => removeScheme(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除社保方案「{{ row.city }} {{ row.year }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑方案' : '新建方案'"
        class="hr-social-scheme__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-social-scheme__save" @click="saveScheme">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-social-scheme__denied">
      <NEmpty description="无薪酬查看权限（hr:pay:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-social-scheme__modal) {
  width: 720px;
}
.hr-social-scheme__save {
  margin-top: 12px;
}
.hr-social-scheme__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

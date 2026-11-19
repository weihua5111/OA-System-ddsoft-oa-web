<script setup lang="ts">
// 20261116-chenweihua：职位发布（P3 Task 4，FR-REC-02）。职位 CRUD（关联需求/JD/要求/salaryMin-Max/
// 地点/渠道）+状态门 open→paused→closed（paused 可恢复 open，closed 终态拒绝一切迁移与编辑）。
// 薪资范围属薪资敏感口径（R49 双侧）：展示列按 SALARY_VIEW 掩码「授权可见」，写入侧留痕一律
// maskSalary（台账对 deptManager 可见，明文不得入留痕）。编辑态同口径闭合（审查 C1，transfer.vue
// 先例）：无 SALARY_VIEW 时薪资字段整体隐藏、模型不拷明文（null 占位），保存保留真源原值防
// HrForm 全量 emit 回流破坏；新建无真源可保值且薪资范围必填，明确拒绝。被面试或 Offer 引用的职位禁删
// （删掉会让面试记录与 Offer 失去职位依据，salary-structure 引用禁删先例）。
// 依赖：demo/store、demo/source、demo/logic、core/perms、共享组件。被依赖：/hr/recruit/posting 路由。
// 约束：页面级 REC_VIEW 守卫；R31 写入口独立复核 hrCan(REC_EDIT)；R29 授权收回即关闭残留编辑弹窗；
// R44 写入口 in-flight 守卫；syncFailed 数组身份判定（leave-balance 先例）；草稿 id 打开弹窗一次生成
// 挂 editing 模型（HrForm 全量 emit 浅合并保 id），失败重试复用防重复落库。
import { computed, ref, watch } from 'vue';
import type { HrJobPosting } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import HrForm from '../components/hr-form.vue';
import type { HrSection } from '../components/hr-form.vue';
import { hdb, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { maskSalary } from '../demo/logic';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.REC_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.REC_EDIT));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));

const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d])));
const postMap = computed(() => new Map(hdb.posts.map(p => [p.id, p])));
const demandMap = computed(() => new Map(hdb.recruitDemands.map(d => [d.id, d])));
const STATUS_TEXT: Record<HrJobPosting['status'], string> = { open: '开放', paused: '暂停', closed: '已关闭' };
// 页面状态门：closed 终态；暂停可恢复（招聘节奏调整），关闭不可逆。
const POSTING_TRANSITIONS: Record<string, Partial<Record<string, HrJobPosting['status']>>> = {
  open: { pause: 'paused', close: 'closed' },
  paused: { resume: 'open', close: 'closed' },
  closed: {}
};
const ACTION_TOAST: Record<string, string> = { pause: '职位已暂停', resume: '职位已恢复开放', close: '职位已关闭' };
// 渠道口径与种子 CHANNELS 一致（内推/猎头/招聘网站/校园招聘）。
const CHANNEL_OPTIONS = ['内推', '猎头', '招聘网站', '校园招聘'].map(c => ({ label: c, value: c }));
function demandLabel(demandId: string): string {
  const d = demandMap.value.get(demandId);
  if (!d) return demandId;
  return `${deptMap.value.get(d.deptId)?.name ?? d.deptId}/${postMap.value.get(d.postId)?.name ?? d.postId}`;
}
// 派生展示行（关联需求名/薪资文案/状态文案不落库）；薪资范围随 SALARY_VIEW 掩码（R49）。
const postingRows = computed(() =>
  hdb.jobPostings.map(p => ({
    ...p,
    demandText: demandLabel(p.demandId),
    salaryText: canSalary.value ? `${p.salaryMin}~${p.salaryMax}` : '授权可见',
    statusText: STATUS_TEXT[p.status]
  }))
);
const columns = [
  { key: 'title', title: '职位', width: 160 },
  { key: 'demandText', title: '关联需求', width: 160 },
  { key: 'salaryText', title: '薪资范围', width: 110 },
  { key: 'location', title: '地点', width: 90 },
  { key: 'channel', title: '渠道', width: 100 },
  { key: 'statusText', title: '状态', width: 80 }
];

const demandOptions = computed(() =>
  hdb.recruitDemands.map(d => ({ label: `${demandLabel(d.id)}（${d.id}）`, value: d.id }))
);
const formRef = ref<InstanceType<typeof HrForm>>();
const editingId = ref<string | null>(null);
const editing = ref<Record<string, any> | null>(null);
const sections = computed<HrSection[]>(() => [
  {
    title: '职位信息',
    fields: [
      { key: 'demandId', label: '关联需求', type: 'select', required: true, options: demandOptions.value },
      { key: 'title', label: '职位名称', type: 'text', required: true },
      { key: 'jd', label: '岗位职责（JD）', type: 'textarea', required: true },
      { key: 'requirements', label: '任职要求', type: 'textarea', required: true },
      // R49（transfer.vue 先例）：无 SALARY_VIEW 时薪资字段整体隐藏，编辑弹窗不见明文；
      // 保存侧 resolveSalary 保留真源原值，隐藏不影响既有薪资。
      ...(canSalary.value
        ? [
            { key: 'salaryMin', label: '薪资下限', type: 'number' as const, required: true },
            { key: 'salaryMax', label: '薪资上限', type: 'number' as const, required: true }
          ]
        : []),
      { key: 'location', label: '工作地点', type: 'text', required: true },
      { key: 'channel', label: '发布渠道', type: 'select', required: true, options: CHANNEL_OPTIONS }
    ]
  }
]);

// R29：编辑权收回即关闭残留编辑弹窗（列表查看属 REC_VIEW，不收）。
watch(canEdit, v => {
  if (!v) editing.value = null;
});
// R49：弹窗存续期 SALARY_VIEW 收回即清模型明文（字段随 sections 隐藏），防残留明文经
// HrForm 全量 emit 回流；重新授权按 id 从真源补回（新建草稿无真源保持 null）。
watch(canSalary, v => {
  if (!editing.value) return;
  const src = editingId.value ? hdb.jobPostings.find(p => p.id === editingId.value) : undefined;
  editing.value.salaryMin = v ? (src?.salaryMin ?? null) : null;
  editing.value.salaryMax = v ? (src?.salaryMax ?? null) : null;
});
function openCreate() {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  editingId.value = null;
  // 草稿 id 打开弹窗时一次生成挂模型，失败重试复用防重复落库。
  editing.value = {
    id: nextId('JP'),
    demandId: null,
    title: '',
    jd: '',
    requirements: '',
    salaryMin: null,
    salaryMax: null,
    location: '',
    channel: null
  };
}
function openEdit(row: { id: string }) {
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源再取工作副本（R39 同口径）；已关闭职位不可编辑。
  const src = hdb.jobPostings.find(p => p.id === row.id);
  if (!src) return;
  if (src.status === 'closed') {
    pushToast('error', '已关闭职位不可编辑');
    return;
  }
  editingId.value = src.id;
  editing.value = {
    demandId: src.demandId,
    title: src.title,
    jd: src.jd,
    requirements: src.requirements,
    // R49：无 SALARY_VIEW 不拷明文入模型（字段已隐藏），null 占位；保存保留真源原值。
    salaryMin: canSalary.value ? src.salaryMin : null,
    salaryMax: canSalary.value ? src.salaryMax : null,
    location: src.location,
    channel: src.channel
  };
}
// 写入逐笔成功判定（leave-balance 先例）：以回填数组身份判定，未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 留痕快照薪资一律 maskSalary（R49 写入侧）：台账对 deptManager 可见，明文不得入留痕。
function postingSnapshot(p: Pick<HrJobPosting, 'title' | 'location' | 'channel' | 'salaryMin' | 'salaryMax'>): string {
  return `${p.title}/${p.location}/${p.channel}/薪资${maskSalary(p.salaryMin)}~${maskSalary(p.salaryMax)}`;
}
// 薪资门独立成函数（complexity≤20）：NaN/null 先拦（Number(null)=0 会伪装成合法下限），
// 非负有效数字+下限≤上限。空串=通过。
function salaryError(model: Record<string, any>): string {
  const min = model.salaryMin === null || model.salaryMin === undefined ? Number.NaN : Number(model.salaryMin);
  const max = model.salaryMax === null || model.salaryMax === undefined ? Number.NaN : Number(model.salaryMax);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < 0) return '薪资须为非负有效数字';
  if (min > max) return '薪资下限不得高于上限';
  return '';
}
// R49 编辑态闭合（审查 C1）：无 SALARY_VIEW 时薪资字段隐藏、模型仅 null 占位——编辑保留
// 真源原值（防 HrForm 全量 emit 浅合并把占位 null 回流覆盖明文）；新建无真源可保值且薪资
// 范围必填，明确拒绝。有授权走薪资门。独立成函数守 complexity≤20。
function resolveSalary(model: Record<string, any>, src?: HrJobPosting): { min: number; max: number } | string {
  if (!canSalary.value) {
    if (!src) return '无薪资查看权限，不能新建职位（薪资范围必填）';
    return { min: src.salaryMin, max: src.salaryMax };
  }
  const err = salaryError(model);
  if (err) return err;
  return { min: Number(model.salaryMin), max: Number(model.salaryMax) };
}
// 写前数据门：关联需求存在+薪资门。通过返回 payload，拒绝返回提示文案（调用方弹错中止）；
// 编辑按 id 重解析真源并复核关闭状态门。
function resolvePosting(model: Record<string, any>): HrJobPosting | string {
  const demand = demandMap.value.get(model.demandId);
  if (!demand) return '关联需求不存在';
  const src = editingId.value ? hdb.jobPostings.find(p => p.id === editingId.value) : undefined;
  if (editingId.value && !src) return '职位不存在或已被删除';
  if (src && src.status === 'closed') return '已关闭职位不可编辑';
  const salary = resolveSalary(model, src);
  if (typeof salary === 'string') return salary;
  return {
    id: editingId.value ?? model.id,
    demandId: demand.id,
    title: String(model.title ?? '').trim(),
    jd: String(model.jd ?? '').trim(),
    requirements: String(model.requirements ?? '').trim(),
    salaryMin: salary.min,
    salaryMax: salary.max,
    location: String(model.location ?? '').trim(),
    channel: String(model.channel ?? ''),
    status: src?.status ?? 'open'
  };
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function savePosting() {
  if (writing) {
    pushToast('error', '职位写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const model = editing.value;
  if (!model || !formRef.value?.validate()) return;
  // 残留无 id 模型在此补一次（草稿 id 一次生成口径）。
  if (!editingId.value && !model.id) model.id = nextId('JP');
  const draft = resolvePosting(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const isEdit = editingId.value !== null;
  const src = isEdit ? hdb.jobPostings.find(p => p.id === draft.id) : undefined;
  const before = src ? postingSnapshot(src) : '';
  writing = true;
  try {
    const beforePostings = hdb.jobPostings;
    const handled = await backendWrite(hdb.jobPostings, isEdit ? 'update' : 'create', draft);
    if (syncFailed(handled, beforePostings, hdb.jobPostings)) return;
    if (!handled) {
      if (src) Object.assign(src, draft);
      else hdb.jobPostings.push(draft);
      logChange({
        entity: 'jobPosting',
        entityId: draft.id,
        entityName: draft.title,
        field: isEdit ? '编辑' : '新增',
        before,
        after: postingSnapshot(draft)
      });
      pushToast('success', isEdit ? '职位已更新' : '职位已发布');
    }
    editing.value = null;
    editingId.value = null;
  } finally {
    writing = false;
  }
}
async function removePosting(row: { id: string }) {
  if (writing) {
    pushToast('error', '职位写入进行中');
    return;
  }
  // R31：删除也是写入口，独立复核；确认层由 NPopconfirm 承担，此处只管权限与数据。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  const src = hdb.jobPostings.find(p => p.id === row.id);
  if (!src) return;
  // 引用禁删先于 backendWrite：被面试或 Offer 引用的职位删掉会让下游记录失去职位依据。
  const referenced = hdb.interviews.some(iv => iv.postingId === src.id) || hdb.offers.some(o => o.postingId === src.id);
  if (referenced) {
    pushToast('error', `职位「${src.title}」被面试或 Offer 引用，禁止删除`);
    return;
  }
  writing = true;
  try {
    const beforePostings = hdb.jobPostings;
    const handled = await backendWrite(hdb.jobPostings, 'remove', { ids: [src.id] });
    if (syncFailed(handled, beforePostings, hdb.jobPostings)) return;
    if (handled) return;
    const idx = hdb.jobPostings.findIndex(p => p.id === src.id);
    if (idx < 0) return;
    const [removed] = hdb.jobPostings.splice(idx, 1);
    const snapshot = postingSnapshot(removed);
    logChange({
      entity: 'jobPosting',
      entityId: removed.id,
      entityName: removed.title,
      field: '删除',
      before: snapshot,
      after: ''
    });
    pushToast('success', `已删除职位 ${removed.title}`, () => {
      // R42：撤销也是写入口——toast 存续期角色切换后点击须复核编辑权；插入点按当前列表状态定位。
      if (!hrCan(HR_PERMS.REC_EDIT)) return;
      hdb.jobPostings.splice(Math.min(idx, hdb.jobPostings.length), 0, removed);
      logChange({
        entity: 'jobPosting',
        entityId: removed.id,
        entityName: removed.title,
        field: '撤销删除',
        before: '',
        after: snapshot
      });
    });
  } finally {
    writing = false;
  }
}
// 状态流转统一入口：状态门先于 backendWrite（R32），非法迁移不改任何状态。
async function postingAction(row: { id: string }, action: 'pause' | 'resume' | 'close') {
  if (writing) {
    pushToast('error', '职位写入进行中');
    return;
  }
  // R31：状态流转也是写入口，独立复核。
  if (!canEdit.value) {
    pushToast('error', '无招聘编辑权限');
    return;
  }
  // 列表行是派生副本，按 id 重解析真源（R39 同口径）。
  const src = hdb.jobPostings.find(p => p.id === row.id);
  if (!src) return;
  const next = POSTING_TRANSITIONS[src.status]?.[action];
  if (!next) {
    pushToast('error', `职位状态「${STATUS_TEXT[src.status]}」不允许该操作`);
    return;
  }
  writing = true;
  try {
    const beforePostings = hdb.jobPostings;
    const handled = await backendWrite(hdb.jobPostings, 'update', { ...src, status: next });
    if (syncFailed(handled, beforePostings, hdb.jobPostings)) return;
    if (!handled) {
      const before = src.status;
      src.status = next;
      logChange({
        entity: 'jobPosting',
        entityId: src.id,
        entityName: src.title,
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

defineExpose({
  postingRows,
  canSalary,
  editing,
  editingId,
  openCreate,
  openEdit,
  savePosting,
  removePosting,
  postingAction
});
</script>

<template>
  <HrPage title="职位发布">
    <template v-if="canView">
      <HrCrudTable :rows="postingRows" :columns="columns" :search-keys="['title', 'demandText', 'location', 'channel']">
        <template #toolbar>
          <NButton v-if="canEdit" size="small" type="primary" @click="openCreate">新建职位</NButton>
        </template>
        <template v-if="canEdit" #actions="{ row }">
          <NButton v-if="row.status !== 'closed'" text size="small" type="primary" @click="openEdit(row)">编辑</NButton>
          <NButton v-if="row.status === 'open'" text size="small" @click="postingAction(row, 'pause')">暂停</NButton>
          <NButton v-if="row.status === 'paused'" text size="small" @click="postingAction(row, 'resume')">恢复</NButton>
          <NButton v-if="row.status !== 'closed'" text size="small" type="warning" @click="postingAction(row, 'close')">
            关闭
          </NButton>
          <NPopconfirm positive-text="删除" @positive-click="() => removePosting(row)">
            <template #trigger>
              <NButton text size="small" type="error">删除</NButton>
            </template>
            删除职位「{{ row.title }}」？删除后可在提示内撤销。
          </NPopconfirm>
        </template>
      </HrCrudTable>
      <NModal
        :show="!!editing"
        preset="card"
        :title="editingId ? '编辑职位' : '新建职位'"
        class="hr-posting__modal"
        @update:show="
          (v: boolean) => {
            if (!v) editing = null;
          }
        "
      >
        <template v-if="editing">
          <HrForm ref="formRef" v-model="editing" :sections="sections" />
          <NButton type="primary" block class="hr-posting__save" @click="savePosting">保存</NButton>
        </template>
      </NModal>
    </template>
    <div v-else class="hr-posting__denied">
      <NEmpty description="无招聘查看权限（hr:rec:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-posting__modal) {
  width: 680px;
}
.hr-posting__save {
  margin-top: 12px;
}
.hr-posting__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>

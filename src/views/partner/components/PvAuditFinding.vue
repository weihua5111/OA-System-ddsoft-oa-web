<script setup lang="ts">
// 20261115-chenweihua：发现项整改闭环面板（open→rectifying→verified→closed，验证人≠责任人，逾期留痕）。
// 依赖：demo/audit（整改时限与闭环动作）。被依赖：audit.vue。
import { type ComponentPublicInstance, type Ref, computed, h, inject, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type Finding,
  type FindingCategory,
  type FindingSeverity,
  RECTIFY_DAYS,
  adb,
  auditNoOf,
  closeFinding,
  createFinding,
  findingCategoryLabel,
  findingOverdueDays,
  findingStatusLabel,
  findingStatusTagType,
  isFindingOverdue,
  partnerName,
  severityLabel,
  severityTagType,
  submitRectify,
  verifyFinding
} from '../demo/audit';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import PvSearchBar from './PvSearchBar.vue';
import { useFitPageSize } from './useFitPageSize';

/*
  20261226-chenweihua：本面板在「发现项整改」页签内（show:lazy 常驻），检索条通过 Teleport 挂到 PvPage 页头行；
  active=false（切到其他页签）时 disabled 生效，检索条回到隐藏的面板里，不会在页头残留。
*/
withDefaults(defineProps<{ active?: boolean }>(), { active: true });
const navEl = inject<Ref<HTMLElement | null> | null>('pvNavEl', null);

const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const severityFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ partner: null, severity: null, status: null, special: null });
const partnerOptions = computed(() => {
  const ids = new Set(adb.findings.map(f => f.partnerId));
  return [...ids].map(id => ({ label: partnerName(id), value: id }));
});
const severityOptions = Object.entries(severityLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(findingStatusLabel).map(([value, label]) => ({ label, value }));
const specialOptions = [{ label: '已逾期', value: 'overdue' }];
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'severity', label: '严重度', options: severityOptions },
  { key: 'status', label: '状态', options: statusOptions },
  { key: 'special', label: '专项', options: specialOptions }
];
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'severity') severityFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'special') specialFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  severityFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = null;
  searchValues.value = { partner: null, severity: null, status: null, special: null };
}

const statusOrder: Record<Finding['status'], number> = { open: 0, rectifying: 1, verified: 2, closed: 3 };
function compareFindings(a: Finding, b: Finding): number {
  const ao = isFindingOverdue(a) ? 0 : 1;
  const bo = isFindingOverdue(b) ? 0 : 1;
  if (ao !== bo) return ao - bo;
  const so = statusOrder[a.status] - statusOrder[b.status];
  if (so !== 0) return so;
  return a.dueDate.localeCompare(b.dueDate);
}
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return adb.findings
    .filter(f => {
      if (partnerFilter.value && f.partnerId !== partnerFilter.value) return false;
      if (severityFilter.value && f.severity !== severityFilter.value) return false;
      if (statusFilter.value && f.status !== statusFilter.value) return false;
      if (specialFilter.value === 'overdue' && !isFindingOverdue(f)) return false;
      if (!k) return true;
      return (
        f.findingNo.toLowerCase().includes(k) ||
        f.description.toLowerCase().includes(k) ||
        partnerName(f.partnerId).toLowerCase().includes(k) ||
        f.owner.toLowerCase().includes(k)
      );
    })
    .sort(compareFindings);
});

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 表格
const rectifyTarget = ref<Finding | null>(null);
const verifyTarget = ref<Finding | null>(null);
function renderDue(f: Finding) {
  const days = findingOverdueDays(f);
  return h('div', [
    h('span', { class: 'num' }, f.dueDate),
    days > 0 ? h('div', { class: 'overdue-mark' }, `逾期 ${days} 天`) : null
  ]);
}
function renderActions(f: Finding) {
  if (f.status === 'closed') return h('span', { class: 'muted' }, '—');
  const btns = [];
  if (f.status === 'open') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openRectify(f) },
        { default: () => '整改' }
      )
    );
  }
  if (f.status === 'rectifying') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'info', onClick: () => openVerify(f) },
        { default: () => '验证' }
      )
    );
  }
  if (f.status === 'verified') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'success', onClick: () => closeFinding(f.id) },
        { default: () => '关闭' }
      )
    );
  }
  return h('div', { class: 'row-actions' }, btns);
}
const columns: DataTableColumns<Finding> = [
  {
    title: '发现项',
    key: 'findingNo',
    minWidth: 220,
    render: f =>
      h('div', [
        h('div', { class: 't-no' }, f.findingNo),
        h('div', f.description),
        h('div', { class: 't-sub' }, partnerName(f.partnerId))
      ])
  },
  { title: '所属审核', key: 'audit', width: 130, render: f => h('span', { class: 't-sub' }, auditNoOf(f.auditId)) },
  {
    title: '严重度',
    key: 'severity',
    width: 80,
    render: f =>
      h(NTag, { size: 'small', type: severityTagType[f.severity], bordered: false }, () => severityLabel[f.severity])
  },
  { title: '分类', key: 'category', width: 70, render: f => findingCategoryLabel[f.category] },
  { title: '责任人', key: 'owner', width: 110 },
  { title: '整改期限', key: 'due', width: 110, render: renderDue },
  {
    title: '状态',
    key: 'status',
    width: 85,
    render: f =>
      h(
        NTag,
        { size: 'small', type: findingStatusTagType[f.status], bordered: false },
        () => findingStatusLabel[f.status]
      )
  },
  { title: '操作', key: 'actions', width: 90, fixed: 'right', render: renderActions }
];

// 登记发现项
const showCreate = ref(false);
const form = reactive({
  auditId: null as string | null,
  severity: 'minor' as FindingSeverity,
  category: 'quality' as FindingCategory,
  description: '',
  owner: ''
});
const auditOptions = computed(() =>
  adb.audits.map(a => ({ label: `${a.auditNo} · ${partnerName(a.partnerId)}`, value: a.id }))
);
const categoryOptions = Object.entries(findingCategoryLabel).map(([value, label]) => ({ label, value }));
function openCreate(): void {
  form.auditId = null;
  form.severity = 'minor';
  form.category = 'quality';
  form.description = '';
  form.owner = '';
  showCreate.value = true;
}
function doCreate(): void {
  const ok = createFinding({
    auditId: form.auditId ?? '',
    severity: form.severity,
    category: form.category,
    description: form.description,
    owner: form.owner
  });
  if (ok) showCreate.value = false;
}

// 整改 / 验证
const rectifyNote = ref('');
function openRectify(f: Finding): void {
  rectifyTarget.value = f;
  rectifyNote.value = '';
}
function doRectify(): void {
  if (!rectifyTarget.value) return;
  if (submitRectify(rectifyTarget.value.id, rectifyNote.value)) rectifyTarget.value = null;
}
const verify = reactive({ verifier: '', pass: 'pass' });
const passOptions = [
  { label: '验证通过', value: 'pass' },
  { label: '验证未通过（退回整改）', value: 'fail' }
];
function openVerify(f: Finding): void {
  verifyTarget.value = f;
  verify.verifier = '';
  verify.pass = 'pass';
}
function doVerify(): void {
  if (!verifyTarget.value) return;
  const ok = verifyFinding({ id: verifyTarget.value.id, verifier: verify.verifier, pass: verify.pass === 'pass' });
  if (ok) verifyTarget.value = null;
}
const createModalStyle = { width: '560px' };
const rectifyModalStyle = { width: '480px' };
const verifyModalStyle = { width: '480px' };
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：整改口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">发现项与整改闭环</h3>
      <PvHelpTip>
        整改时限按严重度分级：重大 {{ RECTIFY_DAYS.major }} 天 / 一般 {{ RECTIFY_DAYS.minor }} 天 / 观察
        {{ RECTIFY_DAYS.observation }} 天。闭环路径：待整改 → 整改中 → 已验证 → 已关闭，验证人不得与责任人相同。
      </PvHelpTip>
    </div>
    <Teleport :to="navEl || 'body'" :disabled="!active || !navEl">
      <PvSearchBar
        placeholder="搜索发现项号 / 描述 / 伙伴 / 责任人"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      >
        <template #actions>
          <NButton type="primary" size="small" @click="openCreate">＋ 登记发现项</NButton>
        </template>
      </PvSearchBar>
    </Teleport>
    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(r: Finding) => r.id"
      :pagination="pagination"
      :scroll-x="980"
      size="small"
    />

    <NModal
      :show="showCreate"
      preset="card"
      title="登记发现项"
      :style="createModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (showCreate = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="所属审核">
          <NSelect
            :value="form.auditId"
            :options="auditOptions"
            placeholder="选择审核计划"
            filterable
            @update:value="(v: string | null) => (form.auditId = v)"
          />
        </NFormItem>
        <NFormItem label="严重度">
          <NSelect
            :value="form.severity"
            :options="severityOptions"
            @update:value="(v: FindingSeverity) => (form.severity = v)"
          />
        </NFormItem>
        <NFormItem label="分类">
          <NSelect
            :value="form.category"
            :options="categoryOptions"
            @update:value="(v: FindingCategory) => (form.category = v)"
          />
        </NFormItem>
        <NFormItem label="描述">
          <NInput
            :value="form.description"
            type="textarea"
            :rows="3"
            placeholder="必填，发现项事实与风险"
            @update:value="(v: string) => (form.description = v)"
          />
        </NFormItem>
        <NFormItem label="整改责任人">
          <NInput :value="form.owner" placeholder="如：采购部·周敏" @update:value="(v: string) => (form.owner = v)" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showCreate = false">取消</NButton>
          <NButton type="primary" @click="doCreate">登记</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(rectifyTarget)"
      preset="card"
      title="提交整改"
      :style="rectifyModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (rectifyTarget = null)"
    >
      <p class="hint">{{ rectifyTarget?.findingNo }} · {{ rectifyTarget?.description }}</p>
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="整改措施">
          <NInput
            :value="rectifyNote"
            type="textarea"
            :rows="3"
            placeholder="必填，整改措施与进展"
            @update:value="(v: string) => (rectifyNote = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="rectifyTarget = null">返回</NButton>
          <NButton type="primary" @click="doRectify">提交整改</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(verifyTarget)"
      preset="card"
      title="验证整改"
      :style="verifyModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (verifyTarget = null)"
    >
      <p class="hint">{{ verifyTarget?.findingNo }} · 责任人 {{ verifyTarget?.owner }}（验证人不得相同）</p>
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="验证结论">
          <NSelect :value="verify.pass" :options="passOptions" @update:value="(v: string) => (verify.pass = v)" />
        </NFormItem>
        <NFormItem label="验证人">
          <NInput
            :value="verify.verifier"
            placeholder="如：质量部·何琳"
            @update:value="(v: string) => (verify.verifier = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="verifyTarget = null">返回</NButton>
          <NButton type="primary" @click="doVerify">提交验证</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块说明文字 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.t-no {
  font-weight: 600;
  font-size: 12px;
  color: var(--pv-muted);
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.overdue-mark {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-error);
}
.row-actions {
  display: flex;
  gap: 2px;
}
.num {
  font-variant-numeric: tabular-nums;
}
.muted {
  color: var(--pv-faint);
}
.hint {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--pv-text-2);
}
</style>

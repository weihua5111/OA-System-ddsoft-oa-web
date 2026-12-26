<script setup lang="ts">
// 20261114-chenweihua：敏感信息变更管控面板（银行账号 / 税号 / 收款主体）。
// 依赖：demo/governance（gdb.sensitive / addSensitive / approveSensitive / rejectSensitive / maskSensitiveValue / sensitiveStatusLabel）、demo/store。
// 被依赖：compliance.vue。约束：敏感字段不可直接编辑，只能走变更申请——没有申请入口，双人复核与冷静期就是空规则。
//       敏感值默认脱敏，明文查看需二次确认且只在组件内生效、不落库；审批须双人复核（提交人 ≠ 审批人）与冷静期，驳回必须写明理由。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton } from 'naive-ui';
import type { SensitiveChange, SensitiveChangeStatus } from '../demo/governance';
import {
  approveSensitive,
  gdb,
  maskSensitiveValue,
  rejectSensitive,
  sensitiveFieldLabel,
  sensitiveStatusLabel
} from '../demo/governance';
import { db, pushToast } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import PvSensitiveApplyModal from './PvSensitiveApplyModal.vue';
import { useFitPageSize } from './useFitPageSize';

/** 弹窗宽度写在脚本里，模板不写内联样式（vue/no-static-inline-styles） */
const MODAL_STYLE = { width: '520px' };

const keyword = ref('');
const statusFilter = ref<string | null>(null);
/** 明文查看开关：仅组件内状态，不落库；开启需二次确认 */
const plaintext = ref(false);
const plaintextConfirm = ref(false);

function setKeyword(v: string | number | null): void {
  keyword.value = v === null ? '' : String(v);
}

function setStatusFilter(v: string | number | null): void {
  statusFilter.value = v === null ? null : String(v);
}

function pName(id: string): string {
  return db.partners.find(p => p.id === id)?.shortName ?? '—';
}

/** 状态文案统一取数据层字典，页面不自造 */
const statusOptions = (Object.keys(sensitiveStatusLabel) as SensitiveChangeStatus[]).map(k => ({
  label: sensitiveStatusLabel[k],
  value: k
}));

/** 敏感值展示：默认脱敏，只有明文开关打开时才显示原文 */
function shown(value: string): string {
  return plaintext.value ? value : maskSensitiveValue(value);
}

/** 排序权重：待复核置顶，冷静期次之，其余按提交时间倒序 */
function statusWeight(s: SensitiveChange): number {
  if (s.status === 'pending') return 0;
  if (s.status === 'cooling') return 1;
  return 2;
}

const rows = computed(() =>
  gdb.sensitive
    .filter(
      s =>
        (!statusFilter.value || s.status === statusFilter.value) &&
        (!keyword.value || `${pName(s.partnerId)}${s.reason}${s.submitter}`.includes(keyword.value))
    )
    .slice()
    .sort((a, b) => statusWeight(a) - statusWeight(b) || b.submitTime.localeCompare(a.submitTime))
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 变更申请入口（规则的上游：没有申请单，审批与冷静期无从触发）

const applyVisible = ref(false);

// 明文查看（二次确认）

function onPlaintextToggle(v: boolean): void {
  if (!v) {
    plaintext.value = false;
    return;
  }
  // 二次确认：明文暴露需显式授权，避免误触或借他人屏幕窥看
  plaintextConfirm.value = true;
}

function confirmPlaintext(): void {
  plaintext.value = true;
  plaintextConfirm.value = false;
}

// 审批 / 驳回

const target = ref<SensitiveChange | null>(null);
const mode = ref<'approve' | 'reject'>('approve');
const form = reactive({ approver: '', reason: '' });

function openApprove(s: SensitiveChange): void {
  mode.value = 'approve';
  Object.assign(form, { approver: '', reason: '' });
  target.value = s;
}

function openReject(s: SensitiveChange): void {
  mode.value = 'reject';
  Object.assign(form, { approver: '', reason: '' });
  target.value = s;
}

async function submit(): Promise<void> {
  const s = target.value;
  if (!s) return;
  if (!form.approver.trim()) {
    pushToast('warning', '请填写审批人，双人复核要求审批人 ≠ 提交人');
    return;
  }
  if (form.approver.trim() === s.submitter) {
    pushToast('error', '提交人与审批人不能是同一人，双人复核不成立');
    return;
  }
  if (mode.value === 'reject') {
    if (!form.reason.trim()) {
      pushToast('warning', '驳回必须写明理由，变更申请需重新提交');
      return;
    }
    await rejectSensitive(s.id, form.approver.trim(), form.reason.trim());
  } else {
    await approveSensitive(s.id, form.approver.trim());
  }
  target.value = null;
}

/** 冷静期未满的记录不得显示为「已生效」：冷静期满也只标为待后台置生效 */
function coolingLeft(s: SensitiveChange): string {
  if (!s.effectAt) return '—';
  const diff = new Date(s.effectAt.replace(' ', 'T')).getTime() - Date.now();
  if (diff <= 0) return s.status === 'effective' ? '已生效' : '冷静期已满，等待后台置为生效';
  return `冷静期中（剩余 ${Math.ceil(diff / 3600000)} 小时）`;
}

const columns: DataTableColumns<SensitiveChange> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 120,
    render: s => h('span', { class: 'sc-partner' }, pName(s.partnerId))
  },
  {
    title: '字段类型',
    key: 'fieldType',
    width: 120,
    render: s => h('span', { class: 'sc-field' }, sensitiveFieldLabel[s.fieldType])
  },
  {
    title: '原值 → 新值',
    key: 'value',
    minWidth: 240,
    render: s => h('span', { class: 'sc-value' }, [h('em', shown(s.oldValue)), ' → ', h('strong', shown(s.newValue))])
  },
  { title: '变更原因', key: 'reason', minWidth: 240 },
  { title: '提交人', key: 'submitter', width: 120 },
  { title: '提交时间', key: 'submitTime', width: 110 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: s => h('span', { class: ['sc-status', `st-${s.status}`] }, sensitiveStatusLabel[s.status])
  },
  {
    title: '双人复核',
    key: 'dualConfirmed',
    width: 140,
    render: s =>
      h(
        'span',
        { class: s.dualConfirmed ? 'sc-dual-ok' : 'sc-dual-wait' },
        s.dualConfirmed ? `已复核（${s.approver}）` : '待指派 · 须 ≠ 提交人'
      )
  },
  { title: '冷静期', key: 'coolingHours', width: 100, render: s => `${s.coolingHours} 小时` },
  {
    title: '生效时间',
    key: 'effectAt',
    width: 170,
    render: s =>
      h(
        'span',
        {
          class: s.effectAt && new Date(s.effectAt.replace(' ', 'T')).getTime() > Date.now() ? 'sc-cooling' : 'sc-date'
        },
        s.effectAt ? coolingLeft(s) : '—'
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 130,
    fixed: 'right',
    render: s =>
      s.status === 'pending'
        ? h('div', { class: 'sc-actions' }, [
            h(NButton, { size: 'tiny', type: 'primary', onClick: () => openApprove(s) }, () => '批准'),
            h(NButton, { size: 'tiny', type: 'error', quaternary: true, onClick: () => openReject(s) }, () => '驳回')
          ])
        : h('span', { class: 'sc-date' }, s.approver ? `审批：${s.approver}` : '—')
  }
];
</script>

<template>
  <div class="sc-panel">
    <!-- 20261226-chenweihua：为什么不能直接编辑的口径由整块 NAlert 收成检索条末尾的问号悬停提示，不再占版面 -->
    <div class="sc-bar">
      <NInput
        :value="keyword"
        size="small"
        placeholder="搜索伙伴 / 原因 / 提交人"
        clearable
        class="sc-input"
        @update:value="setKeyword"
      />
      <NSelect
        :value="statusFilter"
        size="small"
        placeholder="状态"
        clearable
        class="sc-select"
        :options="statusOptions"
        @update:value="setStatusFilter"
      />
      <NSwitch :value="plaintext" size="small" @update:value="onPlaintextToggle" />
      <span class="sc-tip">{{ plaintext ? '已显示明文（仅本次会话）' : '敏感值默认脱敏' }}</span>
      <NButton size="small" type="primary" @click="applyVisible = true">提交变更申请</NButton>
      <!-- 20261226-chenweihua：检索条末尾静态说明并入问号悬停提示，不再占版面 -->
      <PvHelpTip>
        敏感字段为什么不能直接编辑：银行账号、税号与收款主体名称是资金电汇的落点，直接编辑会让
        BEC（商业邮件诈骗）伪造的变更函与内部串改无从追溯。 因此这些字段只能提交变更申请，由审批人双人复核（提交人 ≠
        审批人）并经过冷静期后才生效，期间旧联系人会被通知核对，避免「改完即打款」。待复核项置顶；批准后进入冷静期，期满自动生效。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="rows"
      :row-key="(s: SensitiveChange) => s.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1700"
    />

    <NModal
      :show="!!target"
      preset="card"
      :title="mode === 'approve' ? '批准敏感信息变更' : '驳回敏感信息变更'"
      :style="MODAL_STYLE"
      @update:show="
        (v: boolean) => {
          if (!v) target = null;
        }
      "
    >
      <p class="sc-modal-sub">
        伙伴：
        <strong>{{ target ? pName(target.partnerId) : '' }}</strong>
        ｜提交人：
        <strong>{{ target?.submitter }}</strong>
      </p>
      <p class="sc-modal-sub">
        变更：
        <em>{{ target ? shown(target.oldValue) : '' }}</em>
        →
        <strong>{{ target ? shown(target.newValue) : '' }}</strong>
      </p>
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="审批人">
          <NInput
            :value="form.approver"
            placeholder="须与提交人不同，否则双人复核不成立"
            @update:value="(v: string) => (form.approver = v)"
          />
        </NFormItem>
        <NFormItem v-if="mode === 'reject'" label="驳回理由">
          <NInput
            :value="form.reason"
            type="textarea"
            :rows="3"
            placeholder="必填：说明驳回原因，申请人据此重新提交"
            @update:value="(v: string) => (form.reason = v)"
          />
        </NFormItem>
        <!-- 20261226-chenweihua：冷静期口径收进标签旁问号，只保留时长数值 -->
        <NFormItem v-else>
          <template #label>
            <span class="sc-label-help">
              冷静期
              <PvHelpTip>批准后进入冷静期，期满自动生效并通知旧联系人</PvHelpTip>
            </span>
          </template>
          <span class="sc-cooling-tip">{{ target?.coolingHours }} 小时</span>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="target = null">取消</NButton>
          <NButton :type="mode === 'approve' ? 'primary' : 'error'" @click="submit">
            {{ mode === 'approve' ? '确认批准' : '确认驳回' }}
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <PvSensitiveApplyModal
      :show="applyVisible"
      @update:show="
        (v: boolean) => {
          applyVisible = v;
        }
      "
    />

    <NModal
      :show="plaintextConfirm"
      preset="card"
      title="确认查看明文"
      :style="MODAL_STYLE"
      @update:show="
        (v: boolean) => {
          if (!v) plaintextConfirm = false;
        }
      "
    >
      <p class="sc-modal-sub">
        明文包含完整银行账号 / 税号，请确认当前屏幕可被他人查看，避免敏感信息外泄。开关仅在本次会话内有效，不会被记录。
      </p>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="plaintextConfirm = false">取消</NButton>
          <NButton type="warning" @click="confirmPlaintext">确认查看明文</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.sc-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sc-bar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.sc-input {
  width: 220px;
}
.sc-select {
  width: 130px;
}
.sc-tip {
  font-size: 12px;
  color: var(--pv-faint);
}
:deep(.sc-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.sc-field),
:deep(.sc-value) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.sc-value em) {
  color: var(--pv-faint);
  font-style: normal;
  text-decoration: line-through;
}
:deep(.sc-value strong) {
  color: var(--pv-text);
}
:deep(.sc-status) {
  display: inline-flex;
  padding: 1px 7px;
  font-size: 12px;
  border: 1px solid var(--pv-border);
  border-radius: 4px;
  color: var(--pv-text-2);
}
:deep(.st-pending),
:deep(.st-cooling) {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 45%, transparent);
}
:deep(.st-rejected) {
  color: var(--pv-error);
  border-color: color-mix(in srgb, var(--pv-error) 45%, transparent);
}
:deep(.st-effective) {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 45%, transparent);
}
:deep(.sc-dual-ok) {
  font-size: 12px;
  color: var(--pv-success);
}
:deep(.sc-dual-wait) {
  font-size: 12px;
  color: var(--pv-warning);
}
:deep(.sc-cooling) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-warning);
}
:deep(.sc-date) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.sc-actions) {
  display: flex;
  gap: 6px;
  align-items: center;
}
.sc-modal-sub {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--pv-text-2);
}
.sc-modal-sub em {
  color: var(--pv-faint);
  font-style: normal;
  text-decoration: line-through;
}
.sc-cooling-tip {
  font-size: 12px;
  color: var(--pv-muted);
}
/* 20261226-chenweihua：表单标签与问号同行 */
.sc-label-help {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>

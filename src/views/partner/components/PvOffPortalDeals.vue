<script setup lang="ts">
// 20261114-chenweihua：免登录报备区（伙伴不登录也能提交）+ 归因口径（sourced/influenced + 归因比例）。
// 依赖：demo/incentive(idb.deals、acceptDeal、updateDeal、dealAttributionTotal、attributionLabel)、demo/store(pushToast)。被依赖：marketing.vue。
// 约束：同一报备机会的归因比例合计不得超过 100%，超限必须拦截；
//       归因额度按不可变机会号分桶（客户名仅展示，改名不能重置额度）；
//       免登录 token 属入口凭据，默认掩码展示，明文只能经二次确认后复制；
//       归因写入统一走数据层动作（updateDeal），页面不直改 idb 状态。
import { computed, h, reactive, ref } from 'vue';
import type { VNode } from 'vue';
import { type DataTableColumns, NButton, NPopconfirm, NTag } from 'naive-ui';
import type { OffPortalDeal } from '../demo/incentive';
import { acceptDeal, attributionLabel, dealAttributionTotal, idb, updateDeal } from '../demo/incentive';
import { pushToast } from '../demo/store';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const props = withDefaults(defineProps<{ onlySubmitted?: boolean }>(), { onlySubmitted: false });
const emit = defineEmits<{ (e: 'clearFilter'): void }>();

const sourceLabel: Record<OffPortalDeal['source'], string> = {
  email: '邮件',
  link: '链接',
  im: 'IM'
};
const statusLabel: Record<OffPortalDeal['status'], string> = {
  submitted: '待受理',
  accepted: '已受理',
  rejected: '已驳回'
};
const statusTagType: Record<OffPortalDeal['status'], 'success' | 'error' | 'warning'> = {
  submitted: 'warning',
  accepted: 'success',
  rejected: 'error'
};

const statusFilter = ref<string | null>(null);
const attributionFilter = ref<string | null>(null);

const rows = computed(() =>
  idb.deals.filter(
    d =>
      (!props.onlySubmitted || d.status === 'submitted') &&
      (!statusFilter.value || d.status === statusFilter.value) &&
      (!attributionFilter.value || d.attributionType === attributionFilter.value)
  )
);

/** 本行之外、同一机会号已占用的归因合计（口径与数据层一致，页面不另立口径） */
function othersTotal(d: OffPortalDeal): number {
  return dealAttributionTotal(d.opportunityId, d.id);
}
/** 含本行的机会归因合计 */
function opportunityTotal(d: OffPortalDeal): number {
  return othersTotal(d) + d.attributionPercent;
}
/** 该机会剩余可分配额度 */
function remaining(d: OffPortalDeal): number {
  return Math.max(0, 100 - othersTotal(d));
}

/** token 是免登录报备入口凭据，默认只展示掩码，明文一律经二次确认后复制 */
function maskToken(token: string): string {
  const idx = token.lastIndexOf('_');
  return idx > 0 ? `${token.slice(0, idx + 1)}****` : '****';
}
function entryUrl(token: string): string {
  return `${window.location.origin}/partner/deal-entry?token=${token}`;
}

function statusTag(status: OffPortalDeal['status']) {
  return h(NTag, { size: 'small', type: statusTagType[status], bordered: false }, () => statusLabel[status]);
}

/** sourced 与 influenced 在视觉上必须能一眼分开，否则归因口径失去意义 */
function attributionTag(type: OffPortalDeal['attributionType']) {
  return h(
    NTag,
    { size: 'small', bordered: false, type: type === 'sourced' ? 'primary' : 'info', strong: true },
    () => attributionLabel[type]
  );
}

// 归因调整
const modalShow = ref(false);
const targetId = ref('');
const form = reactive({
  attributionType: 'sourced' as OffPortalDeal['attributionType'],
  attributionPercent: 0
});
const attributionOptions = [
  { label: attributionLabel.sourced, value: 'sourced' },
  { label: attributionLabel.influenced, value: 'influenced' }
];
const adjustTarget = computed(() => idb.deals.find(d => d.id === targetId.value) ?? null);

function openAdjust(d: OffPortalDeal): void {
  targetId.value = d.id;
  Object.assign(form, {
    attributionType: d.attributionType,
    attributionPercent: d.attributionPercent
  });
  modalShow.value = true;
}

function setModalShow(v: boolean): void {
  modalShow.value = v;
}
function setAttributionType(v: unknown): void {
  form.attributionType = String(v) as OffPortalDeal['attributionType'];
}
function setPercent(v: number | null): void {
  form.attributionPercent = v ?? 0;
}
function onStatusFilter(v: unknown): void {
  statusFilter.value = v === null ? null : String(v);
}
function onAttributionFilter(v: unknown): void {
  attributionFilter.value = v === null ? null : String(v);
}

async function saveAttribution(): Promise<void> {
  const deal = adjustTarget.value;
  if (!deal) {
    pushToast('warning', '报备记录不存在或已被移除，请刷新后重试');
    return;
  }
  if (form.attributionPercent <= 0) {
    pushToast('warning', '归因比例必须大于 0');
    return;
  }
  const others = othersTotal(deal);
  if (others + form.attributionPercent > 100) {
    pushToast(
      'error',
      `机会 ${deal.opportunityId} 归因合计将达 ${others + form.attributionPercent}%，超过 100%（剩余可分配 ${100 - others}%）`
    );
    return;
  }
  // 客户名不可改：改名会让归因额度看起来被重置，实际额度已按机会号占用。
  await updateDeal(deal.id, {
    attributionType: form.attributionType,
    attributionPercent: form.attributionPercent
  });
  modalShow.value = false;
}

// 免登录入口链接（token 不明文展示）
const copyShow = ref(false);
const copyTarget = ref<OffPortalDeal | null>(null);
const copyMaskedUrl = computed(() => (copyTarget.value ? entryUrl(maskToken(copyTarget.value.token)) : ''));

function openCopy(d: OffPortalDeal | null): void {
  if (!d) return;
  copyTarget.value = d;
  copyShow.value = true;
}

async function confirmCopy(): Promise<void> {
  const target = copyTarget.value;
  if (!target) return;
  try {
    await navigator.clipboard.writeText(entryUrl(target.token));
    pushToast('success', '入口链接已复制，请记录复制人与时间（该链接可冒用该伙伴的报备入口）');
  } catch {
    pushToast('warning', '复制失败，请检查浏览器剪贴板权限后重试（页面不展示明文 token）');
  }
  copyShow.value = false;
}

/** 演示态的入口样例：取第一条报备，同样只展示掩码 */
const sampleDeal = computed(() => idb.deals[0] ?? null);
const sampleMaskedUrl = computed(() => (sampleDeal.value ? entryUrl(maskToken(sampleDeal.value.token)) : '—'));

const columns: DataTableColumns<OffPortalDeal> = [
  { title: '伙伴', key: 'partnerName', minWidth: 180, render: d => h('span', { class: 'p-name' }, d.partnerName) },
  {
    title: '报备机会（机会号）',
    key: 'opportunityId',
    minWidth: 200,
    render: d =>
      h('div', { class: 'opp-cell' }, [h('strong', d.opportunityId), h('span', { class: 'opp-customer' }, d.customer)])
  },
  { title: '联系人', key: 'contact', width: 130 },
  {
    title: '金额(万)',
    key: 'amount',
    width: 100,
    sorter: (a, b) => a.amount - b.amount,
    render: d => h('span', { class: 'num' }, d.amount.toFixed(1))
  },
  { title: '来源', key: 'source', width: 80, render: d => h('span', { class: 'num' }, sourceLabel[d.source]) },
  { title: '提交时间', key: 'submittedAt', width: 110, render: d => h('span', { class: 'num' }, d.submittedAt) },
  { title: '归因类型', key: 'attributionType', width: 110, render: d => attributionTag(d.attributionType) },
  {
    title: '归因比例',
    key: 'attributionPercent',
    width: 100,
    sorter: (a, b) => a.attributionPercent - b.attributionPercent,
    render: d => h('span', { class: 'num strong' }, `${d.attributionPercent}%`)
  },
  {
    title: '机会归因合计',
    key: 'opportunityTotal',
    width: 170,
    render: d => {
      const total = opportunityTotal(d);
      if (total > 100) {
        return h('div', { class: 'over-cell' }, [
          h('span', { class: 'num is-over' }, `${total}%（超限）`),
          h('em', `机会 ${d.opportunityId} 归因合计超过 100%，受理将被拦截`)
        ]);
      }
      return h('span', { class: 'num' }, `${total}%（剩余 ${remaining(d)}%）`);
    }
  },
  { title: '状态', key: 'status', width: 100, render: d => statusTag(d.status) },
  {
    title: '报备入口',
    key: 'token',
    width: 190,
    render: d =>
      h('div', { class: 'actions' }, [
        h('span', { class: 'token' }, maskToken(d.token)),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openCopy(d) }, () => '复制入口链接')
      ])
  },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: d => {
      const actions: VNode[] = [];
      if (d.status === 'submitted') {
        actions.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => acceptDeal(d.id, true) },
            {
              trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'primary' }, () => '受理'),
              default: () =>
                '受理后该报备进入保护期，期内同客户不得重复报备；机会归因合计超过 100% 时受理会被拒绝并说明原因。'
            }
          ),
          h(
            NPopconfirm,
            { onPositiveClick: () => acceptDeal(d.id, false) },
            {
              trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '驳回'),
              default: () => '确认驳回该报备？驳回后不占用归因额度。'
            }
          )
        );
      }
      actions.push(h(NButton, { size: 'tiny', quaternary: true, onClick: () => openAdjust(d) }, () => '调整归因'));
      return h('div', { class: 'actions' }, actions);
    }
  }
];
</script>

<template>
  <div class="deals">
    <div class="p-head">
      免登录报备（伙伴不登录也能提交）
      <NSpace :size="8">
        <NButton v-if="onlySubmitted" size="tiny" quaternary type="primary" @click="emit('clearFilter')">
          查看全部报备
        </NButton>
        <NSelect
          :value="statusFilter"
          size="small"
          clearable
          :options="[
            { label: '待受理', value: 'submitted' },
            { label: '已受理', value: 'accepted' },
            { label: '已驳回', value: 'rejected' }
          ]"
          placeholder="状态"
          class="filter-status"
          @update:value="onStatusFilter"
        />
        <NSelect
          :value="attributionFilter"
          size="small"
          clearable
          :options="attributionOptions"
          placeholder="归因类型"
          class="filter-attribution"
          @update:value="onAttributionFilter"
        />
      </NSpace>
    </div>
    <p class="rule-note">
      <strong>免登录报备降低伙伴参与摩擦：伙伴不登录也能提交，系统回执并落单。</strong>
      归因口径必须显式：
      <span class="legend-sourced">伙伴带来（sourced）</span>
      与
      <span class="legend-influenced">伙伴协助（influenced）</span>
      分别计量；同一报备机会的归因比例合计不得超过 100%，超限将被拦截。 归因额度按不可变机会号（CRM
      商机号）归集，客户名仅作展示，改名不会重置额度。
    </p>

    <NDataTable
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="rows"
      :row-key="(d: OffPortalDeal) => d.id"
      :pagination="false"
      :max-height="420"
    />

    <NAlert type="info" title="免登录报备入口（演示形态，P3）">
      <div class="lp-body">
        <p>
          伙伴凭专属 token 直接打开报备入口，无需账号登录；token 由后台按伙伴 + 活动签发，页面默认只展示掩码
          <code>{{ sampleMaskedUrl }}</code>
          ，明文需经二次确认后复制（该链接可冒用该伙伴的报备入口）。
        </p>
        <NButton v-if="sampleDeal" size="tiny" quaternary type="primary" @click="openCopy(sampleDeal)">
          复制入口链接
        </NButton>
      </div>
    </NAlert>

    <NModal :show="modalShow" preset="card" title="调整归因口径" @update:show="setModalShow">
      <NAlert type="info" title="归因额度按机会号归集">
        机会号 {{ adjustTarget?.opportunityId ?? '—' }} ｜ 客户名（仅展示）{{ adjustTarget?.customer ?? '—' }} ｜
        当前合计 {{ adjustTarget ? opportunityTotal(adjustTarget) : 0 }}%（含本行
        {{ adjustTarget?.attributionPercent ?? 0 }}%） ｜ 剩余可分配 {{ adjustTarget ? remaining(adjustTarget) : 0 }}%
      </NAlert>
      <NForm label-placement="left" label-width="110" size="small">
        <NFormItem label="归因类型">
          <NSelect :value="form.attributionType" :options="attributionOptions" @update:value="setAttributionType" />
        </NFormItem>
        <NFormItem label="归因比例">
          <NInputNumber
            :value="form.attributionPercent"
            :min="0"
            :max="100"
            :show-button="false"
            class="num-input"
            @update:value="setPercent"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="setModalShow(false)">取消</NButton>
          <NButton type="primary" @click="saveAttribution">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 20261226-chenweihua：凭据风险提示由整块 NAlert 收成弹窗标题旁的问号悬停提示，不再占版面 -->
    <NModal :show="copyShow" preset="card" title="复制免登录报备入口链接" @update:show="(v: boolean) => (copyShow = v)">
      <template #header-extra>
        <PvHelpTip>
          该链接等同于该伙伴的报备入口凭据：持有此链接的人可以免登录冒用该伙伴提交报备，请只发给该伙伴本人，并记录复制人与时间以便追溯。
        </PvHelpTip>
      </template>
      <p class="copy-note">
        入口地址：
        <code>{{ copyMaskedUrl }}</code>
        （确认后复制的是完整链接，页面不会展示明文 token）
      </p>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="copyShow = false">取消</NButton>
          <NButton type="primary" @click="confirmCopy">确认复制</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.deals {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.p-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.filter-status {
  width: 110px;
}
.filter-attribution {
  width: 130px;
}
.num-input {
  width: 160px;
}
.rule-note {
  margin: 0;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
  background: var(--pv-primary-softer);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.rule-note strong {
  color: var(--pv-primary);
}
.legend-sourced {
  font-weight: 600;
  color: var(--pv-primary);
}
.legend-influenced {
  font-weight: 600;
  color: var(--pv-info);
}
:deep(.p-name) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.num) {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.num.strong) {
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.num.is-over) {
  font-weight: 700;
  color: var(--pv-error);
}
:deep(.token) {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--pv-primary);
}
:deep(.opp-cell),
:deep(.over-cell) {
  display: flex;
  flex-direction: column;
}
:deep(.opp-cell strong) {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
:deep(.opp-customer) {
  font-size: 11px;
  color: var(--pv-faint);
}
:deep(.over-cell em) {
  font-size: 11px;
  font-style: normal;
  color: var(--pv-error);
}
:deep(.actions) {
  display: flex;
  gap: 4px;
  align-items: center;
}
.lp-body {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.lp-body p,
.copy-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.copy-note {
  margin-top: 10px;
}
.lp-body code,
.copy-note code {
  padding: 1px 5px;
  font-size: 11px;
  color: var(--pv-primary);
  background: var(--pv-primary-softer);
  border-radius: var(--pv-radius-sm);
}
</style>

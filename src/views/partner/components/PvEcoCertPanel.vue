<script setup lang="ts">
// 20261114-chenweihua：生态认证与权益面板——权益只从 CERT_BENEFITS 取，续期必须晚于原有效期，过期/临期由巡检点名。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NIcon, NTag, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';
import {
  CERT_BENEFITS,
  CERT_EXPIRING_DAYS,
  type CertLevel,
  type EcoCert,
  certLevelLabel,
  certStatusLabel,
  certStatusTagType,
  daysToCertExpiry,
  isCertExpiringSoon,
  odb,
  partnerName,
  renewCert
} from '../demo/opportunity';
import { useFitPageSize } from './useFitPageSize';

const levelTagType: Record<CertLevel, 'default' | 'info' | 'warning' | 'success'> = {
  registered: 'default',
  certified: 'info',
  gold: 'warning',
  strategic: 'success'
};

const benefitRows = (Object.keys(CERT_BENEFITS) as CertLevel[]).map(level => ({ level, ...CERT_BENEFITS[level] }));

const statusFilter = ref<string | null>(null);
const levelFilter = ref<string | null>(null);
const expiringOnly = ref(false);
const statusOptions = Object.entries(certStatusLabel).map(([value, label]) => ({ label, value }));
const levelOptions = Object.entries(certLevelLabel).map(([value, label]) => ({ label, value }));
const expiringCount = computed(() => odb.certs.filter(isCertExpiringSoon).length);

const filtered = computed(() =>
  odb.certs.filter(c => {
    if (statusFilter.value && c.status !== statusFilter.value) return false;
    if (levelFilter.value && c.level !== levelFilter.value) return false;
    if (expiringOnly.value && !isCertExpiringSoon(c)) return false;
    return true;
  })
);

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const renewTarget = ref<EcoCert | null>(null);
const newValidTo = ref('');
function openRenew(c: EcoCert): void {
  renewTarget.value = c;
  newValidTo.value = '';
}
async function doRenew(): Promise<void> {
  if (!renewTarget.value) return;
  const ok = await renewCert(renewTarget.value.id, newValidTo.value);
  if (ok) renewTarget.value = null;
}
function showExpired(): void {
  statusFilter.value = 'expired';
  levelFilter.value = null;
  expiringOnly.value = false;
}
function showExpiring(): void {
  statusFilter.value = null;
  levelFilter.value = null;
  expiringOnly.value = true;
}
defineExpose({ showExpired, showExpiring });

function daysCell(c: EcoCert) {
  const d = daysToCertExpiry(c);
  if (c.status === 'expired' || d < 0) return h('span', { class: 'danger num' }, `已过期 ${Math.abs(d)} 天`);
  if (isCertExpiringSoon(c)) return h('span', { class: 'warn num' }, `剩 ${d} 天`);
  return h('span', { class: 'muted num' }, `${d} 天`);
}
function benefitText(level: CertLevel): string {
  const b = CERT_BENEFITS[level];
  const parts = [`返利 +${(b.rebateBonus * 100).toFixed(0)}%`, `MDF ${b.mdf} 万`, `席位 ${b.trainingSeats}`];
  if (b.leadPriority) parts.push('线索优先');
  return parts.join(' · ');
}
function canRenew(c: EcoCert): boolean {
  return c.status === 'expired' || daysToCertExpiry(c) < 0 || isCertExpiringSoon(c);
}

const columns: DataTableColumns<EcoCert> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 140,
    render: c =>
      h('div', { class: 'p-name' }, [h('div', partnerName(c.partnerId)), h('div', { class: 'p-sub' }, c.partnerId)])
  },
  {
    title: '认证等级',
    key: 'level',
    width: 100,
    render: c => h(NTag, { size: 'small', type: levelTagType[c.level], bordered: false }, () => certLevelLabel[c.level])
  },
  {
    title: '有效期',
    key: 'validTo',
    width: 210,
    render: c => h('span', { class: 'num' }, `${c.validFrom} ~ ${c.validTo}`)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: c =>
      h(NTag, { size: 'small', type: certStatusTagType[c.status], bordered: false }, () => certStatusLabel[c.status])
  },
  { title: '剩余天数', key: 'days', width: 110, render: c => daysCell(c) },
  {
    title: '权益摘要',
    key: 'benefits',
    minWidth: 220,
    render: c => h('span', { class: 'p-sub', title: benefitText(c.level) }, benefitText(c.level))
  },
  { title: '认证人', key: 'certifiedBy', width: 120 },
  {
    title: '操作',
    key: 'op',
    width: 80,
    render: c =>
      canRenew(c)
        ? h(
            NButton,
            { size: 'tiny', type: 'primary', quaternary: true, onClick: () => openRenew(c) },
            { default: () => '续期' }
          )
        : h('span', { class: 'muted' }, '—')
  }
];

const modalStyle = { width: '460px' };
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收成标题后的疑问号（与页头 desc 同款），筛选与标题同排靠右 -->
    <div class="p-head">
      <h3 class="p-title">生态认证与权益（{{ filtered.length }} / {{ odb.certs.length }} 张）</h3>
      <NTooltip trigger="hover" placement="bottom-start" :content-style="{ maxWidth: '420px' }">
        <template #trigger>
          <NIcon class="p-help" :size="15" :component="HelpCircleOutline" />
        </template>
        认证等级决定返利加成、市场基金（MDF）、线索优先权与培训席位，权益只从等级权益表取；
        {{ CERT_EXPIRING_DAYS }} 天内到期为临期，过期认证权益应暂停并尽快续期，续期新有效期必须晚于原有效期。
      </NTooltip>
      <div class="toolbar">
        <NSelect
          :value="statusFilter"
          :options="statusOptions"
          placeholder="状态"
          clearable
          class="sel"
          @update:value="(v: string | null) => (statusFilter = v)"
        />
        <NSelect
          :value="levelFilter"
          :options="levelOptions"
          placeholder="等级"
          clearable
          class="sel"
          @update:value="(v: string | null) => (levelFilter = v)"
        />
        <NButton
          size="small"
          quaternary
          :type="statusFilter === 'expired' ? 'error' : 'default'"
          @click="
            statusFilter = statusFilter === 'expired' ? null : 'expired';
            expiringOnly = false;
          "
        >
          只看过期
        </NButton>
        <NButton
          size="small"
          quaternary
          :type="expiringOnly ? 'warning' : 'default'"
          @click="expiringOnly = !expiringOnly"
        >
          只看临期（{{ expiringCount }}）
        </NButton>
      </div>
    </div>

    <NGrid cols="2 m:4" :x-gap="12" :y-gap="12" responsive="screen" class="benefits">
      <NGi v-for="b in benefitRows" :key="b.level">
        <div class="benefit-card" :class="`lv-${b.level}`">
          <div class="b-head">{{ certLevelLabel[b.level] }}</div>
          <div class="b-row">
            返利加成
            <strong>+{{ (b.rebateBonus * 100).toFixed(0) }}%</strong>
          </div>
          <div class="b-row">
            市场基金
            <strong>{{ b.mdf }} 万</strong>
          </div>
          <div class="b-row">
            线索优先
            <strong>{{ b.leadPriority ? '是' : '否' }}</strong>
          </div>
          <div class="b-row">
            培训席位
            <strong>{{ b.trainingSeats }} 个</strong>
          </div>
        </div>
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filtered"
      :row-key="(c: EcoCert) => c.id"
      :pagination="pagination"
      :scroll-x="1100"
      :max-height="420"
    />

    <NModal
      :show="!!renewTarget"
      preset="card"
      title="认证续期"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) renewTarget = null;
        }
      "
    >
      <template v-if="renewTarget">
        <p class="modal-info">
          {{ partnerName(renewTarget.partnerId) }} · {{ certLevelLabel[renewTarget.level] }} · 原有效期至
          {{ renewTarget.validTo }}。续期不是改期：新有效期必须晚于今天且晚于原有效期。
        </p>
        <NForm label-placement="left" label-width="92" size="small">
          <NFormItem label="新有效期至">
            <NDatePicker
              type="date"
              value-format="yyyy-MM-dd"
              class="num-input"
              :formatted-value="newValidTo || null"
              @update:formatted-value="(v: number | string | null) => (newValidTo = v ? String(v) : '')"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="renewTarget = null">取消</NButton>
          <NButton type="primary" @click="doRenew">确认续期</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 疑问号口径说明 + 筛选同排靠右；窄屏放不下时折行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  flex: 0 0 auto;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-help {
  flex: 0 0 auto;
  color: var(--pv-faint);
  cursor: help;
  transition: color 0.15s;
}
.p-help:hover {
  color: var(--pv-primary);
}
.benefits {
  margin-bottom: 12px;
}
.benefit-card {
  padding: 10px 12px;
  border: 1px solid var(--pv-border);
  border-left: 3px solid var(--pv-faint);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.benefit-card.lv-certified {
  border-left-color: var(--pv-primary);
}
.benefit-card.lv-gold {
  border-left-color: var(--pv-warning);
}
.benefit-card.lv-strategic {
  border-left-color: var(--pv-success);
}
.b-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 6px;
}
.b-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-muted);
  padding: 2px 0;
}
.b-row strong {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-left: auto;
}
.sel {
  width: 130px;
}
.modal-info {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.num-input {
  width: 100%;
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.danger) {
  color: var(--pv-error);
  font-weight: 600;
}
:deep(.warn) {
  color: var(--pv-warning);
  font-weight: 600;
}
:deep(.muted) {
  color: var(--pv-faint);
}
</style>

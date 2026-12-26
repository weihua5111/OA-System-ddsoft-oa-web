<script setup lang="ts">
// 20261115-chenweihua：认证门禁面板（只读）——金牌门禁与合规门禁以培训事实为准，风险伙伴排最前。
// 依赖：demo/training（gateRows / 门禁口径）、demo/opportunity（认证字典）。被依赖：training.vue。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { certStatusLabel, certStatusTagType } from '../demo/opportunity';
import {
  COMPLIANCE_CERT_LEVELS,
  GOLD_REQUIRED_COMPLETIONS,
  type GateRow,
  gateRows,
  trainingMetrics
} from '../demo/training';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

const metrics = computed(() => trainingMetrics());
// 20261115-chenweihua：合规风险在前 → 金牌缺口在前 → 伙伴 ID，让最该被处理的伙伴先被看见
const rows = computed(() =>
  gateRows().sort((a, b) => {
    const ar = a.complianceRequired && !a.compliance.passed ? 0 : 1;
    const br = b.complianceRequired && !b.compliance.passed ? 0 : 1;
    if (ar !== br) return ar - br;
    const ag = a.gold.passed ? 1 : 0;
    const bg = b.gold.passed ? 1 : 0;
    if (ag !== bg) return ag - bg;
    return a.partnerId.localeCompare(b.partnerId);
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function renderCert(r: GateRow) {
  return h('div', [
    h(NTag, { size: 'small', type: 'info', bordered: false }, () => r.certLevel),
    h(
      NTag,
      {
        size: 'small',
        type: certStatusTagType[r.certStatus as keyof typeof certStatusTagType],
        bordered: false,
        class: 'cert-status'
      },
      () => certStatusLabel[r.certStatus as keyof typeof certStatusLabel]
    ),
    h('div', { class: 't-sub' }, `有效期至 ${r.certValidTo}`)
  ]);
}
function renderGold(r: GateRow) {
  if (r.gold.passed) return h(NTag, { size: 'small', type: 'success', bordered: false }, () => '达标');
  return h('div', [
    h(NTag, { size: 'small', type: 'warning', bordered: false }, () => '缺口'),
    h('div', { class: 'gate-reason' }, r.gold.reasons.join('；'))
  ]);
}
function renderCompliance(r: GateRow) {
  if (!r.complianceRequired) return h('span', { class: 'muted' }, '不适用（仅备案）');
  if (r.compliance.passed) return h(NTag, { size: 'small', type: 'success', bordered: false }, () => '合规');
  return h('div', [
    h(NTag, { size: 'small', type: 'error', bordered: false }, () => '风险'),
    h('div', { class: 'gate-reason' }, r.compliance.reasons.join('；'))
  ]);
}
const columns: DataTableColumns<GateRow> = [
  { title: '伙伴', key: 'partner', width: 130 },
  { title: '生态认证', key: 'cert', minWidth: 180, render: renderCert },
  {
    title: '必修有效结业',
    key: 'required',
    width: 120,
    render: r =>
      h(
        'span',
        { class: r.requiredDone >= GOLD_REQUIRED_COMPLETIONS ? 'num ok' : 'num warn' },
        `${r.requiredDone}/${r.requiredTotal} 门`
      )
  },
  { title: '金牌门禁', key: 'gold', minWidth: 160, render: renderGold },
  { title: '合规门禁', key: 'compliance', minWidth: 170, render: renderCompliance },
  {
    title: '证书临期',
    key: 'expiring',
    width: 90,
    render: r =>
      r.expiringCerts > 0
        ? h(NTag, { size: 'small', type: 'warning', bordered: false }, () => `${r.expiringCerts} 张`)
        : h('span', { class: 'muted' }, '—')
  }
];
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明与汇总数据由整块文字收成标题后的问号悬停提示（与页头 desc 同款），不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">认证门禁</h3>
      <PvHelpTip>
        金牌认证需 ≥{{ GOLD_REQUIRED_COMPLETIONS }} 门必修有效结业；合规门禁适用于
        {{ COMPLIANCE_CERT_LEVELS.join(' / ') }} 认证伙伴，需合规课有效结业。门禁只读展示，整改走培训计划。金牌达标
        {{ metrics.goldEligible }} 家 · 合规风险 {{ metrics.complianceRisk }} 家 · 证书临期
        {{ metrics.expiringCerts }} 张。合规风险 = 持有有效 certified 及以上认证但合规课未有效结业，需优先补训。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="rows"
      :row-key="(r: GateRow) => r.partnerId"
      :pagination="pagination"
      :scroll-x="880"
      size="small"
    />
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
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.t-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-faint);
}
.cert-status {
  margin-left: 4px;
}
.gate-reason {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-error);
}
.num {
  font-variant-numeric: tabular-nums;
}
.warn {
  color: var(--pv-error);
}
.ok {
  color: var(--pv-success);
}
.muted {
  color: var(--pv-faint);
}
</style>

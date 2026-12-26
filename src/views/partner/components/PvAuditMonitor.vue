<script setup lang="ts">
// 20261115-chenweihua：持续监控告警面板（open→acknowledged→resolved）+ KYB 核验风险只读联动。
// 依赖：demo/audit（告警动作）、demo/governance（kybCheckTypeLabel，KYB 只读联动）。被依赖：audit.vue。
import { type ComponentPublicInstance, type Ref, computed, h, inject, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type MonitorAlert,
  acknowledgeAlert,
  adb,
  alertLevelLabel,
  alertLevelTagType,
  alertSourceLabel,
  alertStatusLabel,
  alertStatusTagType,
  kybRiskRows,
  partnerName,
  resolveAlert
} from '../demo/audit';
import { kybCheckTypeLabel } from '../demo/governance';
import PvSearchBar from './PvSearchBar.vue';
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

/*
  20261226-chenweihua：本面板在「持续监控」页签内（show:lazy 常驻），检索条通过 Teleport 挂到 PvPage 页头行；
  active=false（切到其他页签）时 disabled 生效，检索条回到隐藏的面板里，不会在页头残留。
*/
withDefaults(defineProps<{ active?: boolean }>(), { active: true });
const navEl = inject<Ref<HTMLElement | null> | null>('pvNavEl', null);

const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const sourceFilter = ref<string | null>(null);
const levelFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ partner: null, source: null, level: null, status: null });
const partnerOptions = computed(() => {
  const ids = new Set(adb.alerts.map(a => a.partnerId));
  return [...ids].map(id => ({ label: partnerName(id), value: id }));
});
const sourceOptions = Object.entries(alertSourceLabel).map(([value, label]) => ({ label, value }));
const levelOptions = Object.entries(alertLevelLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(alertStatusLabel).map(([value, label]) => ({ label, value }));
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'source', label: '来源', options: sourceOptions },
  { key: 'level', label: '级别', options: levelOptions },
  { key: 'status', label: '状态', options: statusOptions }
];
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'source') sourceFilter.value = value;
  if (key === 'level') levelFilter.value = value;
  if (key === 'status') statusFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  sourceFilter.value = null;
  levelFilter.value = null;
  statusFilter.value = null;
  searchValues.value = { partner: null, source: null, level: null, status: null };
}

const levelOrder: Record<MonitorAlert['level'], number> = { high: 0, medium: 1, low: 2 };
const statusOrder: Record<MonitorAlert['status'], number> = { open: 0, acknowledged: 1, resolved: 2 };
function compareAlerts(a: MonitorAlert, b: MonitorAlert): number {
  const so = statusOrder[a.status] - statusOrder[b.status];
  if (so !== 0) return so;
  const lo = levelOrder[a.level] - levelOrder[b.level];
  if (lo !== 0) return lo;
  return b.triggeredAt.localeCompare(a.triggeredAt);
}
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return adb.alerts
    .filter(a => {
      if (partnerFilter.value && a.partnerId !== partnerFilter.value) return false;
      if (sourceFilter.value && a.source !== sourceFilter.value) return false;
      if (levelFilter.value && a.level !== levelFilter.value) return false;
      if (statusFilter.value && a.status !== statusFilter.value) return false;
      if (!k) return true;
      return a.title.toLowerCase().includes(k) || partnerName(a.partnerId).toLowerCase().includes(k);
    })
    .sort(compareAlerts);
});

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableARaw, pagination: paginationA } = useFitPageSize({
  fallback: 8,
  count: () => filtered.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableA = (el: Element | ComponentPublicInstance | null): void => {
  setTableARaw(el as unknown as Parameters<typeof setTableARaw>[0]);
};

// 表格
const ackTarget = ref<MonitorAlert | null>(null);
const resolveTarget = ref<MonitorAlert | null>(null);
function renderActions(a: MonitorAlert) {
  if (a.status === 'resolved') return h('span', { class: 'muted' }, '—');
  const btns = [];
  if (a.status === 'open') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openAck(a) },
        { default: () => '认领' }
      )
    );
  }
  btns.push(
    h(
      NButton,
      { size: 'tiny', quaternary: true, type: 'success', onClick: () => openResolve(a) },
      { default: () => '解除' }
    )
  );
  return h('div', { class: 'row-actions' }, btns);
}
const columns: DataTableColumns<MonitorAlert> = [
  { title: '伙伴', key: 'partner', width: 120, render: a => partnerName(a.partnerId) },
  { title: '来源', key: 'source', width: 90, render: a => alertSourceLabel[a.source] },
  {
    title: '级别',
    key: 'level',
    width: 70,
    render: a =>
      h(NTag, { size: 'small', type: alertLevelTagType[a.level], bordered: false }, () => alertLevelLabel[a.level])
  },
  {
    title: '告警',
    key: 'title',
    minWidth: 220,
    render: a => h('div', [h('div', a.title), h('div', { class: 't-sub' }, a.detail)])
  },
  { title: '触发日期', key: 'triggeredAt', width: 110, render: a => h('span', { class: 'num' }, a.triggeredAt) },
  {
    title: '状态',
    key: 'status',
    width: 85,
    render: a =>
      h(NTag, { size: 'small', type: alertStatusTagType[a.status], bordered: false }, () => alertStatusLabel[a.status])
  },
  { title: '处理人', key: 'handler', width: 110, render: a => a.handler ?? '—' },
  { title: '操作', key: 'actions', width: 110, fixed: 'right', render: renderActions }
];

// 认领 / 解除
const ackHandler = ref('');
function openAck(a: MonitorAlert): void {
  ackTarget.value = a;
  ackHandler.value = '';
}
function doAck(): void {
  if (!ackTarget.value) return;
  if (acknowledgeAlert(ackTarget.value.id, ackHandler.value)) ackTarget.value = null;
}
const resolveForm = reactive({ handler: '', note: '' });
function openResolve(a: MonitorAlert): void {
  resolveTarget.value = a;
  resolveForm.handler = a.handler ?? '';
  resolveForm.note = '';
}
function doResolve(): void {
  if (!resolveTarget.value) return;
  const ok = resolveAlert({ id: resolveTarget.value.id, handler: resolveForm.handler, note: resolveForm.note });
  if (ok) resolveTarget.value = null;
}

// KYB 联动（只读）
const kybRows = computed(() => kybRiskRows());
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 5 条），行填满一屏再翻页
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 5,
  count: () => kybRows.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};
const kybColumns: DataTableColumns<{ partnerId: string; checkType: string; detail: string; checkedAt: string }> = [
  { title: '伙伴', key: 'partner', width: 130, render: r => partnerName(r.partnerId) },
  { title: '核验类型', key: 'checkType', width: 130, render: r => kybCheckTypeLabel[r.checkType] ?? r.checkType },
  { title: '异常说明', key: 'detail', minWidth: 240, ellipsis: { tooltip: true } },
  { title: '核验日期', key: 'checkedAt', width: 120, render: r => h('span', { class: 'num' }, r.checkedAt) }
];
const ackModalStyle = { width: '440px' };
const resolveModalStyle = { width: '480px' };
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">持续监控告警</h3>
      <PvHelpTip>
        多源持续监控（KYB / 财务 / 质量 / 交付 / 合规）：待处理 → 已认领 →
        已解除。高危待处理告警优先处置，解除须填写说明留痕。
      </PvHelpTip>
    </div>
    <Teleport :to="navEl || 'body'" :disabled="!active || !navEl">
      <PvSearchBar
        placeholder="搜索告警标题 / 伙伴"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="220px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </Teleport>
    <NDataTable
      :ref="setTableA"
      :columns="columns"
      :data="filtered"
      :row-key="(r: MonitorAlert) => r.id"
      :pagination="paginationA"
      :scroll-x="940"
      size="small"
    />

    <div class="kyb-block">
      <!-- 20261226-chenweihua：口径说明收进小标题后的问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h4 class="kyb-title">KYB 核验风险联动（只读）</h4>
        <PvHelpTip>
          来自治理域 KYB 核验的失败项，共 {{ kybRows.length }} 条。此处只读联动，核验闭环请在「治理与合规」域处理。
        </PvHelpTip>
      </div>
      <NDataTable
        :ref="setTableB"
        :columns="kybColumns"
        :data="kybRows"
        :row-key="(r: { partnerId: string; checkType: string }) => r.partnerId + r.checkType"
        :pagination="paginationB"
        :scroll-x="620"
        size="small"
      />
    </div>

    <NModal
      :show="Boolean(ackTarget)"
      preset="card"
      title="认领告警"
      :style="ackModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (ackTarget = null)"
    >
      <p class="hint">{{ ackTarget?.title }} · {{ partnerName(ackTarget?.partnerId ?? '') }}</p>
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="认领人">
          <NInput :value="ackHandler" placeholder="如：合规部·许静" @update:value="(v: string) => (ackHandler = v)" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="ackTarget = null">返回</NButton>
          <NButton type="primary" @click="doAck">认领</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(resolveTarget)"
      preset="card"
      title="解除告警"
      :style="resolveModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (resolveTarget = null)"
    >
      <p class="hint">{{ resolveTarget?.title }} · {{ partnerName(resolveTarget?.partnerId ?? '') }}</p>
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="处理人">
          <NInput
            :value="resolveForm.handler"
            placeholder="如：合规部·许静"
            @update:value="(v: string) => (resolveForm.handler = v)"
          />
        </NFormItem>
        <NFormItem label="解除说明">
          <NInput
            :value="resolveForm.note"
            type="textarea"
            :rows="3"
            placeholder="必填，处置动作与核验结果"
            @update:value="(v: string) => (resolveForm.note = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="resolveTarget = null">返回</NButton>
          <NButton type="success" @click="doResolve">确认解除</NButton>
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
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行（面板已有 gap 控制间距） */
.p-head {
  display: flex;
  flex-wrap: wrap;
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
  font-size: 12px;
  color: var(--pv-faint);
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
.kyb-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 6px;
  padding-top: 12px;
  border-top: 1px dashed var(--pv-border-soft);
}
.kyb-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
</style>

<script setup lang="ts">
// 20261115-chenweihua：数据同步与集成页（§12.2 D 域）。
// 依赖：demo/integration（接口状态、字段映射、同步日志、重试与开关动作）。
// 被依赖：侧边栏入口 /partner/integration。
// 约束：写操作走数据层动作函数；比率由数据层返回 0–1，页面 ×100。
import { computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NTag } from 'naive-ui';
import {
  type FieldMapping,
  type Integration,
  SYNC_MAX_RETRY,
  type SyncLog,
  idb,
  integrationKindLabel,
  integrationMetrics,
  integrationStatusLabel,
  integrationStatusTagType,
  judgeStatus,
  logsOf,
  mappingIssues,
  mappingsOf,
  retryLog,
  successRateOf,
  syncDirectionLabel,
  syncStatusLabel,
  syncStatusTagType,
  toggleIntegration,
  triggerSync
} from './demo/integration';
import PvPage from './components/PvPage.vue';
import PvHelpTip from './components/PvHelpTip.vue';
import PvStatCard from './components/PvStatCard.vue';

defineOptions({ name: 'PartnerIntegration' });

const metrics = computed(() => integrationMetrics());
const selectedId = ref('it01');
const integrationRows = computed(() => idb.integrations);
const logs = computed(() => logsOf(selectedId.value));
const mappings = computed(() => mappingsOf(selectedId.value));
const mappingStat = computed(() => mappingIssues(selectedId.value));

const statCards = computed(() => [
  { key: 'all', label: '接入系统', value: metrics.value.total, icon: 'mdi:lan-connect', tone: 'primary' as const },
  {
    key: 'ok',
    label: '正常',
    value: metrics.value.connected,
    icon: 'mdi:check-network-outline',
    tone: 'success' as const
  },
  {
    key: 'degraded',
    label: '降级',
    value: metrics.value.degraded,
    icon: 'mdi:access-point-network-off',
    tone: 'warning' as const
  },
  {
    key: 'disc',
    label: '断开',
    value: metrics.value.disconnected,
    icon: 'mdi:lan-disconnect',
    tone: 'danger' as const
  },
  {
    key: 'map',
    label: '映射异常',
    value: metrics.value.mappingIssues,
    icon: 'mdi:table-arrow-right',
    tone: 'warning' as const
  },
  {
    key: 'rate',
    label: '批次成功率',
    value: `${(metrics.value.batchSuccessRate * 100).toFixed(1)}%`,
    icon: 'mdi:sync',
    tone: 'success' as const
  }
]);

/** 接口表格：点行切换下方的映射与日志 */
const integrationColumns: DataTableColumns<Integration> = [
  {
    title: '系统',
    key: 'name',
    minWidth: 180,
    render: i => h('span', { class: 'cell-name' }, i.name)
  },
  { title: '类型', key: 'kind', width: 120, render: i => integrationKindLabel[i.kind] },
  { title: '方向', key: 'direction', width: 140, render: i => syncDirectionLabel[i.direction] },
  { title: '频率', key: 'frequency', width: 130 },
  { title: '最近同步', key: 'lastSyncAt', width: 150 },
  {
    title: '成功率',
    key: 'rate',
    width: 100,
    render: i =>
      h('span', { class: successRateOf(i) < 0.95 ? 'cell-neg' : 'cell-num' }, `${(successRateOf(i) * 100).toFixed(1)}%`)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: i => {
      const st = judgeStatus(i);
      return h(
        NTag,
        { size: 'small', type: integrationStatusTagType[st], bordered: false },
        () => integrationStatusLabel[st]
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: i =>
      h('div', { class: 'row-actions' }, [
        h(NButton, { size: 'tiny', type: 'primary', onClick: () => triggerSync(i.id) }, () => '立即同步'),
        h(NButton, { size: 'tiny', onClick: () => toggleIntegration(i.id) }, () => (i.enabled ? '暂停' : '开启'))
      ])
  }
];

/**
 * 20261115-chenweihua：点击行切换下方的映射与日志。
 * 用 row-props 的 onClick 而不是 @update:row-key —— 后者不是 NDataTable 的事件，点击不会触发。
 */
function rowProps(row: Integration) {
  return {
    style: 'cursor: pointer',
    onClick: () => {
      selectedId.value = row.id;
    }
  };
}

/** 字段映射列 */
const mappingColumns: DataTableColumns<FieldMapping> = [
  { title: '伙伴域字段', key: 'partnerField', minWidth: 160 },
  { title: '外部系统字段', key: 'externalField', minWidth: 160 },
  { title: '转换规则', key: 'transform', minWidth: 150 },
  {
    title: '映射状态',
    key: 'status',
    width: 110,
    render: m => {
      const map = { ok: 'success', mismatch: 'warning', unmapped: 'error' } as const;
      const label = { ok: '已映射', mismatch: '不一致', unmapped: '未映射' };
      return h(NTag, { size: 'small', type: map[m.status], bordered: false }, () => label[m.status]);
    }
  },
  { title: '备注', key: 'note', minWidth: 200, render: m => h('span', { class: 'cell-muted' }, m.note || '—') }
];

/** 同步日志列 */
const logColumns: DataTableColumns<SyncLog> = [
  { title: '批次号', key: 'batchNo', width: 150 },
  { title: '开始时间', key: 'startedAt', width: 150 },
  { title: '结束时间', key: 'finishedAt', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: l =>
      h(NTag, { size: 'small', type: syncStatusTagType[l.status], bordered: false }, () => syncStatusLabel[l.status])
  },
  { title: '总数', key: 'total', width: 80 },
  { title: '成功', key: 'successCount', width: 80 },
  { title: '失败', key: 'failCount', width: 80 },
  { title: '重试次数', key: 'retryCount', width: 90 },
  { title: '失败原因', key: 'error', minWidth: 220, render: l => h('span', { class: 'cell-muted' }, l.error || '—') },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: l =>
      h(
        NButton,
        {
          size: 'tiny',
          disabled: l.status !== 'failed' || l.retryCount >= SYNC_MAX_RETRY,
          onClick: () => retryLog(l.id)
        },
        () => '重试'
      )
  }
];
</script>

<template>
  <PvPage
    title="数据同步与集成"
    desc="ERP / SRM / 税务 / 银行 / CRM / WMS 接口状态 · 字段映射 · 同步日志与失败重试 · 开关控制。"
  >
    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard :label="c.label" :value="c.value" :icon="c.icon" :tone="c.tone" />
      </NGi>
    </NGrid>

    <section class="panel">
      <!-- 20261226-chenweihua：口径与待重试汇总由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">接口状态</h3>
        <PvHelpTip>
          状态由累计成功率与失败次数判定（口径在数据层）；点击行可切换下方的映射与日志。 待重试批次
          {{ metrics.pendingRetry }} 个，单批重试上限 {{ SYNC_MAX_RETRY }} 次。
        </PvHelpTip>
      </div>
      <NDataTable
        :columns="integrationColumns"
        :data="integrationRows"
        :row-key="(r: Integration) => r.id"
        :bordered="false"
        size="small"
        :scroll-x="1300"
        :row-props="rowProps"
      />
    </section>

    <section class="panel">
      <!-- 20261226-chenweihua：映射汇总由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">字段映射</h3>
        <PvHelpTip>
          当前接口共 {{ mappingStat.total }} 条映射，{{ mappingStat.mismatch }} 条不一致、{{ mappingStat.unmapped }}
          条未映射
        </PvHelpTip>
      </div>
      <NDataTable
        :columns="mappingColumns"
        :data="mappings"
        :row-key="(r: FieldMapping) => r.id"
        :bordered="false"
        size="small"
      />
    </section>

    <section class="panel">
      <!-- 20261226-chenweihua：日志口径由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">同步日志</h3>
        <PvHelpTip>日志只追加不删除；失败批次可重试，超过上限需转人工处理。</PvHelpTip>
      </div>
      <NDataTable
        :columns="logColumns"
        :data="logs"
        :row-key="(r: SyncLog) => r.id"
        :bordered="false"
        size="small"
        :scroll-x="1400"
      />
    </section>
  </PvPage>
</template>

<style scoped>
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
:deep(.cell-name) {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.cell-num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.cell-neg) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-error);
  font-weight: 600;
}
:deep(.cell-muted) {
  font-size: 12px;
  color: var(--pv-faint);
}
:deep(.row-actions) {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>

<script setup lang="ts">
// 20261219-chenweihua：预警中心（24 条规则命中记录 + 处理 / 忽略 / 转单 / 升级）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell。被依赖：路由 /asset/alert。
// 约束：忽略必须填原因且不再升级；转单与单据双向关联，单据完成自动关闭预警；预警幂等不重复（06 册）。
import { computed, ref } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import AsBackendPending from './components/AsBackendPending.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import { tagCell, toneFrom, twoLineCell } from './components/cell';
import { db, kpi, severityTone } from './demo';
import { blockDemoWrite } from './demo/source';
import type { Alert } from './demo/types';

defineOptions({ name: 'AssetAlert' });

const message = useMessage();
const detail = ref<Alert | null>(null);
const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});
const ignoreReason = ref('');

const alertStatusTone: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  待处理: 'warning',
  已处理: 'success',
  已升级: 'error',
  已忽略: 'default'
};

const columns: DataTableColumns<Alert> = [
  { title: '预警', key: 'ruleName', width: 200, render: (r: Alert) => twoLineCell(r.ruleName, r.ruleCode) },
  { title: '级别', key: 'severity', width: 80, render: (r: Alert) => tagCell(r.severity, severityTone[r.severity]) },
  {
    title: '对象',
    key: 'objectNo',
    width: 220,
    render: (r: Alert) => twoLineCell(r.objectName, `${r.objectType} · ${r.objectNo}`)
  },
  { title: '部门 / 责任人', key: 'dept', width: 148, render: (r: Alert) => twoLineCell(r.dept, r.owner) },
  { title: '说明', key: 'message', minWidth: 260, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 88,
    render: (r: Alert) => tagCell(r.status, toneFrom(alertStatusTone, r.status))
  },
  {
    title: '升级',
    key: 'escalationLevel',
    width: 72,
    render: (r: Alert) => (r.escalationLevel ? `L${r.escalationLevel}` : '—')
  },
  { title: '产生时间', key: 'createdAt', width: 148 }
];

function openDetail(row: Alert): void {
  detail.value = row;
  ignoreReason.value = '';
}

function handle(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const a = detail.value;
  if (!a) return;
  a.status = '已处理';
  a.handledBy = '李敏';
  a.handledAt = '2026-12-19 11:10';
  a.handleNote = '已线下处理并登记结论';
  message.success('预警已标记处理（留痕：处理人 / 时间 / 说明）');
}

function ignore(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const a = detail.value;
  if (!a) return;
  if (!ignoreReason.value.trim()) {
    message.warning('忽略必须填写原因，忽略后不再升级');
    return;
  }
  a.status = '已忽略';
  a.handledBy = '李敏';
  a.handledAt = '2026-12-19 11:12';
  a.handleNote = ignoreReason.value.trim();
  message.success('已忽略并记录原因（纳入审计）');
}

function convert(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const a = detail.value;
  if (!a) return;
  const no = `BL-20261219-${String(db.bills.length + 1).padStart(5, '0')}`;
  a.convertedTo = no;
  a.status = '已处理';
  a.handledBy = '李敏';
  a.handledAt = '2026-12-19 11:15';
  a.handleNote = `已转单据 ${no}`;
  message.success(`已转单：${no}（草稿态，需人工确认后提交）`);
}

function batchHandle(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  const pending = db.alerts.filter(a => a.status === '待处理').slice(0, 200);
  pending.forEach(a => {
    a.status = '已处理';
    a.handledBy = '李敏';
    a.handledAt = '2026-12-19 11:20';
    a.handleNote = '批量处理';
  });
  message.success(`已批量处理 ${pending.length} 条预警（单次上限 200）`);
}

function demoNotice(text: string, ok = false): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;
  if (ok) message.success(text);
  else message.info(text);
}
</script>

<template>
  <AsPage
    title="预警中心"
    desc="24 条可配置规则；幂等键 = 规则 + 对象 + 周期；升级只在未处理时发生；忽略必须填原因；转单与单据双向关联。"
  >
    <template #actions>
      <NButton size="small" @click="batchHandle">批量处理</NButton>
      <NButton size="small" type="primary" @click="demoNotice('已触发全规则扫描（演示），重复扫描不产生重复预警')">
        立即扫描
      </NButton>
    </template>

    <AsBackendPending :keys="['alerts', 'alertRules']" label="预警中心" />

    <div class="kpi-grid">
      <AsKpi
        label="待处理"
        :value="kpi.alertPending.value"
        :sub="`共 ${db.alerts.length} 条预警记录`"
        icon="mdi:bell-outline"
        tone="primary"
      />
      <AsKpi
        label="紧急 / 严重"
        :value="kpi.alertCritical.value"
        sub="多渠道推送 + 升级"
        icon="mdi:bell-alert"
        tone="danger"
      />
      <AsKpi
        label="已升级"
        :value="kpi.alertEscalated.value"
        sub="超时未处理自动升级"
        icon="mdi:arrow-up-bold-circle-outline"
        tone="warning"
      />
      <AsKpi
        label="启用规则"
        :value="db.alertRules.filter(r => r.enabled).length"
        :sub="`共 ${db.alertRules.length} 条规则`"
        icon="mdi:tune-variant"
        tone="info"
      />
    </div>

    <AsPanel title="预警列表" :extra="`${db.alerts.length} 条 · 「查看」处理 / 忽略 / 转单`">
      <AsTable
        :rows="db.alerts"
        :columns="columns"
        :search-keys="['ruleName', 'ruleCode', 'objectNo', 'objectName', 'owner', 'message']"
        search-placeholder="搜索规则 / 对象 / 责任人 / 说明"
        :filters="[
          {
            key: 'severity',
            label: '级别',
            options: ['提示', '警告', '紧急', '严重'].map(v => ({ label: v, value: v }))
          },
          {
            key: 'status',
            label: '状态',
            options: ['待处理', '已处理', '已忽略', '已升级'].map(v => ({ label: v, value: v }))
          },
          {
            key: 'objectType',
            label: '对象类型',
            options: ['资产', '工单', '备件', '单据', '盘点'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="['view']"
        :page-size="10"
        @view="openDetail"
      />
    </AsPanel>

    <NDrawer v-model:show="detailShow" :width="720" placement="right">
      <NDrawerContent v-if="detail" :title="`${detail.ruleName} · ${detail.objectName}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="规则">{{ detail.ruleName }}（{{ detail.ruleCode }}）</NDescriptionsItem>
          <NDescriptionsItem label="级别">
            <NTag size="small" :bordered="false" :type="severityTone[detail.severity]">{{ detail.severity }}</NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="对象">{{ detail.objectType }} · {{ detail.objectNo }}</NDescriptionsItem>
          <NDescriptionsItem label="部门 / 责任人">{{ detail.dept }} / {{ detail.owner }}</NDescriptionsItem>
          <NDescriptionsItem label="产生时间">{{ detail.createdAt }}</NDescriptionsItem>
          <NDescriptionsItem label="升级层级">
            {{ detail.escalationLevel ? `L${detail.escalationLevel}` : '未升级' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="说明" :span="2">{{ detail.message }}</NDescriptionsItem>
          <NDescriptionsItem v-if="detail.handledBy" label="处理">
            {{ detail.handledBy }} · {{ detail.handledAt }}
          </NDescriptionsItem>
          <NDescriptionsItem v-if="detail.convertedTo" label="转单">{{ detail.convertedTo }}</NDescriptionsItem>
          <NDescriptionsItem v-if="detail.handleNote" label="处理说明" :span="2">
            {{ detail.handleNote }}
          </NDescriptionsItem>
        </NDescriptions>

        <div class="block-title">处理操作</div>
        <NSpace vertical :size="8">
          <NSpace>
            <NButton size="small" type="primary" @click="handle">标记已处理</NButton>
            <NButton size="small" @click="convert">转单</NButton>
          </NSpace>
          <NInput v-model:value="ignoreReason" size="small" placeholder="忽略原因（必填，忽略后不再升级）" />
          <NButton size="small" @click="ignore">忽略</NButton>
        </NSpace>

        <div class="rule-note">
          规则：条件消失后未处理预警自动关闭并记录原因；通知失败重试 3 次后告警；已处理超 1 年归档但不删除。
        </div>
      </NDrawerContent>
    </NDrawer>
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}
</style>

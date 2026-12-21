<script setup lang="ts">
// 20261220-chenweihua：资产履历打印友好视图（卡片 + 全量事件 + 单据列表 + 折旧明细）。
// 依赖：GET /asset/info/{id}/lifecycle、use-asset-detail 映射。被依赖：ledger-detail.vue。
// 约束：PDF 由浏览器打印生成（非服务端生成）；加载/失败（可重试）/空态都要可见。
import { computed } from 'vue';
import type { AssetDepreciationVO, AssetEventVO, AssetLifecycleVO } from '@/types/api/asset-detail';
import {
  approveLabel,
  assetStatusLabel,
  billTypeLabel,
  criticalityLabel,
  depMethodLabel,
  depPostStatusLabel,
  effectLabel,
  eventTypeLabel,
  fmtMoneyValue,
  fmtNumberValue,
  fmtRate,
  lookupLabel,
  textOrDash,
  useStatusLabel,
  warrantyState
} from '../../composables/use-asset-detail';

const props = defineProps<{
  show: boolean;
  loading: boolean;
  error: string;
  data: AssetLifecycleVO | null;
}>();

const emit = defineEmits<{ (e: 'close'): void; (e: 'retry'): void }>();

const card = computed(() => props.data?.card ?? null);
const events = computed(() => props.data?.events ?? []);
const bills = computed(() => props.data?.bills ?? []);
const deps = computed(() => props.data?.depreciations ?? []);

const cardFields = computed(() => {
  const c = card.value;
  if (!c) return [];
  const warranty = warrantyState(c.warrantyEnd);
  let warrantyText = '—';
  if (warranty === 'yes') warrantyText = '在保';
  if (warranty === 'no') warrantyText = '已过保';
  return [
    { label: '资产编码', value: textOrDash(c.assetNo) },
    { label: '资产名称', value: textOrDash(c.assetName) },
    { label: '所属分类', value: textOrDash(c.categoryPath ?? c.categoryName) },
    { label: '资产状态', value: lookupLabel(assetStatusLabel, c.status) },
    { label: '使用状态', value: lookupLabel(useStatusLabel, c.useStatus) },
    { label: '关键度', value: lookupLabel(criticalityLabel, c.criticality) },
    { label: '所属部门', value: textOrDash(c.deptName) },
    { label: '责任人', value: textOrDash(c.ownerName) },
    { label: '位置路径', value: textOrDash(c.locationPath) },
    { label: '原值', value: fmtMoneyValue(c.originalValue) },
    { label: '累计折旧', value: fmtMoneyValue(c.accumulatedDepreciation) },
    { label: '减值准备', value: fmtMoneyValue(c.impairment) },
    { label: '净值', value: fmtMoneyValue(c.netValue) },
    { label: '折旧方法', value: lookupLabel(depMethodLabel, c.depreciationMethod) },
    { label: '预计使用年限', value: fmtNumberValue(c.usefulLife, ' 个月') },
    { label: '残值率', value: fmtRate(c.salvageRate) },
    { label: '购置日期', value: textOrDash(c.purchaseDate) },
    { label: '启用日期', value: textOrDash(c.enableDate) },
    { label: '供应商', value: textOrDash(c.supplierName ?? c.supplierId) },
    { label: '质保期', value: `${textOrDash(c.warrantyStart)} ~ ${textOrDash(c.warrantyEnd)}（${warrantyText}）` },
    { label: '维保周期', value: fmtNumberValue(c.maintCycle, ' 天') },
    { label: '下次维保', value: textOrDash(c.nextMaintDate) }
  ];
});

function changeSummary(item: AssetEventVO): string {
  const before = item.fromValue ?? item.beforeJson ?? '';
  const after = item.toValue ?? item.afterJson ?? '';
  if (!before && !after) return '—';
  return `${before || '—'} → ${after || '—'}`;
}

function depMoney(
  row: AssetDepreciationVO,
  key: 'originalValue' | 'periodAmount' | 'accumulatedAfter' | 'netValue'
): string {
  return fmtMoneyValue(row[key]);
}

function depMonths(row: AssetDepreciationVO): string {
  return fmtNumberValue(row.usedMonths);
}

function doPrint(): void {
  window.print();
}
</script>

<template>
  <div v-if="show" class="print-overlay">
    <div class="print-toolbar">
      <div class="print-toolbar-title">
        资产履历（打印友好视图）
        <span class="print-hint">PDF 由浏览器打印生成（非服务端生成）</span>
      </div>
      <NSpace :size="8">
        <NButton size="small" @click="emit('close')">关闭</NButton>
        <NButton size="small" :loading="loading" @click="emit('retry')">重新加载</NButton>
        <NButton size="small" type="primary" :disabled="!data || loading" @click="doPrint">打印 / 保存为 PDF</NButton>
      </NSpace>
    </div>

    <div v-if="loading" class="print-state">
      <NSpin size="large" />
      <span>正在加载履历数据…</span>
    </div>

    <div v-else-if="error" class="print-state">
      <NAlert type="error" :bordered="false" title="履历数据加载失败">{{ error }}</NAlert>
      <NSpace :size="8">
        <NButton size="small" type="primary" @click="emit('retry')">重试</NButton>
        <NButton size="small" @click="emit('close')">关闭</NButton>
      </NSpace>
    </div>

    <div v-else-if="data" class="lifecycle-print">
      <header class="lp-head">
        <h2>资产履历</h2>
        <div class="lp-sub">
          {{ textOrDash(card?.assetName) }} · {{ textOrDash(card?.assetNo) }} · 打印时间
          {{ new Date().toLocaleString('zh-CN') }}
        </div>
      </header>

      <section class="lp-section">
        <h3>基本信息与财务</h3>
        <div class="card-grid">
          <div v-for="item in cardFields" :key="item.label" class="card-item">
            <span class="card-label">{{ item.label }}</span>
            <span class="card-value">{{ item.value }}</span>
          </div>
        </div>
      </section>

      <section class="lp-section">
        <h3>事件流水（{{ events.length }} 条）</h3>
        <table class="print-table">
          <thead>
            <tr>
              <th>事件时间</th>
              <th>类型</th>
              <th>操作人</th>
              <th>变更</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in events" :key="item.id">
              <td>{{ textOrDash(item.eventTime) }}</td>
              <td>{{ eventTypeLabel(item.eventType) }}</td>
              <td>{{ textOrDash(item.operatorName ?? item.operator) }}</td>
              <td>{{ changeSummary(item) }}</td>
              <td>{{ textOrDash(item.remark) }}</td>
            </tr>
            <tr v-if="!events.length">
              <td colspan="5" class="empty-cell">暂无事件记录</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="lp-section">
        <h3>关联单据（{{ bills.length }} 条）</h3>
        <table class="print-table">
          <thead>
            <tr>
              <th>单据号</th>
              <th>类型</th>
              <th>标题</th>
              <th>申请人</th>
              <th>申请时间</th>
              <th>审批</th>
              <th>生效</th>
              <th>金额</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in bills" :key="item.id">
              <td>{{ textOrDash(item.billNo) }}</td>
              <td>{{ lookupLabel(billTypeLabel, item.billType) }}</td>
              <td>{{ textOrDash(item.title) }}</td>
              <td>{{ textOrDash(item.applicantName) }}</td>
              <td>{{ textOrDash(item.applyTime) }}</td>
              <td>{{ lookupLabel(approveLabel, item.approveStatus) }}</td>
              <td>{{ lookupLabel(effectLabel, item.effectStatus) }}</td>
              <td>{{ fmtMoneyValue(item.amount) }}</td>
            </tr>
            <tr v-if="!bills.length">
              <td colspan="8" class="empty-cell">暂无关联单据</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section class="lp-section">
        <h3>折旧明细（{{ deps.length }} 条）</h3>
        <table class="print-table">
          <thead>
            <tr>
              <th>期间</th>
              <th>原值</th>
              <th>本期折旧</th>
              <th>累计折旧（期末）</th>
              <th>期末净值</th>
              <th>已提月数</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in deps" :key="item.id ?? `${item.period ?? ''}-${index}`">
              <td>{{ textOrDash(item.period) }}</td>
              <td>{{ depMoney(item, 'originalValue') }}</td>
              <td>{{ depMoney(item, 'periodAmount') }}</td>
              <td>{{ depMoney(item, 'accumulatedAfter') }}</td>
              <td>{{ depMoney(item, 'netValue') }}</td>
              <td>{{ depMonths(item) }}</td>
              <td>{{ lookupLabel(depPostStatusLabel, item.postStatus) }}</td>
            </tr>
            <tr v-if="!deps.length">
              <td colspan="7" class="empty-cell">暂无折旧记录</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>

<style scoped>
.print-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px 24px;
  overflow: auto;
  background: var(--layout-bg-color);
}

.print-toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.print-toolbar-title {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: baseline;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.print-hint {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-3);
}

.print-state {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
  padding: 24px 0;
  font-size: 13px;
  color: var(--text-2);
}

.lifecycle-print {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 24px;
  color: var(--text-1);
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.lp-head h2 {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 600;
}

.lp-sub {
  font-size: 12px;
  color: var(--text-2);
}

.lp-section h3 {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px 16px;
}

.card-item {
  display: flex;
  gap: 8px;
  font-size: 12px;
}

.card-label {
  flex: 0 0 auto;
  color: var(--text-3);
}

.card-value {
  color: var(--text-1);
  word-break: break-all;
}

.print-table {
  width: 100%;
  font-size: 12px;
  border-collapse: collapse;
}

.print-table th,
.print-table td {
  padding: 5px 8px;
  text-align: left;
  vertical-align: top;
  border: 1px solid var(--line-color);
}

.print-table th {
  font-weight: 600;
  color: var(--text-2);
  background: var(--fill-2);
}

.empty-cell {
  text-align: center;
  color: var(--text-3);
}

@media print {
  :global(body *) {
    visibility: hidden;
  }

  .print-overlay,
  .print-overlay * {
    visibility: visible;
  }

  .print-overlay {
    position: absolute;
    inset: 0 auto auto 0;
    width: 100%;
    height: auto;
    padding: 0;
    overflow: visible;
    background: var(--surface-bg-color);
  }

  .print-toolbar {
    display: none;
  }

  .lifecycle-print {
    padding: 0;
    border: 0;
  }

  .print-table th {
    background: transparent;
  }
}
</style>

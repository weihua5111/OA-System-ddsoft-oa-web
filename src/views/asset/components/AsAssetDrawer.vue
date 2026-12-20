<script setup lang="ts">
// 资产详情抽屉（基本信息 / 事件流水 / 单据 / 折旧 / 维修 / 盘点 / 组件清单 七页签）。
// 依赖：AsTimeline、AssetBomPanel、demo/index（映射与关联查询）、components/cell。被依赖：ledger.vue。
// 约束：从 ledger.vue 抽出以满足「单文件 ≤500 行」；价值字段受 showValue 控制；状态值一律映射中文。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, NTag } from 'naive-ui';
import {
  assetStatusLabel,
  assetStatusTone,
  billsOfAsset,
  criticalityLabel,
  criticalityTone,
  depMethodLabel,
  depreciationsOfAsset,
  eventsOfAsset,
  fmtMoney,
  inventoryOfAsset,
  workOrdersOfAsset
} from '../demo';
import type { Asset } from '../demo/types';
import AssetBomPanel from './AssetBomPanel.vue';
import AsTimeline from './AsTimeline.vue';
import { moneyCell, numCell, tagCell } from './cell';

const props = defineProps<{ show: boolean; asset: Asset | null; assetId: string; showValue: boolean }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

const tab = ref('basic');

const drawerShow = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

// 换一张资产时回到「基本信息」，否则会停在上张资产的页签上
watch(
  () => props.asset?.id,
  () => {
    tab.value = 'basic';
  }
);

const events = computed(() => (props.asset ? eventsOfAsset(props.asset.id) : []));
const bills = computed(() => (props.asset ? billsOfAsset(props.asset.assetNo) : []));
const deps = computed(() => (props.asset ? depreciationsOfAsset(props.asset.assetNo) : []));
const wos = computed(() => (props.asset ? workOrdersOfAsset(props.asset.assetNo) : []));
const invs = computed(() => (props.asset ? inventoryOfAsset(props.asset.assetNo) : []));
const extEntries = computed(() => Object.entries(props.asset?.ext ?? {}));

const depColumns: DataTableColumns<any> = [
  { title: '期间', key: 'period', width: 88 },
  { title: '期初净值', key: 'openingNet', width: 110, render: (r: any) => moneyCell(fmtMoney(r.openingNet)) },
  { title: '本期折旧', key: 'amount', width: 110, render: (r: any) => moneyCell(fmtMoney(r.amount)) },
  { title: '期末净值', key: 'closingNet', width: 110, render: (r: any) => moneyCell(fmtMoney(r.closingNet)) },
  { title: '剩余月数', key: 'remainingMonths', width: 88, render: (r: any) => numCell(r.remainingMonths) },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: any) => tagCell(r.status, r.status === '正常' ? 'success' : 'warning')
  }
];
</script>

<template>
  <NDrawer v-model:show="drawerShow" :width="880" placement="right">
    <NDrawerContent v-if="asset" :title="`${asset.name} · ${asset.assetNo}`" closable>
      <NTabs v-model:value="tab" type="line" size="small">
        <NTabPane name="basic" tab="基本信息">
          <NDescriptions :column="2" size="small" label-placement="left" bordered>
            <NDescriptionsItem label="资产编码">{{ asset.assetNo }}</NDescriptionsItem>
            <NDescriptionsItem label="分类">{{ asset.categoryPath }}</NDescriptionsItem>
            <NDescriptionsItem label="品牌 / 型号">{{ asset.brand }} / {{ asset.model || '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="序列号">{{ asset.serialNo ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="数量">{{ asset.quantity }} {{ asset.unit }}</NDescriptionsItem>
            <NDescriptionsItem label="外部编号">{{ asset.externalNo ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="所属部门">{{ asset.dept }}</NDescriptionsItem>
            <NDescriptionsItem label="责任人 / 使用人">{{ asset.owner }} / {{ asset.user ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="保管人">{{ asset.keeper }}</NDescriptionsItem>
            <NDescriptionsItem label="成本中心">{{ asset.costCenter ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="位置" :span="2">{{ asset.locationPath }}</NDescriptionsItem>
            <NDescriptionsItem label="状态">
              <NTag size="small" :bordered="false" :type="assetStatusTone[asset.status]">
                {{ assetStatusLabel[asset.status] }}
              </NTag>
              <span class="inline-note">
                使用状态：{{ asset.useStatus }}{{ asset.idleDays ? ` · 闲置 ${asset.idleDays} 天` : '' }}
              </span>
            </NDescriptionsItem>
            <NDescriptionsItem label="关键度">
              <NTag size="small" :bordered="false" :type="criticalityTone[asset.criticality]">
                {{ criticalityLabel[asset.criticality] }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem v-if="showValue" label="原值">
              {{ asset.valueConfirmed ? fmtMoney(asset.originalValue) : '待确认（暂估入账）' }}
            </NDescriptionsItem>
            <NDescriptionsItem v-if="showValue" label="净值">{{ fmtMoney(asset.netValue) }}</NDescriptionsItem>
            <NDescriptionsItem v-if="showValue" label="累计折旧 / 减值">
              {{ fmtMoney(asset.accumulatedDepreciation) }} / {{ fmtMoney(asset.impairment) }}
            </NDescriptionsItem>
            <NDescriptionsItem v-if="showValue" label="折旧方法">
              {{ depMethodLabel[asset.depMethod] }} · {{ asset.usefulLifeMonths }} 个月 · 残值率
              {{ (asset.salvageRate * 100).toFixed(1) }}%
            </NDescriptionsItem>
            <NDescriptionsItem label="购置 / 启用">{{ asset.purchaseDate }} / {{ asset.enableDate }}</NDescriptionsItem>
            <NDescriptionsItem label="质保到期">{{ asset.warrantyEnd ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="供应商">{{ asset.supplier ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="维保 / 下次">
              {{ asset.maintCycleDays ? `${asset.maintCycleDays} 天` : '—' }} / {{ asset.nextMaintDate ?? '—' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="累计维修">
              {{ asset.repairCount }} 次 · {{ fmtMoney(asset.repairCost) }} · 停机 {{ asset.downtimeHours }} 小时
            </NDescriptionsItem>
            <NDescriptionsItem label="读数">
              {{ asset.meterValue ? `${asset.meterValue} ${asset.meterUnit}` : '—' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="标签号">{{ asset.labelNo }}</NDescriptionsItem>
            <NDescriptionsItem label="备注" :span="2">{{ asset.remark ?? '—' }}</NDescriptionsItem>
          </NDescriptions>

          <div v-if="extEntries.length" class="ext-block">
            <div class="ext-title">扩展属性（分类模板驱动）</div>
            <div class="ext-grid">
              <div v-for="[k, v] in extEntries" :key="k" class="ext-item">
                <span class="ext-key">{{ k }}</span>
                <span class="ext-val">{{ v }}</span>
              </div>
            </div>
          </div>
        </NTabPane>

        <NTabPane name="events" tab="事件流水">
          <AsTimeline :items="events" />
        </NTabPane>

        <NTabPane name="bills" :tab="`单据（${bills.length}）`">
          <div v-for="b in bills" :key="b.id" class="sub-card">
            <div class="sub-head">
              <strong>{{ b.title }}</strong>
              <NTag size="small" :bordered="false" :type="b.approveStatus === '已通过' ? 'success' : 'info'">
                {{ b.approveStatus }}
              </NTag>
            </div>
            <div class="sub-meta">{{ b.billNo }} · {{ b.applicant }} · {{ b.applyTime }} · {{ b.effectStatus }}</div>
          </div>
          <NEmpty v-if="!bills.length" description="暂无关联单据" size="small" />
        </NTabPane>

        <NTabPane name="dep" :tab="`折旧（${deps.length}）`">
          <NDataTable size="small" :bordered="false" :columns="depColumns" :data="deps" :row-key="(r: any) => r.id" />
          <NEmpty v-if="!deps.length" description="暂无折旧记录（非固定资产或未开始计提）" size="small" />
        </NTabPane>

        <NTabPane name="wo" :tab="`维修（${wos.length}）`">
          <div v-for="w in wos" :key="w.id" class="sub-card">
            <div class="sub-head">
              <strong>{{ w.faultName }}</strong>
              <NTag size="small" :bordered="false" :type="w.status === '已关闭' ? 'success' : 'warning'">
                {{ w.status }}
              </NTag>
            </div>
            <div class="sub-meta">
              {{ w.orderNo }} · {{ w.reportTime }} · {{ w.assignee ?? '未派工' }} · 费用
              {{ fmtMoney(w.laborCost + w.spareCost + w.outsourceCost) }}
            </div>
            <div v-if="w.action" class="sub-note">措施：{{ w.action }}</div>
          </div>
          <NEmpty v-if="!wos.length" description="暂无维修记录" size="small" />
        </NTabPane>

        <NTabPane name="inv" :tab="`盘点（${invs.length}）`">
          <div v-for="r in invs" :key="r.id" class="sub-card">
            <div class="sub-head">
              <strong>{{ r.planNo }}</strong>
              <NTag size="small" :bordered="false" :type="r.result === '账实相符' ? 'success' : 'warning'">
                {{ r.result }}
              </NTag>
            </div>
            <div class="sub-meta">{{ r.checkTime }} · 盘点人 {{ r.checker }} · 处理 {{ r.handleStatus }}</div>
            <div v-if="r.reason" class="sub-note">原因：{{ r.reason }}</div>
          </div>
          <NEmpty v-if="!invs.length" description="暂无盘点记录" size="small" />
        </NTabPane>

        <NTabPane name="bom" tab="组件清单（BOM）">
          <AssetBomPanel :asset-id="assetId" />
        </NTabPane>
      </NTabs>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.inline-note {
  margin-left: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.ext-block {
  margin-top: 16px;
}

.ext-title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.ext-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.ext-item {
  display: flex;
  gap: 8px;
  padding: 8px 10px;
  background: var(--fill-2);
  border-radius: 6px;
}

.ext-key {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--text-3);
}

.ext-val {
  font-size: 13px;
  color: var(--text-1);
}

.sub-card {
  padding: 10px 12px;
  margin-bottom: 8px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.sub-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.sub-head strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.sub-meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.sub-note {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-2);
}
</style>

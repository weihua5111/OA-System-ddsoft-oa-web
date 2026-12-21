<script setup lang="ts">
// 20261219-chenweihua：报表中心（50 张预置报表分组 + 口径说明 + 导出治理）。
// 依赖：AsPage/AsKpi/AsPanel、demo/index。被依赖：路由 /asset/report。
// 约束：每张报表标注口径与数据源；导出按角色脱敏并留痕；大报表异步导出、单次上限 50 万行（07 册）。
import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
import AsBackendPending from './components/AsBackendPending.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import { fmtPct, fmtWan, kpi } from './demo';
import { blockDemoWrite } from './demo/source';

defineOptions({ name: 'AssetReport' });

const message = useMessage();
const keyword = ref('');

interface ReportDef {
  name: string;
  caliber: string;
  source: string;
}

const groups: { title: string; extra: string; items: ReportDef[] }[] = [
  {
    title: '台账类',
    extra: '资产明细与汇总',
    items: [
      { name: '资产台账明细表', caliber: '全字段 · 含终态可选', source: 'fe_asset_info' },
      { name: '资产台账汇总表', caliber: '按分类 / 组织 / 位置', source: 'fe_asset_info' },
      { name: '固定资产明细表', caliber: '财务口径 · 仅固定资产', source: 'fe_asset_info' },
      { name: '非固定资产 / 低值易耗明细', caliber: '不计提折旧', source: 'fe_asset_info' },
      { name: 'IT 资产明细表', caliber: '含序列号与配置', source: 'fe_asset_info' },
      { name: '无形资产（软件 / 许可）明细', caliber: '仅台账，不摊销', source: 'fe_asset_info' },
      { name: '资产附件清单', caliber: '按资产汇总附件', source: 'fe_asset_attachment' },
      { name: '标签清单与打印记录', caliber: '含重打留痕', source: 'fe_asset_label' },
      { name: '数量型资产库存表', caliber: '按数量汇总', source: 'fe_asset_info' },
      { name: '资产组 / 批次清单', caliber: '按组汇总', source: 'fe_asset_group' }
    ]
  },
  {
    title: '变动类',
    extra: '单据驱动的增减与流转',
    items: [
      { name: '资产增减变动表', caliber: '按期间 · 期初/增加/减少/期末', source: 'fe_asset_bill' },
      { name: '入库建卡明细', caliber: '按入库单', source: 'fe_asset_bill' },
      { name: '领用 / 退库明细', caliber: '按单据', source: 'fe_asset_bill' },
      { name: '借用 / 归还明细（含逾期）', caliber: '含预计归还与逾期天数', source: 'fe_asset_bill' },
      { name: '调拨明细（跨组织）', caliber: '含调出/调入方', source: 'fe_asset_bill' },
      { name: '信息变更明细（字段级前后值）', caliber: '字段级对比', source: 'fe_asset_bill_item' },
      { name: '报废明细', caliber: '含技术鉴定意见', source: 'fe_asset_bill' },
      { name: '处置明细（含收入与损益）', caliber: '收入 − 费用 − 净值', source: 'fe_asset_bill' },
      { name: '盘盈 / 盘亏明细', caliber: '关联盘点计划', source: 'fe_asset_bill' },
      { name: '冲销单据清单', caliber: '源单据与反向单据', source: 'fe_asset_bill' },
      { name: '在途单据清单（积压分析）', caliber: '审批中 + 已通过未生效', source: 'fe_asset_bill' }
    ]
  },
  {
    title: '财务类',
    extra: '价值、折旧与对账',
    items: [
      { name: '资产价值汇总表', caliber: '按分类 / 组织 / 账套', source: 'fe_asset_info' },
      { name: '折旧明细表', caliber: '期间 × 资产 · 含计算过程', source: 'fe_asset_depreciation' },
      { name: '折旧计提批次记录', caliber: '成功/失败数与耗时', source: 'fe_asset_depreciation_batch' },
      { name: '固定资产增减变动表（三栏）', caliber: '原值 / 累计折旧 / 净值', source: 'fe_asset_depreciation' },
      { name: '折旧结构分析', caliber: '已提足占比 · 净值率', source: 'fe_asset_info' },
      { name: '剩余年限分布', caliber: '<1年 / 1-3年 / 3-5年 / >5年', source: 'fe_asset_info' },
      { name: '暂估未确认清单', caliber: '财务催办用', source: 'fe_asset_info' },
      { name: '已提足折旧清单', caliber: '处置评估用', source: 'fe_asset_info' },
      { name: '价值变动明细', caliber: '增值 / 减值 / 重估 / 处置 / 盘亏', source: 'fe_asset_value_change' },
      { name: '处置与盘亏财务汇总', caliber: '收入、费用、损益', source: 'fe_asset_value_change' },
      { name: '账实对账表', caliber: '账面 vs 盘点实盘 vs 差异', source: 'fe_asset_inventory_result' }
    ]
  },
  {
    title: '运维类',
    extra: '维保、工单、备件与可靠性',
    items: [
      { name: '维保计划与达成表', caliber: '按期完成 / 应完成', source: 'fe_asset_maint_plan' },
      { name: '工单明细表', caliber: '含 SLA 与费用', source: 'fe_asset_work_order' },
      { name: '工单 SLA 达成表', caliber: '响应 / 修复达成率', source: 'fe_asset_work_order' },
      { name: '设备可靠性指标表', caliber: 'MTBF / MTTR / 可用度', source: 'fe_asset_work_order' },
      { name: '维修成本分析', caliber: '按资产 / 分类 / 组织', source: 'fe_asset_work_order' },
      { name: '停机时长分析', caliber: '计划 / 非计划停机', source: 'fe_asset_work_order' },
      { name: '巡检任务与异常', caliber: '异常转工单情况', source: 'fe_asset_inspect_task' },
      { name: '故障码分布与知识库命中', caliber: '按故障码统计', source: 'fe_asset_fault_code' },
      { name: '备件库存表', caliber: '现有 / 预留 / 可用 / 策略', source: 'fe_asset_spare_stock' },
      { name: '备件出入库流水', caliber: '含批次', source: 'fe_asset_spare_txn' },
      { name: '备件 ABC 与呆滞', caliber: '年消耗金额分类', source: 'fe_asset_spare_part' },
      { name: '计量检定台账与到期', caliber: '检定周期与证书', source: 'fe_asset_info' }
    ]
  },
  {
    title: '盘点与合规类',
    extra: '稽核与审计取证',
    items: [
      { name: '盘点计划执行表', caliber: '基线 / 已盘 / 差异', source: 'fe_asset_inventory_plan' },
      { name: '盘点差异明细', caliber: '差异类型与原因', source: 'fe_asset_inventory_result' },
      { name: '差异原因分布', caliber: '帕累托', source: 'fe_asset_inventory_result' },
      { name: '盘点报告', caliber: '自动生成 · 归档后只读', source: 'fe_asset_inventory_plan' },
      { name: '审计轨迹导出', caliber: '按资产 / 按计划', source: 'fe_asset_event' },
      { name: '操作审计日志查询', caliber: '字段级前后值', source: 'fe_asset_audit_log' }
    ]
  }
];

const filteredGroups = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return groups;
  return groups
    .map(g => ({
      ...g,
      items: g.items.filter(i => i.name.toLowerCase().includes(kw) || i.caliber.toLowerCase().includes(kw))
    }))
    .filter(g => g.items.length);
});

const totalReports = computed(() => groups.reduce((s, g) => s + g.items.length, 0));

function exportReport(item: ReportDef): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  message.info(`已提交导出任务：${item.name}（数据源 ${item.source}，按角色脱敏并留痕）`);
}
</script>

<template>
  <AsPage
    title="报表中心"
    desc="每张报表标注口径与数据源；导出按角色脱敏并审计；单次上限 50 万行，超出走分批；报表口径变更需版本化并在表头注明。"
  >
    <template #actions>
      <NInput v-model:value="keyword" size="small" clearable placeholder="搜索报表名称 / 口径" class="report-search" />
    </template>

    <AsBackendPending :keys="['inventoryPlans', 'alerts']" label="报表中心" />

    <div class="kpi-grid">
      <AsKpi
        label="预置报表"
        :value="totalReports"
        sub="5 大类 · 覆盖台账/变动/财务/运维/盘点"
        icon="mdi:file-chart-outline"
        tone="primary"
      />
      <AsKpi
        label="资产原值"
        :value="fmtWan(kpi.originalValue.value)"
        unit="万元"
        :sub="`净值 ${fmtWan(kpi.netValue.value)} 万元`"
        icon="mdi:cash-multiple"
        tone="default"
      />
      <AsKpi
        label="账实一致率"
        :value="fmtPct(kpi.matchRate.value)"
        sub="账实相符 / 盘点基线数"
        icon="mdi:check-circle-outline"
        tone="success"
      />
      <AsKpi
        label="待处理预警"
        :value="kpi.alertPending.value"
        sub="报表与预警同源口径"
        icon="mdi:bell-outline"
        tone="warning"
      />
    </div>

    <div v-if="filteredGroups.length" class="report-grid">
      <AsPanel v-for="g in filteredGroups" :key="g.title" :title="g.title" :extra="`${g.extra} · ${g.items.length} 张`">
        <div class="report-list">
          <div v-for="item in g.items" :key="item.name" class="report-row">
            <span class="report-main">
              <strong>{{ item.name }}</strong>
              <span>{{ item.caliber }} · 数据源 {{ item.source }}</span>
            </span>
            <NButton size="tiny" quaternary type="primary" @click="exportReport(item)">导出</NButton>
          </div>
        </div>
        <NEmpty v-if="!g.items.length" description="没有匹配的报表" size="small" />
      </AsPanel>
    </div>

    <NEmpty v-else description="没有匹配的报表" size="small" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.report-search {
  width: 220px;
}

/* 五大类分组一行两列：同一行面板等高，窄屏自动回落单列 */
.report-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

@media (max-width: 1100px) {
  .report-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.report-list {
  display: flex;
  flex-direction: column;
}

.report-row {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 6px;
  border-bottom: 1px solid var(--line-color);
}

.report-row:last-child {
  border-bottom: 0;
}

.report-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.report-main strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.report-main span {
  font-size: 12px;
  color: var(--text-3);
}
</style>

<script setup lang="ts">
/**
 * 材料/库存管理标签页
 * 功能：材料库存管理页面，包含库存统计、分类树、库存列表等
 */
import { ref, computed, h } from 'vue';
import {
  NCard,
  NButton,
  NIcon,
  NTag,
  NDataTable,
  NSpace,
  NTabs,
  NTabPane,
  NTree,
  NGrid,
  NGi,
  NInput,
  useMessage
} from 'naive-ui';
import {
  CubeOutline,
  TrendingUpOutline,
  ArchiveOutline,
  FileTrayOutline,
  ArrowDownOutline,
  ArrowUpOutline,
  SwapHorizontalOutline,
  AlertCircleOutline,
  CashOutline,
  PricetagsOutline,
  SearchOutline,
  FilterOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { materialStats, inventoryList, materialCategoryTree, productList } from '../mock';

const message = useMessage();

/** AI智能填表标签 */
const aiFillTags = [
  { key: 'inbound', label: '入库单', icon: ArrowDownOutline, color: '#52c41a' },
  { key: 'outbound', label: '出库单', icon: ArrowUpOutline, color: '#f5222d' },
  { key: 'allocation', label: '调拨单', icon: SwapHorizontalOutline, color: '#1890ff' }
];

/** 统计卡片图标映射 */
const statIconMap: Record<string, any> = {
  totalValue: CashOutline,
  totalCost: ArchiveOutline,
  totalItems: CubeOutline,
  totalQty: FileTrayOutline,
  turnoverRate: TrendingUpOutline,
  warningItems: AlertCircleOutline,
  inboundValue: ArrowDownOutline,
  outboundValue: ArrowUpOutline,
  avgPrice: PricetagsOutline,
  allocationCount: SwapHorizontalOutline
};

/** 统计卡片颜色映射 */
const statColorMap: Record<string, string> = {
  totalValue: '#1890ff',
  totalCost: '#722ed1',
  totalItems: '#52c41a',
  totalQty: '#faad14',
  turnoverRate: '#13c2c2',
  warningItems: '#f5222d',
  inboundValue: '#52c41a',
  outboundValue: '#fa8c16',
  avgPrice: '#eb2f96',
  allocationCount: '#2f54eb'
};

/**
 * 格式化金额
 */
function formatAmount(amount: number): string {
  if (amount >= 10000) {
    return (amount / 10000).toFixed(2) + '万';
  }
  return amount.toLocaleString(getLocale());
}

/** 统计卡片数据 */
const statCards = computed(() => {
  return materialStats.map(item => ({
    ...item,
    icon: statIconMap[item.key] || CubeOutline,
    color: statColorMap[item.key] || '#1890ff',
    displayValue: item.unit === '元' ? formatAmount(item.value) : item.value.toLocaleString(getLocale())
  }));
});

/** 子Tab激活项 */
const activeSubTab = ref('inventory');

/** 子Tab配置 */
const subTabOptions = [
  { key: 'inventory', label: '库存查询' },
  { key: 'purchaseReq', label: '采购需求' },
  { key: 'selfPurchase', label: '自购入库' },
  { key: 'returnOrder', label: '退货单' },
  { key: 'pickRecord', label: '领料记录' },
  { key: 'materialReturn', label: '材料退库' },
  { key: 'stockTake', label: '库存盘点' },
  { key: 'materialIn', label: '材料调入' },
  { key: 'materialOut', label: '材料调出' },
  { key: 'surplus', label: '余料处理' }
];

/** 选中的分类节点 */
const selectedKeys = ref<string[]>(['1-1-1']);

/** 搜索关键词 */
const searchKeyword = ref('');

/** 库存列表列定义 */
const inventoryColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '供应方式',
    key: 'supplyType',
    width: 100,
    align: 'center' as const,
    render: () => h(NTag, { type: 'info', size: 'small' }, { default: () => '甲供' })
  },
  {
    title: '仓库',
    key: 'warehouse',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: '材料名称',
    key: 'materialName',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '材料编码',
    key: 'materialCode',
    width: 110,
    ellipsis: { tooltip: true }
  },
  {
    title: '规格型号',
    key: 'spec',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '品牌',
    key: 'brand',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '单位',
    key: 'unit',
    width: 70,
    align: 'center' as const
  },
  {
    title: '库存数量',
    key: 'stockQty',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'font-weight: 500;' }, row.stockQty)
  },
  {
    title: '入库数量',
    key: 'inQty',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #52c41a;' }, row.inQty)
  },
  {
    title: '出库数量',
    key: 'outQty',
    width: 100,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'color: #f5222d;' }, row.outQty)
  },
  {
    title: '库存金额',
    key: 'amount',
    width: 120,
    align: 'right' as const,
    render: (row: any) => h('span', { style: 'font-weight: 500; color: #1890ff;' }, `¥${row.amount.toLocaleString(getLocale())}`)
  }
];

/** 库存列表数据（补充材料名称和品牌） */
const inventoryData = computed(() => {
  return inventoryList.map(item => {
    const product = productList.find(p => p.code === item.materialCode || p.specModel === item.spec);
    return {
      ...item,
      materialName: product?.name || item.category || '未知材料',
      brand: product?.brand || '云链'
    };
  });
});

/** 合计行数据 */
const inventorySummary = computed(() => {
  const totalStockQty = inventoryData.value.reduce((sum, item) => sum + item.stockQty, 0);
  const totalInQty = inventoryData.value.reduce((sum, item) => sum + item.inQty, 0);
  const totalOutQty = inventoryData.value.reduce((sum, item) => sum + item.outQty, 0);
  const totalAmount = inventoryData.value.reduce((sum, item) => sum + item.amount, 0);

  return {
    index: {
      value: h('span', { style: 'font-weight: 600;' }, '合计'),
      colSpan: 8
    },
    stockQty: {
      value: h('span', { style: 'font-weight: 600;' }, totalStockQty)
    },
    inQty: {
      value: h('span', { style: 'font-weight: 600; color: #52c41a;' }, totalInQty)
    },
    outQty: {
      value: h('span', { style: 'font-weight: 600; color: #f5222d;' }, totalOutQty)
    },
    amount: {
      value: h('span', { style: 'font-weight: 600; color: #1890ff;' }, `¥${totalAmount.toLocaleString(getLocale())}`)
    }
  };
});

/** 创建合计行函数 */
function createSummary(pageData: any[]) {
  const totalStockQty = pageData.reduce((sum: number, item: any) => sum + item.stockQty, 0);
  const totalInQty = pageData.reduce((sum: number, item: any) => sum + item.inQty, 0);
  const totalOutQty = pageData.reduce((sum: number, item: any) => sum + item.outQty, 0);
  const totalAmount = pageData.reduce((sum: number, item: any) => sum + item.amount, 0);

  return {
    supplyType: {
      value: h('span', { style: 'font-weight: 600;' }, '合计'),
      colSpan: 7
    },
    unit: {
      value: ''
    },
    stockQty: {
      value: h('span', { style: 'font-weight: 600;' }, totalStockQty)
    },
    inQty: {
      value: h('span', { style: 'font-weight: 600; color: #52c41a;' }, totalInQty)
    },
    outQty: {
      value: h('span', { style: 'font-weight: 600; color: #f5222d;' }, totalOutQty)
    },
    amount: {
      value: h('span', { style: 'font-weight: 600; color: #1890ff;' }, `¥${totalAmount.toLocaleString(getLocale())}`)
    }
  };
}
</script>

<template>
  <div class="material-tab">
    <!-- 顶部AI智能填表标签 -->
    <div class="ai-fill-bar">
      <span class="ai-fill-label">
        <NIcon :component="CubeOutline" size="16" style="color: #1890ff;" aria-hidden="true" />
        AI智能填表
      </span>
      <div class="ai-fill-tags">
        <div
          v-for="tag in aiFillTags"
          :key="tag.key"
          class="ai-fill-tag"
          :style="{ borderColor: tag.color + '40', background: tag.color + '08' }"
        >
          <NIcon :component="tag.icon" :size="14" :style="{ color: tag.color }" aria-hidden="true" />
          <span :style="{ color: tag.color }">{{ tag.label }}</span>
        </div>
      </div>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="stat-card"
      >
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="20" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value" :style="{ color: card.color }">
            {{ card.displayValue }}
            <span class="stat-card-unit">{{ card.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 子Tab导航 -->
    <NCard class="sub-tab-card" content-style="padding: 0;">
      <NTabs v-model:value="activeSubTab" type="line" size="small" class="sub-tabs">
        <NTabPane
          v-for="tab in subTabOptions"
          :key="tab.key"
          :name="tab.key"
          :tab="tab.label"
        >
          <div class="sub-tab-content">
            <!-- 库存查询内容 -->
            <template v-if="tab.key === 'inventory'">
              <div class="inventory-layout">
                <!-- 左侧分类树 -->
                <NCard class="tree-card" content-style="padding: 0;">
                  <template #header>
                    <div class="tree-header">
                      <span class="tree-title">产品分类</span>
                    </div>
                  </template>
                  <div class="tree-search">
                    <NInput
                      v-model:value="searchKeyword"
                      placeholder="搜索分类"
                      size="small"
                      clearable
                    >
                      <template #prefix>
                        <NIcon :component="SearchOutline" size="14" aria-hidden="true" />
                      </template>
                    </NInput>
                  </div>
                  <div class="tree-wrapper">
                    <NTree
                      :data="materialCategoryTree"
                      v-model:selected-keys="selectedKeys"
                      key-field="id"
                      label-field="name"
                      children-field="children"
                      selectable
                      block-line
                      default-expand-all
                    />
                  </div>
                </NCard>

                <!-- 右侧库存列表 -->
                <NCard class="list-card" content-style="padding: 0;">
                  <template #header>
                    <div class="list-header">
                      <div class="list-title">
                        <span>库存列表</span>
                        <NTag type="info" size="small" style="margin-left: 8px;">
                          共 {{ inventoryData.length }} 条
                        </NTag>
                      </div>
                      <NSpace size="small">
                        <NButton size="small" quaternary>
                          <template #icon>
                            <NIcon :component="FilterOutline" aria-hidden="true" />
                          </template>
                          筛选
                        </NButton>
                        <NButton size="small" quaternary>
                          <template #icon>
                            <NIcon :component="SearchOutline" aria-hidden="true" />
                          </template>
                          搜索
                        </NButton>
                      </NSpace>
                    </div>
                  </template>

                  <NDataTable
                    :columns="inventoryColumns"
                    :data="inventoryData"
                    :bordered="false"
                    :single-line="false"
                    size="small"
                    :pagination="{
                      pageSize: 10,
                      showSizePicker: true,
                      pageSizes: [10, 20, 50]
                    }"
                    :summary="createSummary"
                    scroll-x="1300"
                  />
                </NCard>
              </div>
            </template>

            <!-- 其他子Tab占位内容 -->
            <template v-else>
              <div class="empty-tab">
                <NIcon :component="CubeOutline" size="48" style="color: #d9d9d9;" aria-hidden="true" />
                <div class="empty-text">{{ tab.label }}功能开发中...</div>
              </div>
            </template>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.material-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* AI智能填表栏 */
.ai-fill-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
}

.ai-fill-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  flex-shrink: 0;
}

.ai-fill-tags {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.ai-fill-tag {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 16px;
  border: 1px solid;
  font-size: 12px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.ai-fill-tag:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* 统计卡片 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid #e8ecf0;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-card-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-card-content {
  flex: 1;
  min-width: 0;
}

.stat-card-label {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-card-value {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-card-unit {
  font-size: 11px;
  font-weight: normal;
  color: #9ca3af;
  margin-left: 2px;
}

/* 子Tab卡片 */
.sub-tab-card {
  border-radius: 8px;
}

.sub-tabs {
  padding: 0 16px;
}

.sub-tab-content {
  padding: 8px 16px 16px;
}

/* 库存布局 */
.inventory-layout {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 12px;
}

.tree-card {
  border-radius: 8px;
}

.tree-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tree-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

.tree-search {
  padding: 10px 12px;
  border-bottom: 1px solid #f0f0f0;
}

.tree-wrapper {
  padding: 8px;
  max-height: 500px;
  overflow-y: auto;
}

.list-card {
  border-radius: 8px;
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.list-title {
  display: flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

/* 空状态 */
.empty-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
  gap: 12px;
}

.empty-text {
  font-size: 14px;
  color: #9ca3af;
}
</style>

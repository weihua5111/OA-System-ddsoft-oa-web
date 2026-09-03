<script setup lang="ts">
/**
 * 业务预览组件
 * @author chenweihua
 * 功能：预览业务组合器的配置效果，包括主表、副表、字段摘要等
 */
import { ref, watch, computed } from 'vue';
import {
  NModal,
  NCard,
  NTabs,
  NTabPane,
  NGrid,
  NGi,
  NSpace,
  NTag,
  NText,
  NDivider,
  NButton,
  NIcon,
  NEmpty,
  NAlert,
  NDataTable,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 业务名称 */
  businessName?: string;
  /** 业务类型 */
  businessType?: string;
  /** 主表数据 */
  mainTableData?: Record<string, any>;
  /** 副表列表 */
  subTableList?: SubTableData[];
  /** 摘要字段配置 */
  summaryFields?: SummaryField[];
}

interface SubTableData {
  /** 副表ID */
  id: string;
  /** 副表名称 */
  name: string;
  /** 数据 */
  data: Record<string, any>[];
}

interface SummaryField {
  /** 字段ID */
  id: string;
  /** 字段名称 */
  label: string;
  /** 字段值 */
  value: any;
  /** 颜色 */
  color?: string;
  /** 字体大小 */
  fontSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  businessName: '',
  businessType: '',
  mainTableData: () => ({}),
  subTableList: () => [],
  summaryFields: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'close'): void;
}>();

const message = useMessage();
const activeTab = ref('summary');

// 模拟主表数据
const mockMainTableData: Record<string, any> = {
  id: 'biz_001',
  name: '客户管理系统',
  type: 'CRM',
  status: '进行中',
  createTime: '2026-04-01',
  customerName: '深圳市科技有限公司',
  customerType: '重点客户',
  contactPerson: '张三',
  contactPhone: '13800138000',
  address: '深圳市南山区科技园',
  contractAmount: 50000,
  contractStatus: '已签约'
};

// 模拟副表数据
const mockSubTableList: SubTableData[] = [
  {
    id: 'sub_1',
    name: '订单明细',
    data: [
      { id: 'o1', orderNo: 'ORD202604001', product: '产品A', quantity: 100, amount: 10000 },
      { id: 'o2', orderNo: 'ORD202604002', product: '产品B', quantity: 50, amount: 15000 },
      { id: 'o3', orderNo: 'ORD202604003', product: '产品C', quantity: 80, amount: 25000 }
    ]
  },
  {
    id: 'sub_2',
    name: '跟进记录',
    data: [
      { id: 'r1', date: '2026-04-01', content: '初次拜访，沟通合作意向', followUp: '李四' },
      { id: 'r2', date: '2026-04-03', content: '提交产品方案', followUp: '李四' },
      { id: 'r3', date: '2026-04-05', content: '商务谈判完成', followUp: '王五' }
    ]
  }
];

// 模拟摘要字段
const mockSummaryFields: SummaryField[] = [
  { id: 'f1', label: '客户名称', value: '深圳市科技有限公司', color: '#667eea' },
  { id: 'f2', label: '客户类型', value: '重点客户', color: '#18a058' },
  { id: 'f3', label: '联系人', value: '张三', color: '#d46b08' },
  { id: 'f4', label: '联系电话', value: '138****8000', color: '#722ed1' },
  { id: 'f5', label: '合同金额', value: '¥50,000', color: '#eb5757' }
];

// 副表列配置
const getSubTableColumns = (data: Record<string, any>[]): DataTableColumns<Record<string, any>> => {
  if (data.length === 0) return [];
  
  const firstRow = data[0];
  const columns: DataTableColumns<Record<string, any>> = Object.keys(firstRow).map(key => ({
    title: key,
    key: key,
    width: 120,
    ellipsis: { tooltip: true }
  }));
  
  return columns;
};

// 当前展示的主表数据
const displayMainData = computed(() => {
  return Object.keys(props.mainTableData).length > 0 
    ? props.mainTableData 
    : mockMainTableData;
});

// 当前展示的副表列表
const displaySubTableList = computed(() => {
  return props.subTableList.length > 0 
    ? props.subTableList 
    : mockSubTableList;
});

// 当前展示的摘要字段
const displaySummaryFields = computed(() => {
  return props.summaryFields.length > 0 
    ? props.summaryFields 
    : mockSummaryFields;
});

// 摘要预览HTML
const summaryPreviewHtml = computed(() => {
  return displaySummaryFields.value
    .map(field => `<span style="color: ${field.color || '#333'}; font-weight: 500;">${field.label}：${field.value}</span>`)
    .join('&nbsp;&nbsp;&nbsp;&nbsp;');
});

// 关闭预览
function handleClose() {
  emit('update:visible', false);
  emit('close');
}

// 监听visible变化
watch(() => props.visible, (val) => {
  if (val) {
    activeTab.value = 'summary';
  }
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="业务预览"
    :style="{ width: '1000px', maxHeight: '80vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val) => emit('update:visible', val)"
  >
    <template #header-extra>
      <NSpace :size="12">
        <NTag :type="businessType === 'CRM' ? 'success' : 'info'">
          {{ businessType || '业务' }}
        </NTag>
        <NTag type="warning">预览模式</NTag>
      </NSpace>
    </template>

    <NSpace vertical :size="12" style="width: 100%">
      <!-- 预览说明 -->
      <NAlert type="info" :show-icon="false">
        <template #header>预览说明</template>
        <NText depth="3">
          此预览展示业务的配置效果，包括字段摘要、主表数据、副表明细等。实际数据以业务运行时为准。
        </NText>
      </NAlert>

      <!-- 字段摘要 -->
      <NCard title="字段摘要预览" size="small">
        <template #header-extra>
          <NTag type="success">{{ displaySummaryFields.length }} 个字段</NTag>
        </template>
        <div class="summary-preview">
          <NTag
            v-for="field in displaySummaryFields"
            :key="field.id"
            :color="{ color: '#f5f5f5', textColor: field.color || '#333', borderColor: field.color || '#d9d9d9' }"
            size="large"
          >
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-ant-design-field-string-outlined" /></NIcon>
            </template>
            {{ field.label }}：{{ field.value }}
          </NTag>
        </div>
      </NCard>

      <!-- 主表和副表Tab -->
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- 主表 -->
        <NTabPane name="main" tab="主表">
          <NCard size="small">
            <template #header-extra>
              <NSpace>
                <NTag type="info">主表</NTag>
                <NText depth="3">{{ Object.keys(displayMainData).length }} 个字段</NText>
              </NSpace>
            </template>
            
            <NGrid :cols="3" :x-gap="16" :y-gap="12">
              <NGi v-for="(value, key) in displayMainData" :key="key">
                <div class="field-item">
                  <NText depth="3" class="field-label">{{ key }}</NText>
                  <NText strong class="field-value">{{ value || '-' }}</NText>
                </div>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 副表 -->
        <NTabPane
          v-for="subTable in displaySubTableList"
          :key="subTable.id"
          :name="subTable.id"
          :tab="subTable.name"
        >
          <NCard size="small">
            <template #header-extra>
              <NSpace>
                <NTag type="info">{{ subTable.name }}</NTag>
                <NText depth="3">{{ subTable.data.length }} 条记录</NText>
              </NSpace>
            </template>
            
            <NDataTable
              :columns="getSubTableColumns(subTable.data)"
              :data="subTable.data"
              :pagination="{ pageSize: 5 }"
              :row-key="(row: Record<string, any>) => row.id"
              size="small"
              bordered
            />
          </NCard>
        </NTabPane>
      </NTabs>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭预览</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.summary-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 8px 0;
}

.field-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 12px;
}

.field-value {
  font-size: 14px;
}
</style>

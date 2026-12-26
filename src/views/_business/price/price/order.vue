<script setup lang="ts">
import type { UploadFileInfo } from 'naive-ui';

import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NBadge,
  NButton,
  NCard,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NInputNumber,
  NModal,
  NPagination,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  deleteOrder as apiDeleteOrder,
  payOrder as apiPayOrder,
  approveRefund,
  fetchOrderList,
  fetchPriceLog,
  refundOrder,
  settlementPay,
  updateOrderPrice,
  writeOffOrder
} from '@/service/api/modules/product';
import { ACCESS_TOKEN } from '@/store/mutation-types';
import { getLocale } from '@/utils/format';
import type { OrderItem } from '@/types/api/product';
import PriceLogModal from './PriceLogModal.vue';
import { getSessionToken } from '@/utils/auth/tokenStore';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 搜索条件
const searchOrderId = ref('');
const searchPriceName = ref('');
const searchCreateBy = ref('');
const dateRange = ref<[number, number] | null>(null);
const activeTab = ref('0');
const pageNo = ref(1);
const pageSize = ref(20);
const totalCount = ref(0);
const loading = ref(false);
const tableData = ref<OrderItem[]>([]);
const tableHeight = ref(600);
const selectedRows = ref<OrderItem[]>([]);

// 统计
const stats = reactive({ total: 0, pending: 0, paid: 0, refunded: 0 });

// 合并结算
const settlementAmount = computed(() => {
  return selectedRows.value.reduce((sum, row) => sum + (Number(row.amountMoney) || 0), 0).toFixed(2);
});

// 支付相关
const payModalVisible = ref(false);
const payType = ref(0);
const paymentAmount = ref('');
const paymentData = ref<any>({});
const currentPayOrderId = ref('');

// 核销/退款
const writeOffModalVisible = ref(false);
const writeOffTitle = ref('');
const writeOffForm = reactive({ illustrate: '', type: 1 });
const currentWriteOffRow = ref<OrderItem | null>(null);

// 修改价格
const priceModalVisible = ref(false);
const priceForm = reactive({ amountMoney: 0, illustrate: '' });
const currentPriceRow = ref<OrderItem | null>(null);
const fileList = ref<any[]>([]);

const uploadHeaders = { userAccessToken: getSessionToken() };

onMounted(() => {
  tableHeight.value = window.innerHeight - 420;
  loadData();
});

const loadData = async () => {
  loading.value = true;
  try {
    const params: any = {
      state: activeTab.value === 'null' ? undefined : Number(activeTab.value),
      pageNum: pageNo.value,
      pageSize: pageSize.value,
      delSign: activeTab.value === 'null' ? 2 : 0
    };
    if (searchOrderId.value) params.orderId = searchOrderId.value;
    if (searchPriceName.value) params.priceName = searchPriceName.value;
    if (searchCreateBy.value) params.createBy = searchCreateBy.value;
    if (dateRange.value) {
      params.startTime = new Date(dateRange.value[0]).toLocaleDateString(getLocale());
      params.endTime = new Date(dateRange.value[1]).toLocaleDateString(getLocale());
    }

    const res = await fetchOrderList(params);
    if (res) {
      // data 为 { data; totalCount } 泛型联合，运行时 flat 解包后为数组；边界断言保持原赋值路径
      tableData.value = (res.data || []) as unknown as OrderItem[];
      // totalCount/allCount 历史从响应顶层读取（flat 信封下可能为 undefined，属存量缺陷，保持原访问路径）
      const legacyPage = res as unknown as { totalCount?: number; allCount?: number };
      totalCount.value = legacyPage.totalCount || 0;
      if (activeTab.value === '0') {
        stats.pending = legacyPage.allCount || 0;
      }
    }
  } catch {
    message.error('加载订单列表失败');
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pageNo.value = 1;
  loadData();
};

const handleTabChange = () => {
  pageNo.value = 1;
  selectedRows.value = [];
  loadData();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadData();
};

const handlePageSizeChange = (size: number) => {
  pageSize.value = size;
  pageNo.value = 1;
  loadData();
};

const handleCheckboxChange = () => {
  const grid = window.document.querySelector('.vxe-table') as any;
  if (grid && grid.__vxeExternal) {
    selectedRows.value = grid.__vxeExternal.getCheckboxRecords?.() || [];
  }
};

const canEditRow = (row: OrderItem) => {
  return (row.isorderUser || row.isoPerateUser) && row.delSign === 0 && row.state !== 1;
};

const formatDate = (date: string) => {
  if (!date) return '';
  return date.replace('T', ' ').substring(0, 19);
};

const mergeRowMethod = ({ rowIndex }: any) => {
  // 可按 orderId 分组合并逻辑（暂不实现）
};

/** 订单行历史字段（OrderItem 类型未声明但后端列表可能返回） */
type OrderRowExtra = OrderItem & { specifications?: string; productId?: string | number };

const handleEditNumber = async (row: OrderItem) => {
  try {
    // 页面实际提交字段多于服务端声明的 updateOrderPrice 入参，按运行时载荷整体边界收敛
    await updateOrderPrice({
      orderId: row.orderId!,
      priceId: row.priceId!,
      specifications: (row as OrderRowExtra).specifications || '',
      number: row.number!,
      remark: row.remark || ''
    } as unknown as Parameters<typeof updateOrderPrice>[0]);
    message.success('数量修改成功');
  } catch {
    message.error('修改失败');
  }
};

const handleEditRemark = async (row: OrderItem) => {
  try {
    await updateOrderPrice({
      orderId: row.orderId!,
      remark: row.remark || ''
    } as unknown as Parameters<typeof updateOrderPrice>[0]);
    message.success('备注修改成功');
  } catch {
    message.error('修改失败');
  }
};

// 合并结算
const openSettlementModal = () => {
  if (selectedRows.value.length === 0) {
    message.warning('请选择要结算的订单');
    return;
  }
  const orderIds = selectedRows.value.map(r => r.orderId).join(',');
  payType.value = 0;
  paymentAmount.value = settlementAmount.value;
  currentPayOrderId.value = orderIds;
  payModalVisible.value = true;
};

// 支付
const openPayModal = (row: OrderItem) => {
  payType.value = 0;
  paymentAmount.value = String(row.amountMoney || 0);
  currentPayOrderId.value = row.orderId!;
  payModalVisible.value = true;
};

const submitPay = async () => {
  try {
    await apiPayOrder(currentPayOrderId.value, payType.value);
    message.success('支付处理成功');
    payModalVisible.value = false;
    loadData();
  } catch {
    message.error('支付处理失败');
  }
};

// 核销/反核销
const openWriteOffModal = (row: OrderItem, type: number) => {
  currentWriteOffRow.value = row;
  writeOffForm.type = type;
  writeOffForm.illustrate = '';
  fileList.value = [];
  writeOffTitle.value = type === 1 ? '核销确认' : '反核销确认';
  writeOffModalVisible.value = true;
};

const submitWriteOff = async () => {
  if (!writeOffForm.illustrate) {
    return message.warning('请输入说明');
  }
  if (writeOffForm.type !== 3 && fileList.value.length === 0) {
    return message.warning('请上传凭据');
  }
  submitting.value = true;
  try {
    const filePaths = fileList.value.map(f => f.url || f.response?.data?.url).filter(Boolean);
    if (writeOffForm.type === 1 || writeOffForm.type === 2) {
      await writeOffOrder({
        orderId: currentWriteOffRow.value!.orderId!,
        illustrate: writeOffForm.illustrate,
        type: writeOffForm.type,
        filePath: JSON.stringify(filePaths)
      });
    } else if (writeOffForm.type === 3) {
      await refundOrder({
        orderId: currentWriteOffRow.value!.orderId!,
        illustrate: writeOffForm.illustrate,
        filePath: JSON.stringify(filePaths)
      });
    }
    message.success(`${writeOffTitle.value}成功`);
    writeOffModalVisible.value = false;
    loadData();
  } catch {
    message.error('操作失败');
  } finally {
    submitting.value = false;
  }
};

// 申请退款
const openRefundModal = (row: OrderItem) => {
  openWriteOffModal(row, 3);
  writeOffTitle.value = '退款说明';
};

// 同意退款
const openApproveRefundModal = (row: OrderItem) => {
  dialog.warning({
    title: '同意退款',
    content: `确定要对订单 ${row.orderId} 同意退款吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await approveRefund({ orderId: row.orderId!, illustrate: '同意退款' });
        message.success('退款处理成功');
        loadData();
      } catch {
        message.error('操作失败');
      }
    }
  });
};

// 修改价格
const openPriceModal = (row: OrderItem) => {
  if (!row.isoPerateUser && !row.iswriteoffUser) return;
  currentPriceRow.value = row;
  priceForm.amountMoney = Number(row.amountMoney) || 0;
  priceForm.illustrate = '';
  fileList.value = [];
  priceModalVisible.value = true;
};

const submitPriceChange = async () => {
  if (!priceForm.illustrate) return message.warning('请输入事由');
  if (fileList.value.length === 0) return message.warning('请上传附件');
  submitting.value = true;
  try {
    const filePaths = fileList.value.map(f => f.url || f.response?.data?.url).filter(Boolean);
    await updateOrderPrice({
      orderId: currentPriceRow.value!.orderId!,
      amountMoney: priceForm.amountMoney,
      illustrate: priceForm.illustrate,
      filePath: JSON.stringify(filePaths)
    });
    message.success('价格修改成功');
    priceModalVisible.value = false;
    loadData();
  } catch {
    message.error('修改失败');
  } finally {
    submitting.value = false;
  }
};

// 删除订单
const deleteOrder = (row: OrderItem) => {
  dialog.warning({
    title: '删除订单',
    content: `确定要删除订单 ${row.orderId} 吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await apiDeleteOrder(row.orderId!);
        message.success('删除成功');
        loadData();
      } catch {
        message.error('删除失败');
      }
    }
  });
};

// 查看商品
const goToGoods = (row: OrderItem) => {
  router.push(`/price/detail/${row.priceId}`);
};

// 查看产品
const viewProducts = (row: OrderItem) => {
  router.push({
    path: '/price/trading',
    query: { productId: (row as OrderRowExtra).productId, orderId: row.orderId }
  });
};

// 打印
const printTable = () => {
  window.print();
};

// 导出
const exportTable = () => {
  const headers = ['订单号', '商品', '产品', '版本', '数量', '下单人', '下单时间', '金额', '状态', '支付方式'];
  const rows = tableData.value.map(row => [
    row.orderId || '',
    row.priceName || '',
    row.productName || '',
    row.versionName || '',
    row.number || 1,
    row.createBy || '',
    formatDate(row.createDate || ''),
    row.amountMoney || 0,
    row.state === 0 ? '待支付' : row.state === 1 ? '已支付' : '已退款',
    row.payType === 0 ? '微信' : row.payType === 1 ? '支付宝' : '线下支付'
  ]);
  const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `订单列表_${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

const submitting = ref(false);
</script>

<template>
  <div class="order-list-container">
    <!-- 搜索区域 -->
    <div class="search-area">
      <NInputGroup>
        <NInput v-model:value="searchOrderId" placeholder="订单号..." clearable style="width: 200px" />
        <NInput v-model:value="searchPriceName" placeholder="商品名称..." clearable style="width: 160px" />
        <NInput v-model:value="searchCreateBy" placeholder="下单人..." clearable style="width: 140px" />
        <NDatePicker v-model:value="dateRange" type="daterange" clearable style="width: 260px" />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true"><SearchIcon /></NIcon>
          </template>
          搜索
        </NButton>
      </NInputGroup>
    </div>

    <!-- 统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stat-cards">
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="32" color="#18a058" aria-hidden="true"><DocumentTextIcon /></NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.total }}</div>
              <div class="stat-label">全部订单</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="32" color="#f0a020" aria-hidden="true"><TimeIcon /></NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.pending }}</div>
              <div class="stat-label">待支付</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="32" color="#00d300" aria-hidden="true"><CheckmarkCircleIcon /></NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.paid }}</div>
              <div class="stat-label">已支付</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="32" color="#d03050" aria-hidden="true"><CardIcon /></NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.refunded }}</div>
              <div class="stat-label">已退款</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 订单表格 -->
    <NCard class="table-card">
      <template #header-extra>
        <NSpace>
          <NButton size="small" @click="printTable">打印</NButton>
          <NButton size="small" @click="exportTable">导出</NButton>
        </NSpace>
      </template>

      <!-- Tab切换 -->
      <NTabs v-model:value="activeTab" type="line" style="margin-bottom: 12px" @update:value="handleTabChange">
        <NTabPane name="0">
          <template #tab>
            待支付
            <NBadge :value="stats.pending" :show="stats.pending > 0" type="warning" />
          </template>
        </NTabPane>
        <NTabPane name="1" tab="已支付" />
        <NTabPane name="null" tab="全部" />
      </NTabs>

      <!-- 合并结算工具栏（待支付Tab下显示） -->
      <div v-if="activeTab === '0'" class="settlement-bar">
        <NSpace>
          <span class="settlement-tip">
            已选
            <span style="color: #f0a020; font-weight: 600">{{ selectedRows.length }}</span>
            条
          </span>
          <span class="settlement-amount">
            应付金额：
            <span style="color: #d03050; font-weight: 700; font-size: 16px">{{ settlementAmount }}元</span>
          </span>
          <NButton type="primary" size="small" :disabled="selectedRows.length === 0" @click="openSettlementModal">
            合并结算
          </NButton>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <VxeTable
        ref="xGridRef"
        border
        resizable
        show-overflow
        :data="tableData"
        :column-config="{ resizable: true }"
        :scroll-y="{ enabled: false }"
        :height="tableHeight"
        :loading="loading"
        :checkbox="activeTab === '0'"
        :span-method="mergeRowMethod"
        @checkbox-change="handleCheckboxChange"
        @checkbox-all="handleCheckboxChange"
      >
        <VxeColumn type="seq" width="50" />
        <VxeColumn field="orderId" title="订单号" width="220" />
        <VxeColumn field="priceName" title="商品信息" width="400" show-overflow>
          <template #default="{ row }">
            <NA @click="goToGoods(row)">
              <span>{{ row.priceName || '-' }}、</span>
              <span>{{ row.productName || '-' }}、</span>
              <span>{{ row.versionName || '-' }}、</span>
              <span>{{ row.specificationsContent || '-' }}</span>
            </NA>
          </template>
        </VxeColumn>
        <VxeColumn field="number" title="数量" width="80">
          <template #default="{ row }">
            <NInputNumber
              v-if="canEditRow(row)"
              v-model:value="row.number"
              :min="1"
              size="small"
              style="width: 60px"
              @blur="handleEditNumber(row)"
            />
            <span v-else>{{ row.number }}</span>
          </template>
        </VxeColumn>
        <VxeColumn field="createBy" title="下单人" width="100" />
        <VxeColumn field="createDate" title="下单时间" width="170">
          <template #default="{ row }">
            {{ formatDate(row.createDate) }}
          </template>
        </VxeColumn>
        <VxeColumn field="amountMoney" title="金额" width="120">
          <template #default="{ row }">
            <span
              v-if="row.state !== 3 && row.delSign === 0"
              :style="{ color: row.state === 1 ? '#00d300' : '#d03050', fontWeight: 700 }"
              @dblclick="openPriceModal(row)"
            >
              {{ row.amountMoney }}
            </span>
            <span v-else>{{ row.amountMoney }}</span>
          </template>
        </VxeColumn>
        <VxeColumn field="remark" title="备注" width="160">
          <template #default="{ row }">
            <NInput
              v-if="canEditRow(row)"
              v-model:value="row.remark"
              size="small"
              placeholder="点击编辑"
              @blur="handleEditRemark(row)"
            />
            <span v-else>{{ row.remark || '-' }}</span>
          </template>
        </VxeColumn>
        <VxeColumn field="state" title="状态" width="100">
          <template #default="{ row }">
            <NTag v-if="row.state === 0" type="warning" size="small">待支付</NTag>
            <NTag v-else-if="row.state === 1" type="success" size="small">已支付</NTag>
            <NTag v-else-if="row.state === 3" type="error" size="small">已退款</NTag>
          </template>
        </VxeColumn>
        <VxeColumn field="payType" title="支付方式" width="120">
          <template #default="{ row }">
            <span v-if="row.payType === 0">微信</span>
            <span v-else-if="row.payType === 1">支付宝</span>
            <span v-else-if="row.payType === 2">线下支付</span>
            <span v-else>-</span>
          </template>
        </VxeColumn>
        <VxeColumn field="actions" title="操作" width="280" show-overflow>
          <template #default="{ row }">
            <NSpace>
              <!-- 待支付订单操作 -->
              <template v-if="row.delSign === 0">
                <NButton v-if="row.payButton" size="tiny" type="primary" @click="openPayModal(row)">支付</NButton>
                <NButton v-if="row.writeoffButton" size="tiny" @click="openWriteOffModal(row, 1)">核销</NButton>
                <NButton v-if="row.isrequestRefundButton" size="tiny" type="warning" @click="openRefundModal(row)">
                  申请退款
                </NButton>
                <NButton v-if="canEditRow(row)" size="tiny" type="error" @click="deleteOrder(row)">删除</NButton>
                <NButton v-if="row.state === 1" size="tiny" @click="viewProducts(row)">查看产品</NButton>
                <!-- 已支付订单操作 -->
                <NButton v-if="row.fanWriteoffButton" size="tiny" @click="openWriteOffModal(row, 2)">反核销</NButton>
                <NButton v-if="row.okRefundButton" size="tiny" type="success" @click="openApproveRefundModal(row)">
                  同意退款
                </NButton>
              </template>
              <span v-else style="color: #999">已删除</span>
            </NSpace>
          </template>
        </VxeColumn>
      </VxeTable>

      <!-- 分页 -->
      <div class="pagination-wrapper">
        <NPagination
          v-model:page="pageNo"
          :page-size="pageSize"
          :page-sizes="[10, 20, 50]"
          :item-count="totalCount"
          show-size-changer
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <!-- 支付弹窗 -->
    <NModal v-model:show="payModalVisible" preset="card" title="订单支付" style="width: 520px" :mask-closable="false">
      <NSpace vertical>
        <NText>
          需要支付总计：
          <span style="color: #d03050; font-size: 18px; font-weight: 700">{{ paymentAmount }}元</span>
        </NText>
        <NDivider />
        <NText strong>选择支付方式：</NText>
        <NSpace>
          <NButton
            :type="payType === 0 ? 'primary' : 'default'"
            :style="payType === 0 ? { background: '#00c740', borderColor: '#00c740' } : {}"
            @click="payType = 0"
          >
            微信支付
          </NButton>
          <NButton
            :type="payType === 1 ? 'primary' : 'default'"
            :style="payType === 1 ? { background: '#1684fc', borderColor: '#1684fc' } : {}"
            @click="payType = 1"
          >
            支付宝支付
          </NButton>
          <NButton
            :type="payType === 2 ? 'primary' : 'default'"
            :style="payType === 2 ? { background: '#333', borderColor: '#333' } : {}"
            @click="payType = 2"
          >
            在线转账
          </NButton>
        </NSpace>
        <!-- 微信/支付宝二维码 -->
        <div v-if="payType !== 2" style="text-align: center; padding: 20px">
          <div id="qrcode" ref="qrcodeRef"></div>
        </div>
        <!-- 转账信息 -->
        <div v-else style="padding: 12px; background: #f9f9f9; border-radius: 8px">
          <NText>对公账户信息</NText>
          <NDescriptions :column="1" style="margin-top: 8px">
            <NDescriptionsItem label="开户行">{{ paymentData.bank || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="户名">{{ paymentData.accountName || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="账号">{{ paymentData.accountNumber || '-' }}</NDescriptionsItem>
          </NDescriptions>
          <NText type="error" style="margin-top: 8px; display: block">
            转账成功后请将回单发送至：{{ paymentData.mailbox || '-' }}
          </NText>
        </div>
      </NSpace>
      <template #footer>
        <NButton @click="payModalVisible = false">关闭</NButton>
      </template>
    </NModal>

    <!-- 核销/退款弹窗 -->
    <NModal
      v-model:show="writeOffModalVisible"
      preset="card"
      :title="writeOffTitle"
      style="width: 520px"
      :mask-closable="false"
    >
      <NForm :model="writeOffForm" label-placement="top">
        <NFormItem label="说明">
          <NInput v-model:value="writeOffForm.illustrate" type="textarea" :rows="4" placeholder="请输入说明" />
        </NFormItem>
        <NFormItem label="上传凭据">
          <NUpload
            v-model:file-list="fileList"
            action="/api/fe/FileUploadServer/uploadFile"
            :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
            :headers="uploadHeaders"
            :data="{ direName: 'order' }"
            :max="5"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NButton @click="writeOffModalVisible = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submitWriteOff">确定</NButton>
      </template>
    </NModal>

    <!-- 修改价格弹窗 -->
    <NModal v-model:show="priceModalVisible" preset="card" title="修改价格" style="width: 480px" :mask-closable="false">
      <NForm :model="priceForm" label-placement="top">
        <NFormItem label="价格">
          <NInputNumber v-model:value="priceForm.amountMoney" :min="0" :precision="2" style="width: 100%" />
        </NFormItem>
        <NFormItem label="事由">
          <NInput v-model:value="priceForm.illustrate" type="textarea" :rows="3" placeholder="请输入修改价格事由" />
        </NFormItem>
        <NFormItem label="上传附件">
          <NUpload
            v-model:file-list="fileList"
            action="/api/fe/FileUploadServer/uploadFile"
            :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
            :headers="uploadHeaders"
            :data="{ direName: 'order' }"
            :max="3"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NButton @click="priceModalVisible = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submitPriceChange">确定修改</NButton>
      </template>
    </NModal>

    <!-- 价格日志 -->
    <PriceLogModal ref="priceLogRef" />
  </div>
</template>

<style scoped>
.order-list-container {
  padding: 20px;
  max-width: 1600px;
  margin: 0 auto;
}

.search-area {
  background: rgb(var(--container-bg-color));
  padding: 16px 20px;
  border-radius: 8px;
  margin-bottom: 16px;
  display: flex;
  gap: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.stat-cards {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 8px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: var(--text-2);
  margin-top: 4px;
}

.table-card {
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.settlement-bar {
  background: #fff8e6;
  padding: 8px 16px;
  border-radius: 6px;
  margin-bottom: 12px;
  border: 1px solid #ffe58f;
}

.settlement-tip {
  color: var(--text-2);
  font-size: 14px;
}

.settlement-amount {
  color: var(--text-2);
  font-size: 14px;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>

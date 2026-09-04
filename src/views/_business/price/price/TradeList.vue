<script setup lang="ts">
import { ref, reactive, h } from 'vue';
import { NCard, NDataTable, NButton, NSpace, NTag, NSelect, NInput, NForm, NFormItem, useMessage } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';


import { fetchGetTradeList } from '@/service/api/price';
import { useDict } from '@/hooks/business/dict';
import { $t } from '@/locales';

defineOptions({
  name: 'TradeList'
});

useDict('pay_type');

interface TradeRecord {
  id: string;
  payOrder: string;
  orderId: string;
  amountMoney: number;
  createBy: string;
  createById: string;
  createDate: string;
  payType: number;
  remark: string;
}

const message = useMessage();

const searchParams = reactive({
  payOrder: '',
  orderId: '',
  createBy: ''
});

const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    fetchData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    fetchData();
  }
});

const loading = ref(false);
const data = ref<TradeRecord[]>([]);
const total = ref(0);

const columns: DataTableColumns<TradeRecord> = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: $t('page.price.tradeNo'),
    key: 'payOrder',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.price.orderNo'),
    key: 'orderId',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.price.amount'),
    key: 'amountMoney',
    width: 120,
    align: 'right'
  },
  {
    title: $t('page.price.user'),
    key: 'createBy',
    width: 120
  },
  {
    title: $t('page.price.tradeTime'),
    key: 'createDate',
    width: 180
  },
  {
    title: $t('page.price.payMethod'),
    key: 'payType',
    width: 120,
    render(row) {
      const options: Record<number, { type: 'success' | 'warning' | 'info'; label: string }> = {
        0: { type: 'success', label: $t('page.price.wechatPay') },
        1: { type: 'warning', label: $t('page.price.alipay') },
        2: { type: 'info', label: $t('page.price.offlinePay') }
      };
      const option = options[row.payType] || { type: 'info', label: $t('common.unknown') };
      return h(NTag, { type: option.type }, () => option.label);
    }
  },
  {
    title: $t('page.price.remark'),
    key: 'remark',
    ellipsis: { tooltip: true }
  }
];

async function fetchData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page as number,
      pageSize: pagination.pageSize as number,
      payOrder: searchParams.payOrder || undefined,
      orderId: searchParams.orderId || undefined,
      createBy: searchParams.createBy || undefined
    };
    const res = await fetchGetTradeList(params);
    if (res.data) {
      data.value = res.data.records || [];
      total.value = res.data.total || 0;
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function handleReset() {
  searchParams.payOrder = '';
  searchParams.orderId = '';
  searchParams.createBy = '';
  handleSearch();
}

function handlePrint() {
  window.print();
}

// Initial load
fetchData();
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden">
    <NCard :title="$t('page.price.tradeList')" :bordered="false" size="small">
      <template #header-extra>
        <NSpace>
          <NButton size="small" @click="handlePrint">
            <template #icon>
              <icon-material-symbols:print-outline />
            </template>
            {{ $t('common.print') }}
          </NButton>
        </NSpace>
      </template>

      <NForm inline label-placement="left" class="mb-16px">
        <NFormItem :label="$t('page.price.tradeNo')">
          <NInput
            v-model:value="searchParams.payOrder"
            :placeholder="$t('page.price.tradeNoPlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem :label="$t('page.price.orderNo')">
          <NInput
            v-model:value="searchParams.orderId"
            :placeholder="$t('page.price.orderNoPlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem :label="$t('page.price.user')">
          <NInput
            v-model:value="searchParams.createBy"
            :placeholder="$t('page.price.userPlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">{{ $t('common.search') }}</NButton>
            <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
          </NSpace>
        </NFormItem>
      </NForm>

      <NDataTable
        :columns="columns"
        :data="data"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: TradeRecord) => row.id"
        :scroll-x="1000"
        class="sm:h-full"
      />
    </NCard>
  </div>
</template>

<style scoped></style>

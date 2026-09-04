<script setup lang="ts">
import { ref, reactive, h } from 'vue';
import { NCard, NDataTable, NButton, NSpace, NTag, NInput, NForm, NFormItem, useMessage } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';


import { fetchGetProductsTradingList } from '@/service/api/price';
import { $t } from '@/locales';

defineOptions({
  name: 'ProductsTrading'
});

interface TradingRecord {
  id: string;
  productName: string;
  versionName: string;
  specificationsContent: string;
  createBy: string;
  createById: string;
  orderId: string;
  title: string;
  content: string;
  files: { name: string; url: string }[];
  createDate: string;
}

const message = useMessage();

const searchParams = reactive({
  orderId: '',
  createBy: '',
  productName: '',
  versionName: ''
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
const data = ref<TradingRecord[]>([]);
const total = ref(0);

function renderFiles(row: TradingRecord) {
  const count = row.files?.length || 0;
  return count > 0 ? h(NTag, { type: 'info' }, () => count) : '-';
}

const columns: DataTableColumns<TradingRecord> = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: $t('page.price.product'),
    key: 'productName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.price.version'),
    key: 'versionName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.price.specifications'),
    key: 'specificationsContent',
    width: 250,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.price.purchaser'),
    key: 'createBy',
    width: 120
  },
  {
    title: $t('page.price.orderNo'),
    key: 'orderId',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.price.title'),
    key: 'title',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.price.content'),
    key: 'content',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.price.files'),
    key: 'files',
    width: 120,
    render: renderFiles
  },
  {
    title: $t('page.price.tradeTime'),
    key: 'createDate',
    width: 180
  }
];

async function fetchData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page as number,
      pageSize: pagination.pageSize as number,
      orderId: searchParams.orderId || undefined,
      createBy: searchParams.createBy || undefined,
      productName: searchParams.productName || undefined,
      versionName: searchParams.versionName || undefined
    };
    const res = await fetchGetProductsTradingList(params);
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
  searchParams.orderId = '';
  searchParams.createBy = '';
  searchParams.productName = '';
  searchParams.versionName = '';
  handleSearch();
}

function handlePrint() {
  window.print();
}

function downloadFile(file: { name: string; url: string }) {
  const link = document.createElement('a');
  link.href = file.url;
  link.download = file.name;
  link.click();
}

// Initial load
fetchData();
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden">
    <NCard :title="$t('page.price.productsTrading')" :bordered="false" size="small">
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
        <NFormItem :label="$t('page.price.orderNo')">
          <NInput
            v-model:value="searchParams.orderId"
            :placeholder="$t('page.price.orderNoPlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem :label="$t('page.price.purchaser')">
          <NInput
            v-model:value="searchParams.createBy"
            :placeholder="$t('page.price.purchaserPlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem :label="$t('page.price.product')">
          <NInput
            v-model:value="searchParams.productName"
            :placeholder="$t('page.price.productPlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem :label="$t('page.price.version')">
          <NInput
            v-model:value="searchParams.versionName"
            :placeholder="$t('page.price.versionPlaceholder')"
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
        :row-key="(row: TradingRecord) => row.id"
        :scroll-x="1200"
        class="sm:h-full"
      />
    </NCard>
  </div>
</template>

<style scoped></style>

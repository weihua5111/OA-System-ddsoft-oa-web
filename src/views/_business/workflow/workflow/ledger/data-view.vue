<script setup lang="ts">
/**
 * 台账数据查看页面
 * 对应j前端 LedgerDataView.vue
 */
import { defineOptions } from 'vue';
import { useRoute } from 'vue-router';
import { reactive, ref, computed, onMounted } from 'vue';
import { NCard, NDataTable, NButton, NInput, NSpace, NSpin, NEmpty, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import { getLocale } from '@/utils/format';
import { $t } from '@/locales';
import { fetchLedgerData, fetchLedgerConfig, fetchExportLedger } from '@/service/api/workflow';
import type { LedgerConfig, LedgerDataResp } from '@/service/api/workflow/types';

defineOptions({ name: 'WorkflowLedgerDataView' });

const route = useRoute();
const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const ledgerUrl = computed(() => route.params.ledgerUrl as string);

// 配置
const config = ref<LedgerConfig | null>(null);

// 数据
const tableData = ref<any[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  }
});
const total = ref(0);

// 搜索
const searchKeyword = ref('');

// ==================== 计算属性 ====================
const columns = computed<DataTableColumns<any>>(() => {
  if (!config.value?.columns?.length) return [];
  return config.value.columns.map(col => ({
    title: col.name,
    key: col.field,
    width: col.width || 150,
    sortable: col.sortable,
    ellipsis: { tooltip: true }
  }));
});

// ==================== 方法 ====================

/** 加载配置 */
async function loadConfig() {
  if (!ledgerUrl.value) return;
  try {
    const res = await fetchLedgerConfig(ledgerUrl.value);
    config.value = res.data;
  } catch {
    // 忽略错误
  }
}

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchLedgerData({
      ledgerUrl: ledgerUrl.value,
      searchParams: { keyword: searchKeyword.value },
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    });
    tableData.value = res.data?.list || [];
    total.value = res.data?.total || 0;
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** 导出 */
async function handleExport() {
  if (!ledgerUrl.value) {
    message.warning('台账URL无效');
    return;
  }
  try {
    loading.value = true;
    const blob = await fetchExportLedger({
      ledgerUrl: ledgerUrl.value,
      exportAll: true
    });

    if (!blob) {
      message.error('导出失败，无返回数据');
      return;
    }

    // 生成文件名
    const fileName = `${config.value?.name || '台账数据'}_${new Date().toLocaleDateString(getLocale()).replace(/\//g, '-')}.xlsx`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success($t('common.success'));
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

onMounted(() => {
  loadConfig();
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <div class="p-4">
      <NCard :bordered="false">
        <template #header>
          <div class="flex items-center justify-between">
            <span class="font-medium">{{ config?.name || $t('workflow.ledger.dataView') }}</span>
            <NSpace>
              <NInput
                v-model:value="searchKeyword"
                placeholder="搜索"
                clearable
                style="width: 200px"
                @keyup.enter="handleSearch"
              />
              <NButton type="primary" @click="handleSearch">{{ $t('common.search') }}</NButton>
              <NButton @click="handleExport">{{ $t('workflow.ledger.export') }}</NButton>
            </NSpace>
          </div>
        </template>

        <NDataTable
          v-model:loading="loading"
          :columns="columns"
          :data="tableData"
          :pagination="pagination"
          :row-key="(row: any, index: number) => index"
          :scroll-x="(columns.length || 1) * 150"
          striped
        />

        <NEmpty v-if="!loading && tableData.length === 0" :description="$t('workflow.noData')" class="mt-8" />
      </NCard>
    </div>
  </NSpin>
</template>

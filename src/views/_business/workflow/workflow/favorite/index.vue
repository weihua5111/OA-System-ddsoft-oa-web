<script setup lang="ts">
/**
 * 收藏列表 - 收藏的流程实例列表页面
 * 对应j前端 favorite 页面
 *
 * 功能:
 * 1. 收藏的流程实例列表
 * 2. 取消收藏
 * 3. 搜索过滤
 * 4. 查看流程详情
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import type { VNode } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NEmpty, NInput, NPopconfirm, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchCancelFavorite, fetchFavoriteList } from '@/service/api/workflow';
import type { FlowInstance } from '@/service/api/workflow/types';
import { $t } from '@/locales';

defineOptions({ name: 'WorkflowFavoriteIndex' });

const router = useRouter();
const message = useMessage();

// 状态
const loading = ref(false);
const tableData = ref<FlowInstance[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});
const total = ref(0);

// 搜索
const searchKeyword = ref('');

// 表格列定义
const columns = computed<DataTableColumns<FlowInstance>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: $t('workflow.processName'),
    key: 'definitionName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.form.title'),
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '流水号',
    key: 'businessKey',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.starter'),
    key: 'starterName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('common.createTime'),
    key: 'startTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.step.name'),
    key: 'currentStepName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.processStatus'),
    key: 'status',
    width: 100,
    render: row => {
      const statusMap: Record<string, { type: 'success' | 'warning' | 'error' | 'info' | 'default'; label: string }> = {
        running: { type: 'success', label: $t('workflow.status.running') },
        pending: { type: 'warning', label: $t('workflow.status.pending') },
        completed: { type: 'info', label: $t('workflow.status.completed') },
        cancelled: { type: 'default', label: $t('workflow.status.cancelled') }
      };
      const config = statusMap[row.status] || statusMap.running;
      return h(NTag, { type: config.type, size: 'small' }, () => config.label);
    }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];

      // 查看
      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            onClick: () => handleView(row)
          },
          () => $t('workflow.view')
        )
      );

      // 取消收藏
      buttons.push(
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleCancelFavorite(row)
          },
          {
            trigger: () =>
              h(NButton, { size: 'small', type: 'error', quaternary: true }, () =>
                h('span', {}, [h('span', { class: 'i-material-symbols:star-outline' }), ' 取消'])
              ),
            default: () => '确认取消收藏该流程？'
          }
        )
      );

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
]);

// 方法

/** 加载收藏列表 */
async function loadData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchKeyword.value || undefined
    };

    const res = await fetchFavoriteList(params);
    // 服务层 T 为 { data: PageResp } 嵌套结构，兼容 transform 已解包成 PageResp 的情况
    const payload = res.data as unknown as
      | { list?: FlowInstance[]; total?: number; data?: { list?: FlowInstance[]; total?: number } }
      | null;
    const page = payload?.data ?? payload;
    tableData.value = page?.list ?? [];
    total.value = page?.total ?? 0;
  } catch {
    message.error('加载收藏列表失败');
  } finally {
    loading.value = false;
  }
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 重置 */
function handleReset() {
  searchKeyword.value = '';
  pagination.page = 1;
  loadData();
}

/** 查看详情 */
function handleView(row: FlowInstance) {
  router.push({
    path: '/workflow/form',
    query: {
      instanceId: row.id,
      view: 'true'
    }
  });
}

/** 取消收藏 */
async function handleCancelFavorite(row: FlowInstance) {
  try {
    await fetchCancelFavorite({ instanceId: row.id });
    message.success('已取消收藏');
    loadData();
  } catch {
    message.error('取消收藏失败');
  }
}

/** 刷新 */
function handleRefresh() {
  loadData();
}

// 生命周期
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="h-full">
    <NCard :bordered="false" class="h-full">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-base font-medium">{{ $t('workflow.favorite.title') }}</span>
          <NSpace>
            <NButton @click="handleRefresh">
              <template #icon>
                <Icon icon="material-symbols:refresh" aria-hidden="true" />
              </template>
              {{ $t('common.refresh') }}
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 搜索栏 -->
      <div class="mb-4 flex flex-wrap gap-3">
        <NInput
          v-model:value="searchKeyword"
          :placeholder="$t('workflow.searchPlaceholder')"
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <Icon icon="material-symbols:search" aria-hidden="true" />
          </template>
        </NInput>

        <NSpace>
          <NButton type="primary" @click="handleSearch">
            {{ $t('common.search') }}
          </NButton>
          <NButton @click="handleReset">
            {{ $t('common.reset') }}
          </NButton>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <NDataTable
        v-model:loading="loading"
        :columns="columns"
        :data="tableData"
        :pagination="pagination"
        :row-key="(row: FlowInstance) => row.id"
        :scroll-x="1200"
        striped
      />

      <NEmpty v-if="!loading && tableData.length === 0" :description="$t('workflow.noData')" class="mt-8">
        <template #icon>
          <Icon icon="material-symbols:star-outline" class="text-4xl text-gray-400" aria-hidden="true" />
        </template>
      </NEmpty>
    </NCard>
  </div>
</template>

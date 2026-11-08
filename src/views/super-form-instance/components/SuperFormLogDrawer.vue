<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单实例的「操作日志」抽屉
 * <p>
 * 打开时拉第一页；翻页/改页容量再拉。列全部取后端下发的中文名（actionName / targetTypeName），
 * 前端不再自己翻译，避免与后端口径不一致。
 */
import { computed, h, ref, watch } from 'vue';
import { NDataTable, NDrawer, NDrawerContent, NEllipsis, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchSuperFormLogs } from '@/service/api/superFormCollab';
import type { SuperFormLog } from '@/service/api/superFormCollab';

const props = defineProps<{
  /** 抽屉显隐 */
  show: boolean;
  /** 实例 ID */
  instanceId: string;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

defineOptions({ name: 'SuperFormLogDrawer' });

const message = useMessage();

const loading = ref(false);
const rows = ref<SuperFormLog[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);

async function loadLogs() {
  if (!props.instanceId) return;
  loading.value = true;
  try {
    const { data, error } = await fetchSuperFormLogs(props.instanceId, {
      pageNum: pageNum.value,
      pageSize: pageSize.value
    });
    if (error) {
      message.error(error.message || '操作日志加载失败');
      return;
    }
    rows.value = data?.rows ?? [];
    total.value = data?.total ?? 0;
  } catch {
    // 业务失败会被请求封装 re-throw，落到这里
    message.error('操作日志加载失败');
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  value => {
    if (value) {
      pageNum.value = 1;
      loadLogs();
    }
  }
);

function handleUpdateShow(value: boolean) {
  emit('update:show', value);
}

function handlePageChange(page: number) {
  pageNum.value = page;
  loadLogs();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  loadLogs();
}

const columns = computed<DataTableColumns<SuperFormLog>>(() => [
  { title: '时间', key: 'createTime', width: 170 },
  { title: '操作类型', key: 'actionName', width: 100 },
  { title: '对象类型', key: 'targetTypeName', width: 100 },
  { title: '对象名称', key: 'targetName', width: 160 },
  { title: '操作人', key: 'operatorName', width: 100 },
  {
    title: '详情',
    key: 'detail',
    minWidth: 200,
    // 20261108-chenweihua：详情可能很长，用 NEllipsis 截断 + tooltip 展示全文
    render: row =>
      h(NEllipsis, { tooltip: { trigger: 'hover' }, style: 'max-width: 100%' }, { default: () => row.detail || '-' })
  }
]);
</script>

<template>
  <NDrawer placement="right" :width="720" :show="show" @update:show="handleUpdateShow">
    <NDrawerContent title="操作日志" closable>
      <NDataTable
        :columns="columns"
        :data="rows"
        :row-key="row => row.id"
        :loading="loading"
        :pagination="{
          page: pageNum,
          pageSize,
          itemCount: total,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
        :scroll-x="900"
        remote
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </NDrawerContent>
  </NDrawer>
</template>

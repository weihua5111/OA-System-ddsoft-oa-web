<script setup lang="ts">
/**
 * 通知消息列表页面
 * 显示用户的各类通知消息：待办通知、催办通知、抄送通知等
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import type { VNode } from 'vue';
import { useRouter } from 'vue-router';
import { NBadge, NButton, NCard, NDataTable, NEmpty, NSpace, NSpin, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchCCNotifications,
  fetchDeleteNotification,
  fetchMarkAsRead,
  fetchTodoNotifications,
  fetchUrgeNotifications
} from '@/service/api/workflow';
import type { FlowTask } from '@/service/api/workflow/types';
import { $t } from '@/locales';

defineOptions({ name: 'WorkflowNotificationIndex' });

const router = useRouter();
const message = useMessage();

// 状态
const activeTab = ref<string>('todo');
const loading = ref(false);
const tableData = ref<FlowTask[]>([]);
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

// 统计数量
const notificationCounts = ref({
  todoCount: 0,
  urgeCount: 0,
  ccCount: 0
});

// 表格列定义
const columns = computed<DataTableColumns<FlowTask>>(() => [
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
    title: $t('workflow.step.name'),
    key: 'stepName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.starter'),
    key: 'starterName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('common.createTime'),
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.urgency.level'),
    key: 'urgency',
    width: 100,
    render: row => {
      const urgencyMap: Record<string, { type: 'default' | 'warning' | 'error'; label: string }> = {
        general: { type: 'default', label: '普通' },
        urgent: { type: 'warning', label: '紧急' },
        very_urgent: { type: 'error', label: '非常紧急' }
      };
      const config = urgencyMap[row.urgency] || urgencyMap.general;
      return h(NTag, { type: config.type, size: 'small' }, () => config.label);
    }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: row => {
      const buttons: VNode[] = [];

      // 处理按钮
      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            onClick: () => handleTask(row)
          },
          () => '处理'
        )
      );

      // 标记已读
      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            onClick: () => handleMarkAsRead(row)
          },
          () => '已读'
        )
      );

      // 删除
      buttons.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'error',
            quaternary: true,
            onClick: () => handleDelete(row)
          },
          () => '删除'
        )
      );

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
]);

// 方法

/** 兼容服务层嵌套 R 与 transform 解包后的分页对象，取 total */
function pickNotificationTotal(res: { data?: unknown } | null | undefined): number {
  const data = res?.data as { total?: number; data?: { total?: number } } | null | undefined;
  return Number(data?.total ?? data?.data?.total ?? 0);
}

/** 加载统计数量 */
async function loadCounts() {
  try {
    const [todoRes, urgeRes, ccRes] = await Promise.all([
      fetchTodoNotifications({ pageNum: 1, pageSize: 1 }),
      fetchUrgeNotifications({ pageNum: 1, pageSize: 1 }),
      fetchCCNotifications({ pageNum: 1, pageSize: 1 })
    ]);

    notificationCounts.value = {
      todoCount: pickNotificationTotal(todoRes),
      urgeCount: pickNotificationTotal(urgeRes),
      ccCount: pickNotificationTotal(ccRes)
    };
  } catch {
    notificationCounts.value = {
      todoCount: 0,
      urgeCount: 0,
      ccCount: 0
    };
  }
}

/** 加载通知列表 */
async function loadData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    };

    let res: any;
    switch (activeTab.value) {
      case 'todo':
        res = await fetchTodoNotifications(params);
        break;
      case 'urge':
        res = await fetchUrgeNotifications(params);
        break;
      case 'cc':
        res = await fetchCCNotifications(params);
        break;
      default:
        res = { data: { list: [], total: 0 } };
    }

    tableData.value = res.data?.list || [];
    total.value = res.data?.total || 0;
  } catch {
    message.error('加载通知列表失败');
  } finally {
    loading.value = false;
  }
}

/** Tab切换 */
function handleTabChange(key: string) {
  activeTab.value = key;
  pagination.page = 1;
  loadData();
}

/** 处理任务 */
function handleTask(row: FlowTask) {
  router.push({
    path: '/workflow/form',
    query: {
      taskId: row.id,
      instanceId: row.instanceId,
      stepId: row.stepId
    }
  });
}

/** 标记已读 */
async function handleMarkAsRead(row: FlowTask) {
  try {
    await fetchMarkAsRead({ notificationId: row.id });
    message.success('已标记为已读');
    loadData();
    loadCounts();
  } catch {
    message.error('操作失败');
  }
}

/** 删除通知 */
async function handleDelete(row: FlowTask) {
  try {
    await fetchDeleteNotification({ notificationId: row.id });
    message.success('删除成功');
    loadData();
    loadCounts();
  } catch {
    message.error('删除失败');
  }
}

/** 全部标记已读 */
async function handleMarkAllAsRead() {
  try {
    for (const item of tableData.value) {
      await fetchMarkAsRead({ notificationId: item.id });
    }
    message.success('全部已标记为已读');
    loadData();
    loadCounts();
  } catch {
    message.error('操作失败');
  }
}

/** 刷新 */
function handleRefresh() {
  loadData();
  loadCounts();
}

// 生命周期
onMounted(() => {
  loadCounts();
  loadData();
});
</script>

<template>
  <div class="h-full">
    <NCard :bordered="false" class="h-full">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-base font-medium">通知消息</span>
          <NSpace>
            <NButton size="small" @click="handleMarkAllAsRead">全部标记已读</NButton>
            <NButton size="small" @click="handleRefresh">
              <template #icon>
                <Icon icon="material-symbols:refresh" aria-hidden="true" />
              </template>
              {{ $t('common.refresh') }}
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- Tab切换 -->
      <NTabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
        <NTabPane
          name="todo"
          :tab="
            () =>
              h('span', { class: 'flex items-center gap-1' }, [
                h('span', '待办通知'),
                h(NBadge, { value: notificationCounts.todoCount, max: 99, type: 'error' })
              ])
          "
        />
        <NTabPane
          name="urge"
          :tab="
            () =>
              h('span', { class: 'flex items-center gap-1' }, [
                h('span', '催办通知'),
                h(NBadge, { value: notificationCounts.urgeCount, max: 99, type: 'warning' })
              ])
          "
        />
        <NTabPane
          name="cc"
          :tab="
            () =>
              h('span', { class: 'flex items-center gap-1' }, [
                h('span', '抄送通知'),
                h(NBadge, { value: notificationCounts.ccCount, max: 99, type: 'info' })
              ])
          "
        />
      </NTabs>

      <!-- 数据表格 -->
      <NDataTable
        v-model:loading="loading"
        :columns="columns"
        :data="tableData"
        :pagination="pagination"
        :row-key="(row: FlowTask) => row.id"
        :scroll-x="1200"
        striped
        class="mt-4"
      />

      <NEmpty v-if="!loading && tableData.length === 0" description="暂无通知消息" class="mt-8" />
    </NCard>
  </div>
</template>

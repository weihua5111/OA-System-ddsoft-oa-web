<script setup lang="ts">
/**
 * 服务专题列表页面 - ServiceList.vue
 * @author chenweihua
 */
import { h, onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NIcon, NModal, NPagination, NSpace, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { deleteService, fetchServiceList, fetchServiceStat } from '@/service/api/modules/service';
import type { ServiceSpecialDTO } from './types';
// 20261025-chenweihua-Docker 部署实测：原先写作 './serviceDetail.vue' / './addService.vue'，
// 与磁盘实际文件名（ServiceDetail.vue / AddService.vue）大小写不一致 —— Windows 能编，Linux 不能。
import ServiceDetail from './ServiceDetail.vue';
import AddService from './AddService.vue';

defineOptions({
  name: 'ServiceList'
});

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const dataList = ref<ServiceSpecialDTO[]>([]);
const total = ref(0);
const pagination = ref<PaginationProps>({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  onUpdatePage: (page: number) => {
    pagination.value.page = page;
    loadData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.value.pageSize = pageSize;
    pagination.value.page = 1;
    loadData();
  }
});

const detailVisible = ref(false);
const addVisible = ref(false);
const currentId = ref<string | number | undefined>();
const statCount = ref(0);

const columns: DataTableColumns<ServiceSpecialDTO> = [
  {
    title: '名称',
    key: 'comprehensiveName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '栏目',
    key: 'comprehensiveColumnName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'comprehensiveTypeName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建人',
    key: 'createName',
    width: 120
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 180
  },
  {
    title: '路由',
    key: 'router',
    width: 300,
    ellipsis: { tooltip: true },
    render(row) {
      const url = `${window.location.host}/serviceDetail?id=${row.id}`;
      return h(
        'span',
        {
          style: { color: '#1890ff', cursor: 'pointer' },
          onClick: () => copyToClipboard(url)
        },
        url
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            ghost: true,
            onClick: () => viewDetail(row.id)
          },
          { default: () => '查看' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'warning',
            ghost: true,
            onClick: () => handleEdit(row.id)
          },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          {
            size: 'small',
            type: 'error',
            ghost: true,
            onClick: () => handleDelete(row.id as number)
          },
          { default: () => '删除' }
        )
      ]);
    }
  }
];

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchServiceList({
      pageNo: pagination.value.page,
      pageSize: pagination.value.pageSize
    });
    if (res.data) {
      dataList.value = res.data.rows || [];
      total.value = res.data.total || 0;
    }
  } catch (error) {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

async function loadStat() {
  try {
    const res = await fetchServiceStat();
    statCount.value = res.data || 0;
  } catch (error) {
    console.error('Failed to load stat', error);
  }
}

function copyToClipboard(text: string) {
  navigator.clipboard
    .writeText(text)
    .then(() => {
      message.success('复制成功');
    })
    .catch(() => {
      message.error('复制失败');
    });
}

function viewDetail(id: string | number | undefined) {
  if (!id) return;
  currentId.value = id;
  detailVisible.value = true;
}

function handleAdd() {
  currentId.value = undefined;
  addVisible.value = true;
}

function handleEdit(id: string | number | undefined) {
  if (!id) return;
  currentId.value = id;
  addVisible.value = true;
}

function handleDelete(id: number) {
  dialog.warning({
    title: '确认删除',
    content: '确定要删除该服务专题吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteService(id);
        message.success('删除成功');
        loadData();
        loadStat();
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

function handleRefresh() {
  loadData();
  loadStat();
}

onMounted(() => {
  loadData();
  loadStat();
});
</script>

<template>
  <div class="service-list-container">
    <NCard title="服务专题管理" :bordered="false" class="service-card">
      <template #header-extra>
        <NSpace>
          <NTag type="info">共 {{ statCount }} 个专题</NTag>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
            </template>
            新建
          </NButton>
        </NSpace>
      </template>

      <NDataTable
        :columns="columns"
        :data="dataList"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: ServiceSpecialDTO) => row.id"
        striped
      />

      <div class="pagination-wrapper">
        <NPagination
          v-model:page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[10, 20, 30, 50]"
          :item-count="total"
          show-size-picker
          show-quick-jumper
          @update:page="
            (page: number) => {
              pagination.page = page;
              loadData();
            }
          "
          @update:page-size="
            (pageSize: number) => {
              pagination.pageSize = pageSize;
              loadData();
            }
          "
        />
      </div>
    </NCard>

    <NModal
      v-model:show="detailVisible"
      preset="card"
      title="服务专题详情"
      style="width: 90%; max-width: 1400px"
      :mask-closable="false"
    >
      <ServiceDetail v-if="detailVisible" :id="currentId" @close="detailVisible = false" />
    </NModal>

    <NModal
      v-model:show="addVisible"
      preset="card"
      :title="currentId ? '编辑服务专题' : '新建服务专题'"
      style="width: 90%; max-width: 1400px"
      :mask-closable="false"
    >
      <AddService v-if="addVisible" :id="currentId" @close="addVisible = false" @success="handleRefresh" />
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.service-list-container {
  padding: 16px;
  height: 100%;
}

.service-card {
  height: 100%;

  :deep(.n-card__content) {
    height: calc(100% - 60px);
    display: flex;
    flex-direction: column;
  }
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>

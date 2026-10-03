<script setup lang="ts">
/**
 * 面板设置列表组件
 * j前端参考: 旧tr/src/views/panelSettings/settingList.vue
 */
import { h, onMounted, reactive, ref } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NPopconfirm, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import {
  PANEL_TYPE_MAP,
  type PanelSetting,
  type PanelSettingQuery,
  deleteSetting,
  getSettingList
} from '@/service/api/panelSettings';
import AddSetting from './AddSetting.vue';

const message = useMessage();

const loading = ref(false);
const data = ref<PanelSetting[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0
});

const showAddModal = ref(false);
const currentRecord = ref<PanelSetting | null>(null);

const columns: DataTableColumns<PanelSetting> = [
  {
    title: '名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'type',
    width: 140,
    align: 'center',
    render: row => {
      const typeName = PANEL_TYPE_MAP[row.type as keyof typeof PANEL_TYPE_MAP] || row.type;
      return h(NTag, { size: 'small', type: 'info' }, { default: () => typeName });
    }
  },
  {
    title: '新建人',
    key: 'userName',
    width: 120,
    align: 'center'
  },
  {
    title: '新建时间',
    key: 'createDate',
    width: 180,
    align: 'center'
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    align: 'center',
    render: row => {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => openEditModal(row)
              },
              {
                default: () => '编辑'
              }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'error',
                text: true
              },
              {
                default: () =>
                  h(
                    NPopconfirm,
                    {
                      onPositiveClick: () => handleDelete(row.id)
                    },
                    {
                      trigger: () => h('span', { style: { color: '#d03050', cursor: 'pointer' } }, '删除'),
                      default: () => '确定要删除吗？'
                    }
                  )
              }
            )
          ]
        }
      );
    }
  }
];

async function loadData() {
  loading.value = true;
  try {
    const params: PanelSettingQuery = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };

    const res = await getSettingList(params);
    if (res.code === 0) {
      data.value = res.data || [];
      pagination.itemCount = res.totalCount || 0;
    } else {
      message.error(res.msg || '加载数据失败');
    }
  } catch (error) {
    console.error('Load settings error:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

function openAddModal() {
  currentRecord.value = null;
  showAddModal.value = true;
}

function openEditModal(record: PanelSetting) {
  currentRecord.value = record;
  showAddModal.value = true;
}

async function handleDelete(id: string) {
  try {
    const res = await deleteSetting(id);
    if (res.code === 0) {
      message.success('删除成功');
      loadData();
    } else {
      message.error(res.msg || '删除失败');
    }
  } catch (error) {
    console.error('Delete setting error:', error);
    message.error('删除失败');
  }
}

function handleSuccess() {
  showAddModal.value = false;
  loadData();
  message.success(currentRecord.value ? '更新成功' : '创建成功');
}

function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadData();
}

onMounted(() => {
  loadData();
});

defineExpose({
  loadData,
  openAddModal
});
</script>

<template>
  <div class="setting-list">
    <NCard :bordered="false" class="table-card">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && data.length === 0" description="暂无数据">
          <template #extra>
            <NButton type="primary" size="small" @click="openAddModal">
              <template #icon>
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </template>
              创建第一个面板
            </NButton>
          </template>
        </NEmpty>
        <NDataTable
          v-else
          :columns="columns"
          :data="data"
          :row-key="(row: PanelSetting) => row.id"
          :pagination="{
            page: pagination.page,
            pageSize: pagination.pageSize,
            pageSizes: [10, 20, 50],
            showSizePicker: true,
            showQuickJumper: true,
            itemCount: pagination.itemCount
          }"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </NSpin>
    </NCard>

    <AddSetting v-model:show="showAddModal" :record="currentRecord" @success="handleSuccess" />
  </div>
</template>

<style scoped>
.setting-list {
  min-height: 400px;
}

.table-card {
  border-radius: 8px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>

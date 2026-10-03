<script setup lang="ts">
/**
 * 首页模板列表页面
 * @description 管理系统首页模板，支持查看、编辑、删除、权限设置
 */
import { h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useI18n } from 'vue-i18n';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import { delHomePanel, getHomePanelList, saveHomePanel } from '@/service/api/homePanel';
import type { HomePanel, SavePanelRequest } from '@/service/api/homePanel';

const { t } = useI18n();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 列表数据
const loading = ref(false);
const tableData = ref<HomePanel[]>([]);

// 表格列定义
const columns: DataTableColumns<HomePanel> = [
  {
    title: () => t('page.paneltable.id'),
    key: 'id',
    width: 80
  },
  {
    title: () => t('page.paneltable.panelCode'),
    key: 'panelCode',
    width: 120
  },
  {
    title: () => t('page.paneltable.panelName'),
    key: 'panelName',
    ellipsis: { tooltip: true }
  },
  {
    title: () => t('page.paneltable.isDefault'),
    key: 'isDefault',
    width: 100,
    render(row) {
      return h(
        NTag,
        { type: row.isDefault === '1' ? 'success' : 'default', size: 'small' },
        { default: () => (row.isDefault === '1' ? t('page.paneltable.yes') : t('page.paneltable.no')) }
      );
    }
  },
  {
    title: () => t('page.paneltable.createTime'),
    key: 'createTime',
    width: 180
  },
  {
    title: () => t('page.paneltable.actions'),
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const buttons: ReturnType<typeof h>[] = [
        h(
          NButton,
          {
            size: 'small',
            quaternary: true,
            type: 'info',
            onClick: () => handleView(row)
          },
          { default: () => t('page.paneltable.view') }
        )
      ];
      if (row.id !== 1) {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDelete(row)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    quaternary: true,
                    type: 'error'
                  },
                  { default: () => t('page.paneltable.delete') }
                ),
              positiveText: t('common.confirm'),
              negativeText: t('common.cancel'),
              message: () => `${t('page.paneltable.confirmDelete')} "${row.panelName}"`
            }
          )
        );
      }
      return h(NSpace, { size: 'small' }, { default: () => buttons });
    }
  }
];

// 刷新列表
async function loadData() {
  loading.value = true;
  try {
    const res = await getHomePanelList();
    if (res?.data) {
      tableData.value = res.data;
    }
  } catch (error) {
    console.error('Failed to load panel list:', error);
    message.error('Failed to load panel list');
  } finally {
    loading.value = false;
  }
}

// 查看模板
function handleView(row: HomePanel) {
  router.push({
    name: 'project_project_grid-design',
    query: { panelId: row.panelCode, panelName: row.panelName }
  });
}

// 删除模板
function handleDelete(row: HomePanel) {
  if (row.id === 1) {
    message.warning(t('page.paneltable.cannotDeleteDefault'));
    return;
  }
  dialog.warning({
    title: t('common.delete'),
    content: `${t('common.confirmDelete')} "${row.panelName}"?`,
    positiveText: t('common.confirm'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await delHomePanel(row.id);
        message.success(t('page.paneltable.deleteSuccess'));
        loadData();
      } catch (error) {
        console.error('Delete failed:', error);
        message.error(t('page.paneltable.deleteFailed'));
      }
    }
  });
}

// 新建模板弹窗
const modalVisible = ref(false);
const modalLoading = ref(false);
const modalTitle = ref('');
const formData = ref<SavePanelRequest>({
  panelCode: '',
  panelName: '',
  panelConfig: '',
  isDefault: '0',
  remark: ''
});

function openAddModal() {
  modalTitle.value = t('page.paneltable.newPanel');
  formData.value = {
    panelCode: `panel_${Date.now()}`,
    panelName: '',
    panelConfig: getDefaultPanelConfig(),
    isDefault: '0',
    remark: ''
  };
  modalVisible.value = true;
}

function getDefaultPanelConfig(): string {
  return JSON.stringify([
    { i: '0', x: 0, y: 0, w: 9, h: 4, name: 'backlog', label: t('page.paneltable.backlog') },
    { i: '1', x: 9, y: 0, w: 3, h: 7, name: 'checkingIn', label: t('page.paneltable.checkIn') },
    { i: '2', x: 0, y: 4, w: 9, h: 12, name: 'businessPanel', label: t('page.paneltable.business') },
    { i: '3', x: 0, y: 16, w: 6, h: 10, name: 'taskPanel', label: t('page.paneltable.tasks') },
    { i: '4', x: 6, y: 16, w: 3, h: 10, name: 'comment', label: t('page.paneltable.comments') },
    { i: '5', x: 9, y: 7, w: 3, h: 11, name: 'newsPanel', label: t('page.paneltable.news') },
    { i: '6', x: 9, y: 18, w: 3, h: 10, name: 'rankingList', label: t('page.paneltable.ranking') },
    { i: '7', x: 0, y: 26, w: 9, h: 9, name: 'conferencePlanel', label: t('page.paneltable.meeting') },
    { i: '8', x: 0, y: 35, w: 6, h: 10, name: 'slideshow', label: t('page.paneltable.slideshow') },
    { i: '9', x: 6, y: 35, w: 3, h: 10, name: 'fliePanel', label: t('page.paneltable.files') },
    { i: '10', x: 9, y: 35, w: 3, h: 10, name: 'QuickApplication', label: t('page.paneltable.quickApp') }
  ]);
}

async function handleSubmit() {
  if (!formData.value.panelCode.trim()) {
    message.warning(`${t('page.paneltable.panelCode')} ${t('common.pleaseCheckValue')}`);
    return;
  }
  if (!formData.value.panelName.trim()) {
    message.warning(t('page.paneltable.panelNameRequired'));
    return;
  }
  modalLoading.value = true;
  try {
    await saveHomePanel(formData.value);
    message.success(t('page.paneltable.savedSuccess'));
    modalVisible.value = false;
    loadData();
  } catch (error) {
    console.error('Save failed:', error);
    message.error(t('page.paneltable.saveFailed'));
  } finally {
    modalLoading.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="panel-table-container">
    <!-- 顶部操作栏 -->
    <NCard :bordered="false" class="header-card">
      <div class="header-actions">
        <NSpace>
          <NButton type="primary" @click="openAddModal">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            {{ t('page.paneltable.newPanel') }}
          </NButton>
          <NButton @click="loadData">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
            </template>
            {{ t('page.paneltable.refresh') }}
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 数据表格 -->
    <NCard :bordered="false" class="table-card">
      <NDataTable
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :bordered="false"
        :row-key="(row: HomePanel) => row.id"
      />
    </NCard>

    <!-- 新建模板弹窗 -->
    <NModal v-model:show="modalVisible" preset="card" :title="modalTitle" style="width: 500px" :bordered="false">
      <NForm label-placement="left" label-width="120">
        <NFormItem :label="t('page.paneltable.panelCode')" required>
          <NInput v-model:value="formData.panelCode" :placeholder="t('page.paneltable.panelCode')" />
        </NFormItem>
        <NFormItem :label="t('page.paneltable.panelName')" required>
          <NInput v-model:value="formData.panelName" :placeholder="t('page.paneltable.panelName')" />
        </NFormItem>
        <NFormItem :label="t('page.paneltable.setAsDefault')">
          <NSpace>
            <NRadioGroup v-model:value="formData.isDefault">
              <NRadio value="1">{{ t('page.paneltable.yes') }}</NRadio>
              <NRadio value="0">{{ t('page.paneltable.no') }}</NRadio>
            </NRadioGroup>
          </NSpace>
        </NFormItem>
        <NFormItem :label="t('page.paneltable.remark')">
          <NInput
            v-model:value="formData.remark"
            type="textarea"
            :placeholder="t('page.paneltable.enterRemark')"
            :rows="2"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">{{ t('page.paneltable.cancel') }}</NButton>
          <NButton type="primary" :loading="modalLoading" @click="handleSubmit">
            {{ t('page.paneltable.save') }}
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.panel-table-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.header-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.header-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
}

.table-card {
  border-radius: 8px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>

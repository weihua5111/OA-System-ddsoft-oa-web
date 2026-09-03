<script setup lang="ts">
/**
 * 应用分配页面
 * @description 管理快捷应用的分配，支持为不同用户群体分配不同的快捷应用
 */
import { defineOptions } from 'vue';
import { ref, onMounted, h } from 'vue';
import {
  NCard,
  NDataTable,
  NButton,
  NSpace,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NSwitch,
  NSelect,
  NPopconfirm,
  NTag,
  NSpin,
  NEmpty,
  useMessage,
  NAvatar,
  type DataTableColumns
} from 'naive-ui';
import { $t } from '@/locales';
import {
  fetchMyQuickApps,
  fetchSaveQuickApp,
  fetchApplicationList,
  fetchAppGroupTree,
  type QuickApp,
  type Application,
  type AppGroup
} from '@/service/api/freeflow';

defineOptions({ name: 'FreeFlowAppAllocation' });

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const submitting = ref(false);
const modalVisible = ref(false);
const appSelectorVisible = ref(false);

/** 表格数据 */
const tableData = ref<QuickApp[]>([]);

/** 表格列定义 */
const columns: DataTableColumns<QuickApp> = [
  {
    title: '序号',
    key: 'index',
    width: 70,
    render: (_row, index) => index + 1
  },
  {
    title: '名称',
    key: 'title',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '包含应用',
    key: 'appList',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (row) => {
      if (!row.appList) return '-';
      try {
        const apps = JSON.parse(row.appList) as Application[];
        return apps.map((a) => a.appName).join(', ') || '-';
      } catch {
        return '-';
      }
    }
  },
  {
    title: '图片',
    key: 'img',
    width: 80,
    render: (row) => {
      if (!row.img) return '-';
      return h(NAvatar, {
        src: row.img.startsWith('http') ? row.img : `/api${row.img}`,
        size: 'small'
      });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) =>
      h(NSwitch, {
        value: row.status !== '0',
        onUpdateValue: () => toggleStatus(row)
      })
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: (row) =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'primary', onClick: () => openEdit(row) }, () => '编辑'),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row.id!)
          },
          {
            trigger: () =>
              h(NButton, { size: 'small', type: 'error' }, () => '删除'),
            default: () => '确定删除该快捷应用？'
          }
        )
      ])
  }
];

/** 编辑表单数据 */
const editForm = ref({
  id: '',
  title: '',
  img: '',
  appList: [] as string[],
  status: '1'
});

/** 应用列表（用于选择） */
const allAppList = ref<Application[]>([]);

/** 分类列表 */
const groupList = ref<AppGroup[]>([]);

// ==================== 方法 ====================

/**
 * 加载快捷应用列表
 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchMyQuickApps();
    tableData.value = res.data || [];
  } catch {
    message.error('加载快捷应用列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载所有应用（用于选择）
 */
async function loadAllApps() {
  try {
    const res = await fetchApplicationList({ pageNo: 1, pageSize: 999 });
    allAppList.value = res.data || [];
  } catch {
    console.error('加载应用列表失败');
  }
}

/**
 * 加载分类列表
 */
async function loadGroupTree() {
  try {
    const res = await fetchAppGroupTree({ typeStatus: 1 });
    groupList.value = res.data || [];
  } catch {
    console.error('加载分类列表失败');
  }
}

/**
 * 打开新增弹窗
 */
function openAdd() {
  editForm.value = {
    id: '',
    title: '',
    img: '',
    appList: [],
    status: '1'
  };
  modalVisible.value = true;
}

/**
 * 打开编辑弹窗
 */
function openEdit(row: QuickApp) {
  editForm.value = {
    id: row.id || '',
    title: row.title || '',
    img: row.img || '',
    appList: row.appList ? JSON.parse(row.appList) : [],
    status: row.status || '1'
  };
  modalVisible.value = true;
}

/**
 * 选择应用
 */
function selectApps() {
  appSelectorVisible.value = true;
}

/**
 * 确认选择应用
 */
function confirmSelectApps(selectedApps: Application[]) {
  editForm.value.appList = selectedApps.map((a) => a.id!);
  appSelectorVisible.value = false;
}

/**
 * 处理图片上传
 */
function handleImageUpload(options: { file: any }) {
  const { file } = options;
  if (file.status === 'finished') {
    editForm.value.img = (file.response as any)?.data || '';
  }
  return false;
}

/**
 * 切换状态
 */
async function toggleStatus(row: QuickApp) {
  try {
    await fetchSaveQuickApp({
      id: row.id,
      status: row.status === '0' ? '1' : '0'
    });
    message.success('状态更新成功');
    loadData();
  } catch {
    message.error('状态更新失败');
  }
}

/**
 * 保存快捷应用
 */
async function handleSave() {
  if (!editForm.value.title) {
    message.warning('请输入名称');
    return;
  }

  if (editForm.value.appList.length === 0) {
    message.warning('请至少选择一个应用');
    return;
  }

  submitting.value = true;
  try {
    // 构建保存数据
    const saveData = {
      id: editForm.value.id,
      title: editForm.value.title,
      img: editForm.value.img,
      appList: JSON.stringify(
        allAppList.value.filter((a) => editForm.value.appList.includes(a.id!))
      ),
      status: editForm.value.status
    };
    
    await fetchSaveQuickApp(saveData);
    message.success('保存成功');
    modalVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 删除快捷应用
 */
async function handleDelete(id: string) {
  try {
    await fetchSaveQuickApp({ id, isDelete: true });
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await loadData();
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadData();
  loadAllApps();
  loadGroupTree();
});
</script>

<template>
  <div class="freeflow-app-allocation h-full">
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <NSpace align="center">
          <NText strong class="text-lg">快捷应用分配</NText>
        </NSpace>
      </template>

      <template #header-extra>
        <NSpace>
          <NButton type="primary" @click="openAdd">
            <template #icon>
              <Icon icon="material-symbols:add" aria-hidden="true" />
            </template>
            新增快捷应用
          </NButton>
          <NButton @click="handleRefresh">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            刷新
          </NButton>
        </NSpace>
      </template>

      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="tableData"
          :row-key="(row: QuickApp) => row.id"
          :scroll-x="1000"
          striped
        />

        <NEmpty
          v-if="!loading && tableData.length === 0"
          :description="'暂无快捷应用'"
          class="mt-8"
        />
      </NSpin>
    </NCard>

    <!-- 编辑/新增弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="editForm.id ? '编辑快捷应用' : '新增快捷应用'"
      :style="{ width: '600px' }"
    >
      <NForm label-placement="top">
        <NFormItem label="名称" required>
          <NInput
            v-model:value="editForm.title"
            placeholder="请输入快捷应用名称"
            maxlength="50"
          />
        </NFormItem>

        <NFormItem label="选择应用" required>
          <div class="w-full">
            <NButton @click="selectApps">选择应用</NButton>
            <div v-if="editForm.appList.length > 0" class="mt-2 flex flex-wrap gap-2">
              <NTag
                v-for="appId in editForm.appList"
                :key="appId"
                closable
                @close="editForm.appList = editForm.appList.filter(id => id !== appId)"
              >
                {{ allAppList.find(a => a.id === appId)?.appName || appId }}
              </NTag>
            </div>
          </div>
        </NFormItem>

        <NFormItem label="状态">
          <NSwitch v-model:value="editForm.status" true-value="1" false-value="0" />
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSave">
            保存
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 应用选择器弹窗 -->
    <NModal
      v-model:show="appSelectorVisible"
      preset="card"
      title="选择应用"
      :style="{ width: '700px' }"
    >
      <div class="max-h-96 overflow-auto">
        <!-- 按分类展示 -->
        <div v-for="group in groupList" :key="group.key" class="mb-4">
          <NText strong>{{ group.title }}</NText>
          <div class="mt-2 flex flex-wrap gap-2">
            <NTag
              v-for="app in allAppList.filter(a => a.appGroup?.includes(group.key!))"
              :key="app.id"
              :type="editForm.appList.includes(app.id!) ? 'primary' : 'default'"
              checkable
              :checked="editForm.appList.includes(app.id!)"
              @update:checked="(checked) => {
                if (checked) {
                  if (!editForm.appList.includes(app.id!)) {
                    editForm.appList.push(app.id!);
                  }
                } else {
                  editForm.appList = editForm.appList.filter(id => id !== app.id);
                }
              }"
            >
              {{ app.appName }}
            </NTag>
          </div>
        </div>
      </div>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="appSelectorVisible = false">取消</NButton>
          <NButton type="primary" @click="appSelectorVisible = false">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

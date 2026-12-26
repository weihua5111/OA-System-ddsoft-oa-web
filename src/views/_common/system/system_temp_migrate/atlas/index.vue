<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { createAtlas, deleteAtlas, fetchAtlasList, updateAtlas } from '@/service/api/atlas';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import type { AtlasSaveParams, PortalAtlas } from '@/types/api/atlas';

const message = useMessage();

const loading = ref(false);
const atlasList = ref<PortalAtlas[]>([]);

const modalVisible = ref(false);
const modalLoading = ref(false);
const isEditing = ref(false);
const currentId = ref<string | null>(null);

const formData = reactive<AtlasSaveParams>({
  atlasName: '',
  atlasDesc: '',
  pictureUrl: '',
  status: '1',
  sortNo: 0
});

onMounted(() => {
  loadData();
});

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchAtlasList();
    if (error) {
      atlasList.value = [];
      return;
    }
    // 修复：request 返回的是 { data, error } 包装对象，表格数据必须解包为数组
    atlasList.value = Array.isArray(data) ? data : [];
  } catch {
    atlasList.value = [];
    message.error('加载图集列表失败');
  } finally {
    loading.value = false;
  }
}

function handleAdd() {
  currentId.value = null;
  isEditing.value = false;
  resetForm();
  modalVisible.value = true;
}

function handleEdit(row: PortalAtlas) {
  currentId.value = row.id ?? null;
  isEditing.value = true;
  formData.atlasName = row.atlasName || '';
  formData.atlasDesc = row.atlasDesc || '';
  formData.pictureUrl = row.pictureUrl || '';
  formData.status = row.status || '1';
  formData.sortNo = row.sortNo ?? 0;
  modalVisible.value = true;
}

async function handleDelete(row: PortalAtlas) {
  if (!row.id) return;
  try {
    await deleteAtlas(row.id);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

async function handleSave() {
  if (!formData.atlasName?.trim()) {
    message.warning('请输入图集名称');
    return;
  }

  modalLoading.value = true;
  try {
    if (isEditing.value && currentId.value) {
      await updateAtlas({ ...formData, id: currentId.value });
      message.success('更新成功');
    } else {
      await createAtlas(formData);
      message.success('创建成功');
    }
    modalVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  } finally {
    modalLoading.value = false;
  }
}

function resetForm() {
  formData.atlasName = '';
  formData.atlasDesc = '';
  formData.pictureUrl = '';
  formData.status = '1';
  formData.sortNo = 0;
}

function handleModalClose() {
  modalVisible.value = false;
}

const columns: DataTableColumns<PortalAtlas> = [
  {
    title: '序号',
    // 当前 naive-ui 列类型未声明 'index'（运行时同样按普通列处理），保留原对象形状并在元素边界断言
    type: 'index',
    width: 60
  } as unknown as DataTableColumns<PortalAtlas>[number],
  {
    title: '图集名称',
    key: 'atlasName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '描述',
    key: 'atlasDesc',
    ellipsis: { tooltip: true }
  },
  {
    title: '封面图片',
    key: 'pictureUrl',
    width: 120,
    render: row => {
      if (row.pictureUrl) {
        return h(NImage, {
          src: row.pictureUrl,
          width: 80,
          height: 60,
          style: 'object-fit: cover; border-radius: 4px;'
        });
      }
      return '-';
    }
  },
  {
    title: '排序',
    key: 'sortNo',
    width: 80,
    render: row => row.sortNo ?? 0
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      return h(
        NTag,
        {
          type: row.status === '1' ? 'success' : 'default'
        },
        { default: () => (row.status === '1' ? '启用' : '禁用') }
      );
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 180,
    // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
    render: row => formatCellTime(row.createTime)
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: row => {
      return h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(NButton, { size: 'small', type: 'primary', onClick: () => handleEdit(row) }, { default: () => '编辑' }),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除此图集？'
              }
            )
          ]
        }
      );
    }
  }
];
</script>

<template>
  <div class="atlas-page">
    <NCard title="图集管理" :bordered="false" class="mb-4">
      <NSpace vertical :size="16">
        <NSpace align="center" justify="space-between">
          <NSpace>
            <NInput placeholder="搜索图集名称..." clearable style="width: 200px">
              <template #prefix>
                <i class="i-carbon-search" />
              </template>
            </NInput>
          </NSpace>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <i class="i-carbon-add" />
            </template>
            新增图集
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <NCard :bordered="false">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="atlasList"
          :row-key="(row: PortalAtlas) => row.id as string | number"
          :scroll-x="1000"
        />
        <NEmpty v-if="atlasList.length === 0 && !loading" description="暂无图集数据" style="margin-top: 60px" />
      </NSpin>
    </NCard>

    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="isEditing ? '编辑图集' : '新增图集'"
      style="width: 560px"
      :mask-closable="false"
    >
      <NSpin :show="modalLoading">
        <NForm label-placement="left" label-width="100">
          <NFormItem label="图集名称" required>
            <NInput v-model:value="formData.atlasName" placeholder="请输入图集名称" />
          </NFormItem>

          <NFormItem label="图集描述">
            <NInput v-model:value="formData.atlasDesc" type="textarea" :rows="3" placeholder="请输入图集描述（可选）" />
          </NFormItem>

          <NFormItem label="封面图片">
            <NSpace vertical :size="12">
              <NImage
                v-if="formData.pictureUrl"
                :src="formData.pictureUrl"
                width="200"
                height="120"
                object-fit="cover"
                style="border-radius: 8px; border: 1px solid #d9d9d9"
              />
              <NInput v-model:value="formData.pictureUrl" placeholder="请输入图集URL" />
            </NSpace>
          </NFormItem>

          <NFormItem label="排序值">
            <NInputNumber v-model:value="formData.sortNo" :min="0" :max="9999" style="width: 200px" />
          </NFormItem>

          <NFormItem label="状态">
            <NSwitch v-model:value="formData.status" checked-value="1" unchecked-value="0" />
            <span style="margin-left: 8px">
              {{ formData.status === '1' ? '启用' : '禁用' }}
            </span>
          </NFormItem>
        </NForm>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleModalClose">取消</NButton>
          <NButton type="primary" :loading="modalLoading" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.atlas-page {
  padding: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}
</style>

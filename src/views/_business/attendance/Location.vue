<script setup lang="ts">
/**
 * 考勤地点管理
 * @author chenweihua
 */
import { onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import {
  fetchCreateLocation,
  fetchDeleteLocation,
  fetchLocationList,
  fetchUpdateLocation
} from '@/service/api/modules/attendance';

defineOptions({ name: 'AttendanceLocation' });

const message = useMessage();

// 列表数据
const loading = ref(false);
const locationList = ref<any[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

// 弹窗
const modalVisible = ref(false);
const modalLoading = ref(false);
const isEdit = ref(false);
const editId = ref<string | number | null>(null);

const formData = reactive({
  name: '',
  address: '',
  longitude: 0,
  latitude: 0,
  radius: 100,
  type: '1',
  status: '1',
  remark: ''
});

const typeOptions = [
  { label: '公司', value: '1' },
  { label: '外勤', value: '2' }
];

const statusOptions = [
  { label: '启用', value: '1' },
  { label: '禁用', value: '0' }
];

// 表格列
const columns: DataTableColumns<any> = [
  { title: '地点名称', key: 'name', minWidth: 150 },
  { title: '地址', key: 'address', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '经度', key: 'longitude', width: 100 },
  { title: '纬度', key: 'latitude', width: 100 },
  { title: '打卡半径', key: 'radius', width: 100, render: row => `${row.radius || 100}m` },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: row =>
      h(
        NTag,
        { type: row.type === '1' ? 'success' : 'warning', size: 'small' },
        { default: () => (row.type === '1' ? '公司' : '外勤') }
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row =>
      h(
        NTag,
        { type: row.status === '1' ? 'success' : 'error', size: 'small' },
        { default: () => (row.status === '1' ? '启用' : '禁用') }
      )
  },
  { title: '备注', key: 'remark', minWidth: 100, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', text: true, type: 'primary', onClick: () => handleEdit(row) },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row.id)
              },
              {
                trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除该地点？'
              }
            )
          ]
        }
      )
  }
];

// 加载列表
async function loadLocationList() {
  loading.value = true;
  try {
    const res = await fetchLocationList({
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    if (res) {
      locationList.value = res.list || [];
      pagination.total = res.total || 0;
    }
  } catch (e) {
    message.error('加载地点列表失败');
  } finally {
    loading.value = false;
  }
}

// 打开新建弹窗
function handleAdd() {
  isEdit.value = false;
  editId.value = null;
  Object.assign(formData, {
    name: '',
    address: '',
    longitude: 0,
    latitude: 0,
    radius: 100,
    type: '1',
    status: '1',
    remark: ''
  });
  modalVisible.value = true;
}

// 编辑
function handleEdit(row: any) {
  isEdit.value = true;
  editId.value = row.id;
  Object.assign(formData, {
    name: row.name,
    address: row.address,
    longitude: row.longitude || 0,
    latitude: row.latitude || 0,
    radius: row.radius || 100,
    type: row.type || '1',
    status: row.status || '1',
    remark: row.remark || ''
  });
  modalVisible.value = true;
}

// 保存
async function handleSave() {
  if (!formData.name?.trim()) {
    message.warning('请输入地点名称');
    return;
  }
  modalLoading.value = true;
  try {
    if (isEdit.value && editId.value) {
      await fetchUpdateLocation(editId.value, formData);
      message.success('更新成功');
    } else {
      await fetchCreateLocation(formData);
      message.success('创建成功');
    }
    modalVisible.value = false;
    loadLocationList();
  } catch (e: any) {
    message.error(e.message || '操作失败');
  } finally {
    modalLoading.value = false;
  }
}

// 删除
async function handleDelete(id: string | number) {
  try {
    await fetchDeleteLocation(id);
    message.success('删除成功');
    loadLocationList();
  } catch (e) {
    message.error('删除失败');
  }
}

// 分页
function handlePageChange(page: number) {
  pagination.page = page;
  loadLocationList();
}

onMounted(() => {
  loadLocationList();
});
</script>

<template>
  <div class="attendance-location p-16px">
    <NCard>
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-medium">考勤地点管理</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            新建地点
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="locationList"
        :loading="loading"
        :pagination="{
          page: pagination.page,
          pageSize: pagination.pageSize,
          pageSizes: [10, 20, 50],
          showSizePicker: true,
          showQuickJumper: true,
          total: pagination.total,
          onUpdatePage: handlePageChange,
          onUpdatePageSize: (size: number) => {
            pagination.pageSize = size;
            pagination.page = 1;
            loadLocationList();
          }
        }"
        :row-key="(row: any) => row.id"
        :bordered="true"
        :scroll-x="1000"
      />
    </NCard>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="isEdit ? '编辑地点' : '新建地点'"
      style="width: 500px"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="地点名称" required>
          <NInput v-model:value="formData.name" placeholder="请输入地点名称" />
        </NFormItem>
        <NFormItem label="详细地址" required>
          <NInput v-model:value="formData.address" placeholder="请输入详细地址" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="经度">
              <NInputNumber v-model:value="formData.longitude" :precision="6" style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="纬度">
              <NInputNumber v-model:value="formData.latitude" :precision="6" style="width: 100%" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="打卡半径(m)">
          <NInputNumber v-model:value="formData.radius" :min="10" :max="500" style="width: 100%" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="地点类型">
              <NSelect v-model:value="formData.type" :options="typeOptions" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="状态">
              <NSelect v-model:value="formData.status" :options="statusOptions" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="备注">
          <NInput v-model:value="formData.remark" type="textarea" placeholder="请输入备注" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="modalLoading" @click="handleSave">
            {{ isEdit ? '保存' : '创建' }}
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.attendance-location {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>

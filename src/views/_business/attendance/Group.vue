<script setup lang="ts">
/**
 * 考勤组管理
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
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NTransfer,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { fetchCreateGroup, fetchDeleteGroup, fetchGroupList, fetchUpdateGroup } from '@/service/api/modules/attendance';

defineOptions({ name: 'AttendanceGroup' });

const message = useMessage();

// 列表数据
const loading = ref(false);
const groupList = ref<any[]>([]);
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
  type: '1',
  shiftType: '1',
  workDays: '1,2,3,4,5',
  workStartTime: '09:00',
  workEndTime: '18:00',
  status: '1',
  locationIds: [] as string[],
  remark: ''
});

const typeOptions = [
  { label: '固定班次', value: '1' },
  { label: '排班制', value: '2' },
  { label: '自由打卡', value: '3' }
];

const shiftTypeOptions = [
  { label: '每天', value: '1' },
  { label: '每周', value: '2' },
  { label: '每月', value: '3' }
];

const statusOptions = [
  { label: '启用', value: '1' },
  { label: '禁用', value: '0' }
];

const workDayOptions = [
  { label: '周一', value: '1' },
  { label: '周二', value: '2' },
  { label: '周三', value: '3' },
  { label: '周四', value: '4' },
  { label: '周五', value: '5' },
  { label: '周六', value: '6' },
  { label: '周日', value: '7' }
];

// 表格列
const columns: DataTableColumns<any> = [
  { title: '考勤组名称', key: 'name', minWidth: 150 },
  {
    title: '考勤类型',
    key: 'type',
    width: 100,
    render: row =>
      h(
        NTag,
        { type: 'info', size: 'small' },
        { default: () => ({ '1': '固定班次', '2': '排班制', '3': '自由打卡' })[row.type] || row.type }
      )
  },
  {
    title: '班次类型',
    key: 'shiftType',
    width: 100,
    render: row =>
      h(
        NTag,
        { type: 'default', size: 'small' },
        { default: () => ({ '1': '每天', '2': '每周', '3': '每月' })[row.shiftType] || '-' }
      )
  },
  {
    title: '工作日',
    key: 'workDays',
    width: 150,
    render: row => {
      const days = row.workDays?.split(',') || [];
      return days
        .map(
          d => ({ '1': '周一', '2': '周二', '3': '周三', '4': '周四', '5': '周五', '6': '周六', '7': '周日' })[d] || d
        )
        .join('、');
    }
  },
  {
    title: '工作时间',
    key: 'time',
    width: 150,
    render: row => `${row.workStartTime || '09:00'} - ${row.workEndTime || '18:00'}`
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
                default: () => '确定删除该考勤组？'
              }
            )
          ]
        }
      )
  }
];

// 加载列表
async function loadGroupList() {
  loading.value = true;
  try {
    const res = await fetchGroupList({
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    if (res) {
      groupList.value = res.list || [];
      pagination.total = res.total || 0;
    }
  } catch (e) {
    message.error('加载考勤组列表失败');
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
    type: '1',
    shiftType: '1',
    workDays: '1,2,3,4,5',
    workStartTime: '09:00',
    workEndTime: '18:00',
    status: '1',
    locationIds: [],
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
    type: row.type || '1',
    shiftType: row.shiftType || '1',
    workDays: row.workDays || '1,2,3,4,5',
    workStartTime: row.workStartTime || '09:00',
    workEndTime: row.workEndTime || '18:00',
    status: row.status || '1',
    locationIds: row.locationIds || [],
    remark: row.remark || ''
  });
  modalVisible.value = true;
}

// 保存
async function handleSave() {
  if (!formData.name?.trim()) {
    message.warning('请输入考勤组名称');
    return;
  }
  modalLoading.value = true;
  try {
    if (isEdit.value && editId.value) {
      await fetchUpdateGroup(editId.value, formData);
      message.success('更新成功');
    } else {
      await fetchCreateGroup(formData);
      message.success('创建成功');
    }
    modalVisible.value = false;
    loadGroupList();
  } catch (e: any) {
    message.error(e.message || '操作失败');
  } finally {
    modalLoading.value = false;
  }
}

// 删除
async function handleDelete(id: string | number) {
  try {
    await fetchDeleteGroup(id);
    message.success('删除成功');
    loadGroupList();
  } catch (e) {
    message.error('删除失败');
  }
}

// 分页
function handlePageChange(page: number) {
  pagination.page = page;
  loadGroupList();
}

onMounted(() => {
  loadGroupList();
});
</script>

<template>
  <div class="attendance-group p-16px">
    <NCard>
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-medium">考勤组管理</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            新建考勤组
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="groupList"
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
            loadGroupList();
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
      :title="isEdit ? '编辑考勤组' : '新建考勤组'"
      style="width: 600px"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="考勤组名称" required>
          <NInput v-model:value="formData.name" placeholder="请输入考勤组名称" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="考勤类型">
              <NSelect v-model:value="formData.type" :options="typeOptions" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="班次类型">
              <NSelect v-model:value="formData.shiftType" :options="shiftTypeOptions" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="工作日">
          <NSelect v-model:value="formData.workDays" :options="workDayOptions" multiple placeholder="选择工作日" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="上班时间">
              <NInput v-model:value="formData.workStartTime" placeholder="09:00" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="下班时间">
              <NInput v-model:value="formData.workEndTime" placeholder="18:00" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="状态">
          <NSelect v-model:value="formData.status" :options="statusOptions" />
        </NFormItem>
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
.attendance-group {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>

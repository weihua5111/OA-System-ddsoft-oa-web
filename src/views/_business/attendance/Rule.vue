<script setup lang="ts">
/**
 * 考勤规则管理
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
  NTimePicker,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import {
  fetchCreateRule,
  fetchDeleteRule,
  fetchGroupList,
  fetchRuleList,
  fetchUpdateRule
} from '@/service/api/modules/attendance';

defineOptions({ name: 'AttendanceRule' });

const message = useMessage();

// 列表数据
const loading = ref(false);
const ruleList = ref<any[]>([]);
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
  // 上下班时间与所属考勤组是后端 AttendanceRuleRequestDTO 的必填项，
  // 补上前之前提交会被 @Validated 判为非法（400）
  workStartTime: 9 * 3600,
  workEndTime: 18 * 3600,
  groupId: null as number | null,
  lateMinutes: 0,
  earlyLeaveMinutes: 0,
  absentMinutes: 30,
  minWorkMinutes: 0,
  workHours: 8,
  overTimeMultiplier: 1.5,
  holidayWorkMultiplier: 2.0,
  status: '1',
  remark: ''
});

// 考勤组下拉选项：规则必须挂在一个考勤组下，与后端 groupId 必填对应
const groupOptions = ref<{ label: string; value: number }[]>([]);
async function loadGroupOptions() {
  const { data } = await fetchGroupList();
  const list = data?.data ?? data ?? [];
  groupOptions.value = (Array.isArray(list) ? list : []).map(g => ({
    label: g.groupName,
    value: g.id
  }));
}

const typeOptions = [
  { label: '正常工作', value: '1' },
  { label: '弹性工作', value: '2' }
];

const statusOptions = [
  { label: '启用', value: '1' },
  { label: '禁用', value: '0' }
];

// 表格列
const columns: DataTableColumns<any> = [
  { title: '规则名称', key: 'name', minWidth: 150 },
  {
    title: '考勤类型',
    key: 'type',
    width: 120,
    render: row =>
      h(
        NTag,
        { type: row.type === '1' ? 'success' : 'info', size: 'small' },
        { default: () => (row.type === '1' ? '正常工作' : '弹性工作') }
      )
  },
  { title: '允许迟到(分钟)', key: 'lateMinutes', width: 120 },
  { title: '允许早退(分钟)', key: 'earlyLeaveMinutes', width: 120 },
  { title: '旷工阈值(分钟)', key: 'absentMinutes', width: 120 },
  { title: '最小工时(小时)', key: 'minWorkMinutes', width: 120, render: row => `${row.minWorkMinutes || 0}h` },
  { title: '工作时长(小时)', key: 'workHours', width: 120, render: row => `${row.workHours || 8}h` },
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
                default: () => '确定删除该规则？'
              }
            )
          ]
        }
      )
  }
];

// 加载列表
async function loadRuleList() {
  loading.value = true;
  try {
    const res = await fetchRuleList({
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    });
    if (res) {
      ruleList.value = res.list || [];
      pagination.total = res.total || 0;
    }
  } catch (e) {
    message.error('加载规则列表失败');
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
    lateMinutes: 0,
    earlyLeaveMinutes: 0,
    absentMinutes: 30,
    minWorkMinutes: 0,
    workHours: 8,
    overTimeMultiplier: 1.5,
    holidayWorkMultiplier: 2.0,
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
    type: row.type || '1',
    workStartTime: typeof row.workStartTime === 'number' ? row.workStartTime : 9 * 3600,
    workEndTime: typeof row.workEndTime === 'number' ? row.workEndTime : 18 * 3600,
    groupId: row.groupId ?? null,
    lateMinutes: row.lateMinutes || 0,
    earlyLeaveMinutes: row.earlyLeaveMinutes || 0,
    absentMinutes: row.absentMinutes || 30,
    minWorkMinutes: row.minWorkMinutes || 0,
    workHours: row.workHours || 8,
    overTimeMultiplier: row.overTimeMultiplier || 1.5,
    holidayWorkMultiplier: row.holidayWorkMultiplier || 2.0,
    status: row.status || '1',
    remark: row.remark || ''
  });
  modalVisible.value = true;
}

// 保存
async function handleSave() {
  if (!formData.name?.trim()) {
    message.warning('请输入规则名称');
    return;
  }
  // 后端 AttendanceRuleRequestDTO 这两项是 @NotNull，缺了直接 400
  if (!formData.groupId) {
    message.warning('请选择所属考勤组');
    return;
  }
  modalLoading.value = true;
  try {
    if (isEdit.value && editId.value) {
      await fetchUpdateRule(editId.value, formData);
      message.success('更新成功');
    } else {
      await fetchCreateRule(formData);
      message.success('创建成功');
    }
    modalVisible.value = false;
    loadRuleList();
  } catch (e: any) {
    message.error(e.message || '操作失败');
  } finally {
    modalLoading.value = false;
  }
}

// 删除
async function handleDelete(id: string | number) {
  try {
    await fetchDeleteRule(id);
    message.success('删除成功');
    loadRuleList();
  } catch (e) {
    message.error('删除失败');
  }
}

// 分页
function handlePageChange(page: number) {
  pagination.page = page;
  loadRuleList();
}

onMounted(() => {
  loadRuleList();
  loadGroupOptions();
});
</script>

<template>
  <div class="attendance-rule p-16px">
    <NCard>
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-medium">考勤规则管理</span>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <NIcon aria-hidden="true"><AddOutline /></NIcon>
            </template>
            新建规则
          </NButton>
        </div>
      </template>

      <NDataTable
        :columns="columns"
        :data="ruleList"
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
            loadRuleList();
          }
        }"
        :row-key="(row: any) => row.id"
        :bordered="true"
        :scroll-x="1200"
      />
    </NCard>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="isEdit ? '编辑规则' : '新建规则'"
      style="width: 600px"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="120">
        <NFormItem label="规则名称" required>
          <NInput v-model:value="formData.name" placeholder="请输入规则名称" />
        </NFormItem>
        <NFormItem label="考勤类型">
          <NSelect v-model:value="formData.type" :options="typeOptions" />
        </NFormItem>
        <NFormItem label="所属考勤组" required>
          <NSelect v-model:value="formData.groupId" :options="groupOptions" placeholder="请选择考勤组" clearable />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="上班时间" required>
              <NTimePicker v-model:value="formData.workStartTime" format="HH:mm" style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="下班时间" required>
              <NTimePicker v-model:value="formData.workEndTime" format="HH:mm" style="width: 100%" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="允许迟到(分钟)">
              <NInputNumber v-model:value="formData.lateMinutes" :min="0" :max="120" style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="允许早退(分钟)">
              <NInputNumber v-model:value="formData.earlyLeaveMinutes" :min="0" :max="120" style="width: 100%" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="旷工阈值(分钟)">
              <NInputNumber v-model:value="formData.absentMinutes" :min="0" :max="480" style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="最小工时(小时)">
              <NInputNumber v-model:value="formData.minWorkMinutes" :min="0" :max="24" style="width: 100%" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="每日工作时长(h)">
              <NInputNumber v-model:value="formData.workHours" :min="1" :max="24" :precision="1" style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="加班倍数">
              <NInputNumber
                v-model:value="formData.overTimeMultiplier"
                :min="1"
                :max="5"
                :precision="1"
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="节假日加班倍数">
              <NInputNumber
                v-model:value="formData.holidayWorkMultiplier"
                :min="1"
                :max="5"
                :precision="1"
                style="width: 100%"
              />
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
.attendance-rule {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>

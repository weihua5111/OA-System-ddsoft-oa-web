<script setup lang="ts">
/**
 * 合同编辑弹窗
 * FlowEngine 人事管理模块
 * 功能：新建/编辑劳动合同
 */
import { defineOptions } from 'vue';
import { ref, reactive, computed, watch } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NDatePicker,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NCard,
  NCheckbox,
  NUpload,
  NIcon,
  NPopconfirm,
  NText,
  useMessage,
  type UploadFileInfo,
  type UploadInst
} from 'naive-ui';
import type { FormItemRule } from 'naive-ui';
import {
  CONTRACT_TYPE_OPTIONS,
  REMIND_FREQUENCY_OPTIONS,
  type ContractPO,
  type ContractFormData,
  type ContractMemberPO,
  type ContractFilePO
} from '@/types/api/personnel';
import {
  createContract,
  updateContract,
  deleteContractFile,
  uploadContractFile
} from '@/service/api/modules/personnel';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import dayjs from 'dayjs';

defineOptions({ name: 'ContractModal' });

interface Props {
  contract?: ContractPO | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();

// 弹窗状态
const showModal = ref(false);

// 提交状态
const submitting = ref(false);
const uploadRef = ref<UploadInst | null>(null);

// 日期范围值
const dateRangeValue = ref<[number, number] | null>(null);

// 入职日期值
const entryTimeValue = ref<number | null>(null);

// 上传请求头
const uploadHeaders = {
  Authorization: localStorage.getItem('token') || ''
};

// 部门选项
const deptOptions = ref<{ label: string; value: number; children?: any[] }[]>([]);

// 用户选择器状态
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorType = ref<'employee' | 'expire' | 'overdue'>('employee');

// 表单数据
const formData = reactive<ContractFormData>({
  id: undefined,
  title: '',
  employeeId: '',
  name: '',
  departmentId: undefined,
  department: '',
  entryTime: '',
  startTime: '',
  endTime: '',
  type: undefined,
  numberOfYears: undefined,
  probationTime: undefined,
  content: '',
  remarks: '',
  expireDay: undefined,
  expireNumber: undefined,
  expireContractMember: [],
  overdue: '0',
  overdueNumber: undefined,
  overdueContractMember: [],
  dataFileList: []
});

// 到期提醒人员
const expirePersonList = ref<ContractMemberPO[]>([]);
const expirePersonNameList = computed(() =>
  expirePersonList.value.map(p => p.memberName).join(',') || ''
);

// 过期提醒人员
const overduePersonList = ref<ContractMemberPO[]>([]);
const overduePersonNameList = computed(() =>
  overduePersonList.value.map(p => p.memberName).join(',') || ''
);

// 是否开启过期提醒
const overdueEnabled = computed({
  get: () => formData.overdue === '1',
  set: (val) => { formData.overdue = val ? '1' : '0'; }
});

// 上传状态
const uploadLoading = ref(false);

// 计算合同期限
const contractPeriod = computed(() => {
  if (!formData.startTime || !formData.endTime) return '';
  const start = dayjs(formData.startTime);
  const end = dayjs(formData.endTime);
  const months = end.diff(start, 'month');
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  if (years === 0) return `${months}个月`;
  if (remainingMonths === 0) return `${years}年`;
  return `${years}年${remainingMonths}个月`;
});

// 自动生成标题
function generateTitle() {
  if (!formData.name || !formData.type) return;
  const typeName = CONTRACT_TYPE_OPTIONS.find(o => o.value === formData.type)?.label || '';
  const date = dayjs().format('YYYYMMDD');
  const years = formData.numberOfYears ? `${formData.numberOfYears}年` : '';
  formData.title = `${formData.name}_${typeName}_${date}_${years}`;
}

// 加载部门树
async function loadDeptTree() {
  try {
    const res = await getDeptTree();
    if (res) {
      deptOptions.value = formatDeptTree(res);
    }
  } catch (e) {
    console.error('加载部门失败', e);
  }
}

// 格式化部门树
function formatDeptTree(data: any[]): { label: string; value: number; children?: any[] }[] {
  return data.map(item => ({
    label: item.deptName,
    value: item.deptId,
    children: item.children ? formatDeptTree(item.children) : undefined
  }));
}

// 打开弹窗
function open(contract?: ContractPO | null) {
  showModal.value = true;
  loadDeptTree();

  if (contract) {
    // 编辑模式
    Object.assign(formData, {
      id: contract.id,
      title: contract.title,
      employeeId: contract.employeeId,
      name: contract.name,
      departmentId: contract.departmentId,
      department: contract.departmentName,
      entryTime: contract.entryTime,
      startTime: contract.startTime,
      endTime: contract.endTime,
      type: contract.type,
      numberOfYears: contract.numberOfYears,
      probationTime: contract.probationTime,
      content: contract.content,
      remarks: contract.remarks,
      expireDay: contract.expireDay,
      expireNumber: contract.expireNumber,
      overdue: contract.overdue || '0',
      overdueNumber: contract.overdueNumber,
      dataFileList: contract.dataFileList || []
    });

    // 初始化日期值
    if (contract.startTime && contract.endTime) {
      dateRangeValue.value = [dayjs(contract.startTime).valueOf(), dayjs(contract.endTime).valueOf()];
    }
    if (contract.entryTime) {
      entryTimeValue.value = dayjs(contract.entryTime).valueOf();
    }

    // 加载提醒人员
    if (contract.expireContractMember) {
      expirePersonList.value = [...contract.expireContractMember];
    }
    if (contract.overdueContractMember) {
      overduePersonList.value = [...contract.overdueContractMember];
    }
  } else {
    // 新建模式
    resetForm();
  }
}

// 重置表单
function resetForm() {
  Object.assign(formData, {
    id: undefined,
    title: '',
    employeeId: '',
    name: '',
    departmentId: undefined,
    department: '',
    entryTime: '',
    startTime: '',
    endTime: '',
    type: undefined,
    numberOfYears: undefined,
    probationTime: undefined,
    content: '',
    remarks: '',
    expireDay: 30,
    expireNumber: '1',
    overdue: '0',
    overdueNumber: '1',
    dataFileList: []
  });
  expirePersonList.value = [];
  overduePersonList.value = [];
  dateRangeValue.value = null;
  entryTimeValue.value = null;
}

// 关闭弹窗
function handleClose() {
  showModal.value = false;
  emit('cancel');
}

// 日期范围变化
function handleDateRangeChange(value: [number, number] | null) {
  dateRangeValue.value = value;
  if (value) {
    formData.startTime = dayjs(value[0]).format('YYYY-MM-DD');
    formData.endTime = dayjs(value[1]).format('YYYY-MM-DD');
  } else {
    formData.startTime = '';
    formData.endTime = '';
  }
}

// 入职日期变化
function handleEntryTimeChange(value: number | null) {
  entryTimeValue.value = value;
  if (value) {
    formData.entryTime = dayjs(value).format('YYYY-MM-DD');
  } else {
    formData.entryTime = '';
  }
}

// 打开用户选择器
// type: employee - 选择员工, expire - 到期提醒人员, overdue - 过期提醒人员
function openUserSelector(type: 'employee' | 'expire' | 'overdue') {
  userSelectorType.value = type;
  const preselectedUsers = getPreselectedUsers(type);
  userSelectorRef.value?.show(preselectedUsers);
}

// 获取预选用户列表
function getPreselectedUsers(type: 'employee' | 'expire' | 'overdue') {
  switch (type) {
    case 'employee':
      if (formData.employeeId) {
        return [{ id: formData.employeeId, name: formData.name }];
      }
      return [];
    case 'expire':
      return expirePersonList.value.map(p => ({ id: p.memberId, name: p.memberName }));
    case 'overdue':
      return overduePersonList.value.map(p => ({ id: p.memberId, name: p.memberName }));
    default:
      return [];
  }
}

// 用户选择确认
function handleUserSelect(users: any[]) {
  if (users.length === 0) return;

  switch (userSelectorType.value) {
    case 'employee':
      formData.employeeId = users[0].id?.toString() || '';
      formData.name = users[0].name || '';
      if (users[0].deptId) {
        formData.departmentId = users[0].deptId;
      }
      if (users[0].deptName) {
        formData.department = users[0].deptName;
      }
      generateTitle();
      break;
    case 'expire':
      expirePersonList.value = users.map(u => ({
        memberId: u.id?.toString() || '',
        memberName: u.name || ''
      }));
      formData.expireContractMember = [...expirePersonList.value];
      break;
    case 'overdue':
      overduePersonList.value = users.map(u => ({
        memberId: u.id?.toString() || '',
        memberName: u.name || ''
      }));
      formData.overdueContractMember = [...overduePersonList.value];
      break;
  }
}

// 上传文件
async function handleUpload(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  if (options.file.status === 'uploading') {
    uploadLoading.value = true;
  }

  if (options.file.status === 'finished') {
    try {
      const formData = new FormData();
      formData.append('file', options.file.file as Blob);
      formData.append('direName', 'contract');

      const res = await uploadContractFile(formData);
      if (res) {
        const fileInfo: ContractFilePO = {
          fileId: res.fileId || res.id,
          fileName: res.fileName || options.file.name,
          filePath: res.filePath,
          fileSize: res.fileSize,
          fileType: res.fileType
        };
        formData.dataFileList.push(fileInfo);
        message.success('上传成功');
      }
    } catch (e) {
      message.error('上传失败');
    } finally {
      uploadLoading.value = false;
    }
  }
}

// 删除附件
async function handleRemoveFile(file: ContractFilePO, index: number) {
  if (file.fileId) {
    try {
      await deleteContractFile(file.fileId);
    } catch (e) {
      // 忽略删除错误
    }
  }
  formData.dataFileList.splice(index, 1);
  message.success('删除成功');
}

// 预览附件
function handlePreviewFile(file: ContractFilePO) {
  const fileName = file.fileName || '';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';

  // 图片直接打开
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) {
    window.open(`/api${file.filePath}`, '_blank');
    return;
  }

  // 其他文件使用预览
  const previewUrl = `/onlineFilePreview/onlinePreview?url=${encodeURIComponent(
    btoa(`/api${file.filePath}`)
  )}`;
  window.open(previewUrl, '_blank');
}

// 提交表单
async function handleSubmit() {
  // 验证
  if (!formData.startTime || !formData.endTime) {
    message.error('请选择合同起止时间');
    return;
  }
  if (!formData.entryTime) {
    message.error('请选择入职时间');
    return;
  }
  if (!formData.departmentId) {
    message.error('请选择部门');
    return;
  }
  if (!formData.expireDay) {
    message.error('请填写到期提醒天数');
    return;
  }

  submitting.value = true;
  try {
    if (formData.id) {
      // 更新
      await updateContract(formData.id, formData);
      message.success('编辑成功');
    } else {
      // 创建
      await createContract(formData);
      message.success('新建成功');
    }
    emit('success');
    handleClose();
  } catch (e) {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

// 暴露方法
defineExpose({ open });

// 监听可见性变化
watch(showModal, (val) => {
  emit('update:visible', val);
});
</script>

<template>
  <div class="contract-modal">
    <n-card
      :bordered="false"
      :segmented="{ content: true, footer: true }"
      style="max-height: 80vh; overflow-y: auto"
    >
      <n-form
        ref="formRef"
        :model="formData"
        label-placement="top"
        require-mark-placement="right-hanging"
      >
        <!-- 合同基本信息 -->
        <n-grid :cols="2" :x-gap="16">
          <n-gi>
            <n-form-item label="合同标题" path="title">
              <n-input
                v-model:value="formData.title"
                placeholder="自动生成：姓名+部门+合同类型+生成时间+合同年限"
                clearable
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="合同类型" path="type">
              <n-select
                v-model:value="formData.type"
                :options="CONTRACT_TYPE_OPTIONS"
                placeholder="请选择合同类型"
                clearable
                @update:value="generateTitle"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 合同时间 -->
        <n-grid :cols="3" :x-gap="16">
          <n-gi :span="2">
            <n-form-item label="合同起止时间" path="dateRange">
              <n-date-picker
                v-model:value="dateRangeValue"
                type="daterange"
                style="width: 100%"
                placeholder="选择合同起止时间"
                format="yyyy-MM-dd"
                @update:value="handleDateRangeChange"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="合同年限">
              <n-input-number
                v-model:value="formData.numberOfYears"
                :min="0"
                :precision="1"
                placeholder="年限"
                style="width: 100%"
              >
                <template #suffix>年</template>
              </n-input-number>
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-divider>员工信息</n-divider>

        <!-- 员工信息 -->
        <n-grid :cols="2" :x-gap="16">
          <n-gi>
            <n-form-item label="姓名" path="name">
              <n-input
                v-model:value="formData.name"
                placeholder="点击选择员工"
                readonly
                @click="openUserSelector('employee')"
              >
                <template #suffix>
                  <n-button text type="primary" @click.stop="openUserSelector('employee')">
                    选择
                  </n-button>
                </template>
              </n-input>
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="部门" path="departmentId">
              <n-cascader
                v-model:value="formData.departmentId"
                :options="deptOptions"
                placeholder="请选择部门"
                check-strategy="child"
                clearable
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="入职日期" path="entryTime">
              <n-date-picker
                v-model:value="entryTimeValue"
                type="date"
                style="width: 100%"
                placeholder="选择入职日期"
                format="yyyy-MM-dd"
                @update:value="handleEntryTimeChange"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="试用期">
              <n-input-number
                v-model:value="formData.probationTime"
                :min="0"
                :precision="1"
                placeholder="试用期时长"
                style="width: 100%"
              >
                <template #suffix>月</template>
              </n-input-number>
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-divider>提醒设置</n-divider>

        <!-- 到期提醒 -->
        <n-grid :cols="3" :x-gap="16">
          <n-gi>
            <n-form-item label="到期提醒">
              <n-input-group>
                <n-input-number
                  v-model:value="formData.expireDay"
                  :min="0"
                  :precision="0"
                  placeholder="天数"
                  style="width: 60%"
                >
                  <template #suffix>天</template>
                </n-input-number>
              </n-input-group>
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="提醒人员">
              <n-input
                v-model:value="expirePersonNameList"
                placeholder="点击选择提醒人员"
                readonly
                @click="openUserSelector('expire')"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="提醒频次">
              <n-select
                v-model:value="formData.expireNumber"
                :options="REMIND_FREQUENCY_OPTIONS"
                placeholder="请选择"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <!-- 过期提醒 -->
        <n-grid :cols="3" :x-gap="16">
          <n-gi>
            <n-form-item label="过期提醒">
              <n-checkbox v-model:checked="overdueEnabled">启用</n-checkbox>
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="提醒人员">
              <n-input
                v-model:value="overduePersonNameList"
                placeholder="点击选择提醒人员"
                readonly
                :disabled="!overdueEnabled"
                @click="openUserSelector('overdue')"
              />
            </n-form-item>
          </n-gi>
          <n-gi>
            <n-form-item label="提醒频次">
              <n-select
                v-model:value="formData.overdueNumber"
                :options="REMIND_FREQUENCY_OPTIONS"
                placeholder="请选择"
                :disabled="!overdueEnabled"
              />
            </n-form-item>
          </n-gi>
        </n-grid>

        <n-divider>合同内容</n-divider>

        <!-- 说明备注 -->
        <n-form-item label="说明备注" path="remarks">
          <n-input
            v-model:value="formData.remarks"
            type="textarea"
            :rows="3"
            placeholder="请输入备注说明"
          />
        </n-form-item>

        <!-- 合同内容（富文本） -->
        <n-form-item label="合同内容">
          <rich-text-editor
            v-model="formData.content"
            placeholder="请输入合同内容..."
            :height="300"
          />
        </n-form-item>

        <!-- 合同文件 -->
        <n-form-item label="合同附件">
          <n-upload
            ref="uploadRef"
            :action="'/api/fe/FileUploadServer/uploadFile'"
            :data="{ direName: 'contract' }"
            :headers="uploadHeaders"
            :show-file-list="false"
            multiple
            accept=".doc,.docx,.pdf,.xls,.xlsx,.jpg,.jpeg,.png"
            @change="handleUpload"
          >
            <n-button>
              <template #icon>
                <n-icon aria-hidden="true"><i class="i-ant-design-upload-outlined" /></n-icon>
              </template>
              点击上传
            </n-button>
          </n-upload>

          <div class="file-list">
            <div
              v-for="(file, index) in formData.dataFileList"
              :key="index"
              class="file-item"
            >
              <a
                :href="`/api${file.filePath}`"
                :download="file.fileName"
                class="file-name"
              >
                <n-icon aria-hidden="true"><i class="i-ant-design-paper-clip-outlined" /></n-icon>
                {{ file.fileName }}
              </a>
              <n-space :size="8">
                <n-button text size="tiny" @click="handlePreviewFile(file)">
                  <n-icon aria-hidden="true"><i class="i-ant-design-eye-outlined" /></n-icon>
                </n-button>
                <n-popconfirm @positive-click="handleRemoveFile(file, index)">
                  <template #trigger>
                    <n-button text size="tiny" type="error">
                      <n-icon aria-hidden="true"><i class="i-ant-design-delete-outlined" /></n-icon>
                    </n-button>
                  </template>
                  <template #default><span>确认删除该附件？</span></template>
                </n-popconfirm>
              </n-space>
            </div>
          </div>
        </n-form-item>
      </n-form>

      <template #footer>
        <n-space justify="end">
          <n-button @click="handleClose">取消</n-button>
          <n-button type="primary" :loading="submitting" @click="handleSubmit">
            {{ formData.id ? '保存修改' : '确认创建' }}
          </n-button>
        </n-space>
      </template>
    </n-card>

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="userSelectorType === 'employee' ? 1 : 0"
      @confirm="handleUserSelect"
    />

  </div>
</template>

<style scoped>
.contract-modal {
  padding: 0 4px;
}

.file-list {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.file-name {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #1890ff;
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.file-name:hover {
  text-decoration: underline;
}
</style>

<script setup lang="ts">
/**
 * 合同编辑弹窗
 * FlowEngine 人事管理模块
 * 功能：新建/编辑劳动合同
 */
import { defineOptions } from 'vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NDatePicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpace,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import type { FormItemRule, UploadFileInfo, UploadInst } from 'naive-ui';
import dayjs from 'dayjs';
import {
  createContract,
  deleteContractFile,
  updateContract,
  uploadContractFile
} from '@/service/api/modules/personnel';
import { getDeptTree } from '@/service/api/im-contacts';
import {
  CONTRACT_TYPE_OPTIONS,
  type ContractFilePO,
  type ContractFormData,
  type ContractMemberPO,
  type ContractPO,
  REMIND_FREQUENCY_OPTIONS
} from '@/types/api/personnel';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { openFilePreview } from '@/components/file-viewer';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'ContractModal' });

interface Props {
  contract?: ContractPO | null;
}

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
  Authorization: getAuthorization() || ''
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
const expirePersonNameList = computed(() => expirePersonList.value.map(p => p.memberName).join(',') || '');

// 过期提醒人员
const overduePersonList = ref<ContractMemberPO[]>([]);
const overduePersonNameList = computed(() => overduePersonList.value.map(p => p.memberName).join(',') || '');

// 是否开启过期提醒
const overdueEnabled = computed({
  get: () => formData.overdue === '1',
  set: val => {
    formData.overdue = val ? '1' : '0';
  }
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
    const { data } = await getDeptTree();
    if (data) {
      deptOptions.value = formatDeptTree(data);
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
  userSelectorRef.value?.show(preselectedUsers.map(u => ({ id: u.id ?? '', name: u.name ?? '' })));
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
      // 注意：局部 FormData 不可命名为 formData，否则遮蔽外层 reactive 表单
      const uploadFormData = new FormData();
      uploadFormData.append('file', options.file.file as Blob);
      uploadFormData.append('direName', 'contract');

      // uploadContractFile 新契约要求 contractId（新建合同尚无 ID），运行时旧调用仅传 FormData；
      // 边界以 undefined 占位保持原请求形态，待服务层提供不依赖合同 ID 的上传接口
      const { data: res } = await uploadContractFile(
        undefined as unknown as string,
        uploadFormData
      );
      if (res) {
        const fileInfo: ContractFilePO = {
          fileId: res.fileId || res.id,
          fileName: res.fileName || options.file.name,
          filePath: res.filePath,
          fileSize: res.fileSize,
          fileType: res.fileType
        };
        formData.dataFileList?.push(fileInfo);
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
  formData.dataFileList?.splice(index, 1);
  message.success('删除成功');
}

// 预览附件
function handlePreviewFile(file: ContractFilePO) {
  if (!file) return;
  // 兼容旧附件对象上的 name/fileHref/fileUrl 冗余字段
  const legacy = file as ContractFilePO & { name?: string; fileHref?: string; fileUrl?: string };
  openFilePreview({
    fileName: file.fileName || legacy.name || '文件',
    fileHref: file.filePath || legacy.fileHref || legacy.fileUrl || '',
    fileSize: (file as ContractFilePO & { size?: number }).fileSize ?? (file as ContractFilePO & { size?: number }).size ?? null
  });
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
watch(showModal, val => {
  emit('update:visible', val);
});
</script>

<template>
  <div class="contract-modal">
    <NCard :bordered="false" :segmented="{ content: true, footer: true }" style="max-height: 80vh; overflow-y: auto">
      <NForm ref="formRef" :model="formData" label-placement="top" require-mark-placement="right-hanging">
        <!-- 合同基本信息 -->
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="合同标题" path="title">
              <NInput
                v-model:value="formData.title"
                placeholder="自动生成：姓名+部门+合同类型+生成时间+合同年限"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="合同类型" path="type">
              <NSelect
                v-model:value="formData.type"
                :options="CONTRACT_TYPE_OPTIONS"
                placeholder="请选择合同类型"
                clearable
                @update:value="generateTitle"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 合同时间 -->
        <NGrid :cols="3" :x-gap="16">
          <NGi :span="2">
            <NFormItem label="合同起止时间" path="dateRange">
              <NDatePicker
                v-model:value="dateRangeValue"
                type="daterange"
                style="width: 100%"
                placeholder="选择合同起止时间"
                format="yyyy-MM-dd"
                @update:value="handleDateRangeChange"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="合同年限">
              <NInputNumber
                v-model:value="formData.numberOfYears"
                :min="0"
                :precision="1"
                placeholder="年限"
                style="width: 100%"
              >
                <template #suffix>年</template>
              </NInputNumber>
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider>员工信息</NDivider>

        <!-- 员工信息 -->
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="姓名" path="name">
              <NInput
                v-model:value="formData.name"
                placeholder="点击选择员工"
                readonly
                @click="openUserSelector('employee')"
              >
                <template #suffix>
                  <NButton text type="primary" @click.stop="openUserSelector('employee')">选择</NButton>
                </template>
              </NInput>
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="部门" path="departmentId">
              <NCascader
                v-model:value="formData.departmentId"
                :options="deptOptions"
                placeholder="请选择部门"
                check-strategy="child"
                clearable
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="入职日期" path="entryTime">
              <NDatePicker
                v-model:value="entryTimeValue"
                type="date"
                style="width: 100%"
                placeholder="选择入职日期"
                format="yyyy-MM-dd"
                @update:value="handleEntryTimeChange"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="试用期">
              <NInputNumber
                v-model:value="formData.probationTime"
                :min="0"
                :precision="1"
                placeholder="试用期时长"
                style="width: 100%"
              >
                <template #suffix>月</template>
              </NInputNumber>
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider>提醒设置</NDivider>

        <!-- 到期提醒 -->
        <NGrid :cols="3" :x-gap="16">
          <NGi>
            <NFormItem label="到期提醒">
              <NInputGroup>
                <NInputNumber
                  v-model:value="formData.expireDay"
                  :min="0"
                  :precision="0"
                  placeholder="天数"
                  style="width: 60%"
                >
                  <template #suffix>天</template>
                </NInputNumber>
              </NInputGroup>
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="提醒人员">
              <NInput
                v-model:value="expirePersonNameList"
                placeholder="点击选择提醒人员"
                readonly
                @click="openUserSelector('expire')"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="提醒频次">
              <NSelect v-model:value="formData.expireNumber" :options="REMIND_FREQUENCY_OPTIONS" placeholder="请选择" />
            </NFormItem>
          </NGi>
        </NGrid>

        <!-- 过期提醒 -->
        <NGrid :cols="3" :x-gap="16">
          <NGi>
            <NFormItem label="过期提醒">
              <NCheckbox v-model:checked="overdueEnabled">启用</NCheckbox>
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="提醒人员">
              <NInput
                v-model:value="overduePersonNameList"
                placeholder="点击选择提醒人员"
                readonly
                :disabled="!overdueEnabled"
                @click="openUserSelector('overdue')"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="提醒频次">
              <NSelect
                v-model:value="formData.overdueNumber"
                :options="REMIND_FREQUENCY_OPTIONS"
                placeholder="请选择"
                :disabled="!overdueEnabled"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider>合同内容</NDivider>

        <!-- 说明备注 -->
        <NFormItem label="说明备注" path="remarks">
          <NInput v-model:value="formData.remarks" type="textarea" :rows="3" placeholder="请输入备注说明" />
        </NFormItem>

        <!-- 合同内容（富文本） -->
        <NFormItem label="合同内容">
          <RichTextEditor v-model="formData.content" placeholder="请输入合同内容..." :height="300" />
        </NFormItem>

        <!-- 合同文件 -->
        <NFormItem label="合同附件">
          <NUpload
            ref="uploadRef"
            action="/api/fe/FileUploadServer/uploadFile"
            :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
            :data="{ direName: 'contract' }"
            :headers="uploadHeaders"
            :show-file-list="false"
            multiple
            accept=".doc,.docx,.pdf,.xls,.xlsx,.jpg,.jpeg,.png"
            @change="handleUpload"
          >
            <NButton>
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-ant-design-upload-outlined" /></NIcon>
              </template>
              点击上传
            </NButton>
          </NUpload>

          <div class="file-list">
            <div v-for="(file, index) in formData.dataFileList" :key="index" class="file-item">
              <a :href="`/api${file.filePath}`" :download="file.fileName" class="file-name">
                <NIcon aria-hidden="true"><i class="i-ant-design-paper-clip-outlined" /></NIcon>
                {{ file.fileName }}
              </a>
              <NSpace :size="8">
                <NButton text size="tiny" @click="handlePreviewFile(file)">
                  <NIcon aria-hidden="true"><i class="i-ant-design-eye-outlined" /></NIcon>
                </NButton>
                <NPopconfirm @positive-click="handleRemoveFile(file, index)">
                  <template #trigger>
                    <NButton text size="tiny" type="error">
                      <NIcon aria-hidden="true"><i class="i-ant-design-delete-outlined" /></NIcon>
                    </NButton>
                  </template>
                  <template #default><span>确认删除该附件？</span></template>
                </NPopconfirm>
              </NSpace>
            </div>
          </div>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" :loading="submitting" @click="handleSubmit">
            {{ formData.id ? '保存修改' : '确认创建' }}
          </NButton>
        </NSpace>
      </template>
    </NCard>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="userSelectorType === 'employee' ? 1 : 0" @confirm="handleUserSelect" />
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
  color: rgb(var(--primary-color));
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

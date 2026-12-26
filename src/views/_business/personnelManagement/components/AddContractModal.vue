<script setup lang="ts">
/**
 * 新增合同弹窗
 * FlowEngine 人事管理模块
 * 功能：创建员工劳动合同（含富文本编辑器、用户选择器、提醒设置）
 */
import { defineOptions } from 'vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  NAlert,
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
  NModal,
  NSelect,
  NSpace,
  NSwitch,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import dayjs from 'dayjs';
import { CloseOutline, CloudUploadOutline, EyeOutline } from '@vicons/ionicons5';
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
  REMIND_FREQUENCY_OPTIONS
} from '@/types/api/personnel';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { openFilePreview } from '@/components/file-viewer';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import { getAuthorization } from '@/service/request/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';

const props = defineProps<{
  visible: boolean;
  contract?: any;
  employeeId?: string;
  employeeName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

defineOptions({ name: 'AddContractModal' });

const message = useMessage();
const dialog = useDialog();

const submitting = ref(false);
const loading = ref(false);
const fileUploading = ref(false);

// 合同类型选项
const contractTypeOptions = CONTRACT_TYPE_OPTIONS;

// 提醒频次选项
const remindFrequencyOptions = REMIND_FREQUENCY_OPTIONS;

// 部门树数据
const deptOptions = ref<{ label: string; value: number; children?: any[] }[]>([]);

// 用户选择器相关
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorType = ref<'employee' | 'expire' | 'overdue'>('employee');

// 表单数据
const formData = reactive<ContractFormData>({
  id: '',
  title: '',
  employeeId: '',
  name: '',
  departmentId: undefined,
  department: '',
  entryTime: '',
  startTime: '',
  endTime: '',
  type: 'formal',
  numberOfYears: 1,
  probationTime: 3,
  content: '',
  remarks: '',
  expireDay: 30,
  expireNumber: '1',
  expireContractMember: [],
  overdue: '0',
  overdueNumber: '1',
  overdueContractMember: [],
  dataFileList: []
});

// 到期提醒人员名称列表
const expirePersonNames = computed(() => {
  if (!formData.expireContractMember?.length) return '';
  return formData.expireContractMember.map(m => m.memberName).join('、');
});

// 过期提醒人员名称列表
const overduePersonNames = computed(() => {
  if (!formData.overdueContractMember?.length) return '';
  return formData.overdueContractMember.map(m => m.memberName).join('、');
});

// 计算合同期限
const contractPeriod = computed(() => {
  if (!formData.startTime || !formData.endTime) return '';
  const start = dayjs(formData.startTime);
  const end = dayjs(formData.endTime);
  const years = end.diff(start, 'year');
  const months = end.diff(start, 'month') % 12;
  if (years === 0) return `${months}个月`;
  if (months === 0) return `${years}年`;
  return `${years}年${months}个月`;
});

// 自动生成合同标题
function generateTitle() {
  if (!formData.name || !formData.type) {
    formData.title = '';
    return;
  }
  const typeName = contractTypeOptions.find(o => o.value === formData.type)?.label || formData.type;
  const deptName = formData.department || '';
  const date = dayjs().format('YYYYMMDD');
  formData.title = `${formData.name}-${deptName}-${typeName}-${date}`;
}

// 加载部门树
async function loadDeptTree() {
  try {
    const { data } = await getDeptTree();
    if (data && data.length) {
      deptOptions.value = formatDeptTree(data);
    }
  } catch (e) {
    console.error('加载部门失败', e);
  }
}

// 格式化部门树
function formatDeptTree(data: any[]): { label: string; value: number; children?: any[] }[] {
  return data.map(item => ({
    label: item.deptName || item.name,
    value: item.deptId || item.id,
    children: item.children ? formatDeptTree(item.children) : undefined
  }));
}

// 监听props变化
watch(
  () => props.visible,
  val => {
    if (val) {
      loadDeptTree();
      if (props.contract) {
        // 编辑模式
        Object.assign(formData, {
          id: props.contract.id,
          title: props.contract.title || '',
          employeeId: props.contract.employeeId || '',
          name: props.contract.name || '',
          departmentId: props.contract.departmentId,
          department: props.contract.department || '',
          entryTime: props.contract.entryTime || '',
          startTime: props.contract.startTime || '',
          endTime: props.contract.endTime || '',
          type: props.contract.type || 'formal',
          numberOfYears: props.contract.numberOfYears || 1,
          probationTime: props.contract.probationTime || 3,
          content: props.contract.content || '',
          remarks: props.contract.remarks || '',
          expireDay: props.contract.expireDay || 30,
          expireNumber: props.contract.expireNumber || '1',
          expireContractMember: props.contract.expireContractMember || [],
          overdue: props.contract.overdue || '0',
          overdueNumber: props.contract.overdueNumber || '1',
          overdueContractMember: props.contract.overdueContractMember || [],
          dataFileList: props.contract.dataFileList || []
        });
      } else {
        // 新建模式
        formData.id = '';
        formData.title = '';
        formData.employeeId = props.employeeId || '';
        formData.name = props.employeeName || '';
        formData.departmentId = undefined;
        formData.department = '';
        formData.entryTime = dayjs().format('YYYY-MM-DD');
        formData.startTime = dayjs().format('YYYY-MM-DD');
        formData.endTime = dayjs().add(1, 'year').format('YYYY-MM-DD');
        formData.type = 'formal';
        formData.numberOfYears = 1;
        formData.probationTime = 3;
        formData.content = '';
        formData.remarks = '';
        formData.expireDay = 30;
        formData.expireNumber = '1';
        formData.expireContractMember = [];
        formData.overdue = '0';
        formData.overdueNumber = '1';
        formData.overdueContractMember = [];
        formData.dataFileList = [];
      }
    }
  }
);

// 打开用户选择器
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
      return (formData.expireContractMember || []).map(p => ({ id: p.memberId, name: p.memberName }));
    case 'overdue':
      return (formData.overdueContractMember || []).map(p => ({ id: p.memberId, name: p.memberName }));
    default:
      return [];
  }
}

// 用户选择回调
function handleUserSelect(users: any[]) {
  const members: ContractMemberPO[] = users.map(u => ({
    memberId: u.id || u.userId,
    memberName: u.name || u.nickName,
    memberPhone: u.phone || u.mobile
  }));

  switch (userSelectorType.value) {
    case 'employee':
      formData.employeeId = users[0]?.id || users[0]?.userId || '';
      formData.name = users[0]?.name || users[0]?.nickName || '';
      generateTitle();
      break;
    case 'expire':
      formData.expireContractMember = members;
      break;
    case 'overdue':
      formData.overdueContractMember = members;
      break;
  }
}

// 上传合同附件
async function handleUpload(options: { file: UploadFileInfo }) {
  const file = options.file;
  if (!file) return false;

  fileUploading.value = true;
  try {
    const formDataUpload = new FormData();
    formDataUpload.append('file', file.file || (file as any));
    formDataUpload.append('contractId', formData.id || '');

    // uploadContractFile 新契约为 (contractId, FormData)；合同新建时 id 可能为空，按当前表单 id 传参
    const { data: res } = await uploadContractFile(
      String(formData.id ?? ''),
      formDataUpload
    );
    if (res) {
      // 旧上传响应可能在文件对象上附带 url 冗余字段，ContractFilePO 未声明，精确交叉断言
      const fileResp = res as ContractFilePO & { url?: string };
      const fileInfo: ContractFilePO = {
        fileId: fileResp.fileId || fileResp.id,
        fileName: fileResp.fileName || file.name,
        filePath: fileResp.filePath || fileResp.url,
        fileSize: fileResp.fileSize || (file.file as File | null | undefined)?.size
      };
      formData.dataFileList = formData.dataFileList || [];
      formData.dataFileList.push(fileInfo);
      message.success('上传成功');
    }
    return true;
  } catch (e) {
    message.error('上传失败');
    return false;
  } finally {
    fileUploading.value = false;
  }
}

// 删除附件
function handleRemoveFile(file: ContractFilePO, index: number) {
  dialog.warning({
    title: '删除确认',
    content: `确定要删除文件 "${file.fileName}" 吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        if (file.fileId) {
          await deleteContractFile(file.fileId);
        }
        formData.dataFileList?.splice(index, 1);
        message.success('删除成功');
      } catch (e) {
        message.error('删除失败');
      }
    }
  });
}

// 预览附件
function handlePreviewFile(file: ContractFilePO) {
  if (!file) return;
  // 兼容旧附件对象上的 name/fileHref/fileUrl/url 冗余字段
  const legacy = file as ContractFilePO & { name?: string; fileHref?: string; fileUrl?: string; url?: string; size?: number };
  openFilePreview({
    fileName: file.fileName || legacy.name || '文件',
    fileHref: file.filePath || legacy.fileHref || legacy.fileUrl || legacy.url || '',
    fileSize: file.fileSize ?? legacy.size ?? null
  });
}

// 提交保存
async function handleSubmit() {
  // 验证
  if (!formData.name) {
    message.warning('请选择员工');
    return;
  }
  if (!formData.startTime || !formData.endTime) {
    message.warning('请选择合同期限');
    return;
  }
  if (!formData.title) {
    message.warning('请填写合同标题');
    return;
  }

  submitting.value = true;
  try {
    const data = { ...formData };

    if (formData.id) {
      await updateContract(formData.id, data);
      message.success('合同更新成功');
    } else {
      await createContract(data);
      message.success('合同创建成功');
    }
    emit('success');
    handleClose();
  } catch (error) {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}

// 监听字段变化生成标题
watch(
  () => [formData.name, formData.type, formData.department],
  () => {
    if (formData.name && formData.type) {
      generateTitle();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="formData.id ? '编辑合同' : '新建合同'"
    style="width: 1000px; max-height: 90vh"
    :segmented="{ content: true, footer: true }"
    @update:show="handleClose"
  >
    <div class="form-container">
      <!-- 基础信息 -->
      <div class="section-title">基础信息</div>
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="合同标题" required>
            <NInput v-model:value="formData.title" placeholder="自动生成或手动填写" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="员工姓名" required>
            <NInput
              v-model:value="formData.name"
              placeholder="点击选择员工"
              readonly
              @click="openUserSelector('employee')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="合同类型">
            <NSelect v-model:value="formData.type" :options="contractTypeOptions" placeholder="请选择" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="部门">
            <NSelect
              v-model:value="formData.departmentId"
              :options="deptOptions"
              placeholder="选择部门"
              clearable
              check-strategy="child"
              @update:value="
                (val: number) => {
                  const dept = deptOptions.find(d => d.value === val);
                  formData.department = dept?.label || '';
                }
              "
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="入职日期">
            <NDatePicker
              :value="formData.entryTime ? dayjs(formData.entryTime).valueOf() : null"
              type="date"
              style="width: 100%"
              format="yyyy-MM-dd"
              placeholder="选择日期"
              @update:value="(val: number | null) => (formData.entryTime = val ? dayjs(val).format('YYYY-MM-DD') : '')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="试用期">
            <NInputNumber v-model:value="formData.probationTime" :min="0" :max="12" style="width: 100%">
              <template #suffix>个月</template>
            </NInputNumber>
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 合同期限 -->
      <div class="section-title">合同期限</div>
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="开始日期" required>
            <NDatePicker
              :value="formData.startTime ? dayjs(formData.startTime).valueOf() : null"
              type="date"
              style="width: 100%"
              format="yyyy-MM-dd"
              placeholder="选择开始日期"
              @update:value="(val: number | null) => (formData.startTime = val ? dayjs(val).format('YYYY-MM-DD') : '')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="结束日期" required>
            <NDatePicker
              :value="formData.endTime ? dayjs(formData.endTime).valueOf() : null"
              type="date"
              style="width: 100%"
              format="yyyy-MM-dd"
              placeholder="选择结束日期"
              @update:value="(val: number | null) => (formData.endTime = val ? dayjs(val).format('YYYY-MM-DD') : '')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="合同年限">
            <NInputNumber v-model:value="formData.numberOfYears" :min="0" :max="50" :precision="1" style="width: 100%">
              <template #suffix>年</template>
            </NInputNumber>
          </NFormItem>
        </NGi>
      </NGrid>

      <div class="period-display">
        <span class="period-label">合同期限：</span>
        <span class="period-value">{{ contractPeriod || '请选择期限' }}</span>
      </div>

      <!-- 到期提醒 -->
      <div class="section-title">到期提醒设置</div>
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="提前提醒天数">
            <NInputNumber v-model:value="formData.expireDay" :min="0" :max="365" style="width: 100%">
              <template #suffix>天</template>
            </NInputNumber>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="提醒频次">
            <NSelect v-model:value="formData.expireNumber" :options="remindFrequencyOptions" placeholder="请选择" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="提醒人员">
            <NInput
              :value="expirePersonNames"
              placeholder="点击选择提醒人员"
              readonly
              @click="openUserSelector('expire')"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 过期提醒 -->
      <div class="section-title">过期提醒设置</div>
      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGi>
          <NFormItem label="启用过期提醒">
            <NSwitch v-model:value="formData.overdue" true-value="1" false-value="0" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem v-if="formData.overdue === '1'" label="提醒频次">
            <NSelect v-model:value="formData.overdueNumber" :options="remindFrequencyOptions" placeholder="请选择" />
          </NFormItem>
        </NGi>
        <NGi v-if="formData.overdue === '1'">
          <NFormItem label="提醒人员">
            <NInput
              :value="overduePersonNames"
              placeholder="点击选择提醒人员"
              readonly
              @click="openUserSelector('overdue')"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 合同内容 -->
      <div class="section-title">合同内容</div>
      <NFormItem label="合同正文">
        <RichTextEditor v-model="formData.content" :height="300" placeholder="请输入合同内容..." />
      </NFormItem>

      <!-- 合同附件 -->
      <div class="section-title">合同附件</div>
      <NFormItem label="上传附件">
        <NUpload
          action="/api/fe/FileUploadServer/uploadFile"
          :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
          :headers="{ Authorization: getAuthorization() || '' }"
          :data="{ direName: 'contract' }"
          :show-file-list="false"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
          @finish="options => { void handleUpload(options); }"
        >
          <NButton type="primary" :loading="fileUploading">
            <template #icon>
              <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
            </template>
            上传文件
          </NButton>
          <span class="upload-tip ml-8">支持 PDF、Word、Excel、图片格式</span>
        </NUpload>
      </NFormItem>

      <!-- 附件列表 -->
      <div v-if="formData.dataFileList?.length" class="file-list">
        <div v-for="(file, index) in formData.dataFileList" :key="index" class="file-item">
          <span class="file-name">{{ file.fileName }}</span>
          <NSpace>
            <NButton text type="primary" @click="handlePreviewFile(file)">
              <NIcon aria-hidden="true"><EyeOutline /></NIcon>
              预览
            </NButton>
            <NButton text type="error" @click="handleRemoveFile(file, index)">
              <NIcon aria-hidden="true"><CloseOutline /></NIcon>
              删除
            </NButton>
          </NSpace>
        </div>
      </div>

      <!-- 备注 -->
      <div class="section-title">备注说明</div>
      <NFormItem label="备注">
        <NInput v-model:value="formData.remarks" type="textarea" :rows="3" placeholder="请输入备注信息" />
      </NFormItem>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">
          {{ formData.id ? '保存修改' : '确认创建' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 用户选择器 -->
  <UserSelector ref="userSelectorRef" :limit="userSelectorType === 'employee' ? 1 : 0" @confirm="handleUserSelect" />
</template>

<style scoped>
.form-container {
  max-height: calc(90vh - 200px);
  overflow-y: auto;
  padding-right: 8px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin: 16px 0 12px;
  padding-left: 8px;
  border-left: 3px solid #667eea;
}

.period-display {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  margin-bottom: 16px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.period-label {
  font-size: 14px;
  color: var(--text-2);
}

.period-value {
  font-size: 14px;
  font-weight: 500;
  color: #667eea;
}

.upload-tip {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 12px;
}

.ml-8 {
  margin-left: 8px;
}

.file-list {
  margin-bottom: 16px;
}

.file-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin-bottom: 8px;
}

.file-name {
  color: var(--text-1);
  font-size: 14px;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

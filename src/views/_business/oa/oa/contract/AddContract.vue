<script setup lang="ts">
/**
 * 新增/编辑合同页面
 * 
 * 功能：
 * 1. 合同基本信息编辑（标题、编号、付款类型、起止时间等）
 * 2. 合同成员管理（负责人、合同成员、抄送成员）
 * 3. 相对方信息（甲方、乙方、丙方、丁方）
 * 4. 主要内容、重要条款、说明备注
 * 5. 合同附件上传
 * 6. 提醒设置
 * 7. 付款计划
 * 
 * @author chenweihua
 * @version 1.0.0
 */
import { ref, computed, onMounted, reactive, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  NCard, NGrid, NGi, NButton, NTabs, NTabPane,
  NTag, NIcon, NSpace, NInput, NSelect, NDatePicker,
  NForm, NFormItem, NTextarea, NSwitch, NInputNumber,
  NUpload, NUploadDragger, NAvatar, NPopover, NEmpty,
  NDataTable, NModal, useMessage, useDialog, useLoadingBar,
  NCheckbox, NCheckboxGroup, NCollapse, NCollapseItem,
  NAlert, NButtonGroup, NDivider
} from 'naive-ui';
import type { DataTableColumns, FormRules, UploadFileInfo, SelectOption } from 'naive-ui';
;
import dayjs from 'dayjs';

// 引入API和类型
import {
  fetchContractDetail,
  fetchContractNo,
  fetchContractCreate,
  fetchContractUpdate,
  fetchContractUpload,
  fetchContractDeleteFile,
  type Contract,
  type ContractCreateDTO,
  type ContractMember,
  type ContractCCPerson,
  type FileInfo,
  type PaymentPlanItem,
  CONTRACT_TYPE_OPTIONS,
  PAYMENT_TYPE_OPTIONS
} from '@/service/api/oa';

// Props定义
interface Props {
  contractId?: string;
}

const props = defineProps<Props>();

// Emits定义
const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'cancel'): void;
}>();

// 路由
const router = useRouter();
const route = useRoute();

// 消息实例
const message = useMessage();
const dialog = useDialog();
const loadingBar = useLoadingBar();

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);

/** 保存状态 */
const saving = ref(false);

/** 页面标题 */
const pageTitle = ref('新建合同');

/** 合同ID */
const contractId = computed(() => {
  return props.contractId || (route.query.id as string) || '';
});

/** 是否为编辑模式 */
const isEdit = computed(() => {
  return !!(route.query.type === 'edit' && contractId.value);
});

/** 合同编号 */
const contractNo = ref('');

/** 表单数据 */
const formData = reactive<ContractCreateDTO>({
  title: '',
  content: '',
  important: '',
  remarks: '',
  type: 1,
  paymentType: 1,
  signTime: '',
  purchase: '',
  startTime: '',
  endTime: '',
  autoTime: '',
  contractMoney: 0,
  principal: '',
  contractMember: [],
  cCpersonnel: [],
  belongProject: '',
  parentId: '',
  subclassList: [],
  order: '',
  partyA: '',
  partyB: '',
  partyC: '',
  partyD: '',
  fileList: [],
  related: '',
  reminder: '0',
  beforeDay: 0,
  beforeCautionMember: '',
  beforeNum: '',
  out: '0',
  outCautionMember: '',
  outNum: '',
  quality: '0',
  qualityCount: 0,
  qualityUnit: '',
  qualityStartDate: '',
  qualityNum: 0,
  qualityMember: '',
  receipt: '',
  verification: '',
  tabSet: []
});

/** 合同起止时间 */
const contractDateRange = ref<[number, number] | null>(null);

/** 签署日期 */
const signDate = ref<number | null>(null);

/** 质保开始时间 */
const qualityStartDate = ref<number | null>(null);

/** 负责人列表 */
const principalList = ref<Array<{ id: string; name: string; photo: string }>>([]);

/** 合同成员列表 */
const contractMemberList = ref<Array<{ id: string; name: string; photo: string }>>([]);

/** 抄送成员列表 */
const ccPersonnelList = ref<Array<{ id: string; name: string; photo: string }>>([]);

/** 子合同列表 */
const subclassList = ref<string[]>([]);

/** 上传文件列表 */
const uploadFileList = ref<UploadFileInfo[]>([]);

/** 上传中状态 */
const uploadLoading = ref(false);

/** 相关数据列表 */
const relatedList = ref<Array<{ moduleName: string; dataContent: string }>>([]);

/** 当前Tab */
const currentTab = ref('basic');

/** 显示人员选择器 */
const showUserSelector = ref(false);

/** 人员选择类型 */
const userSelectorType = ref<'principal' | 'member' | 'cc'>('principal');

/** 人员选择限制 */
const userSelectLimit = ref(0);

/** 提醒设置开关 */
const reminderEnabled = computed({
  get: () => formData.reminder === '1',
  set: (val) => { formData.reminder = val ? '1' : '0'; }
});

/** 质保提醒开关 */
const qualityEnabled = computed({
  get: () => formData.quality === '1',
  set: (val) => { formData.quality = val ? '1' : '0'; }
});

/** 采购来源选项 */
const purchaseOptions: SelectOption[] = [
  { label: '单一来源', value: '1' },
  { label: '竞争性谈判', value: '2' },
  { label: '公开招标', value: '3' },
  { label: '邀请招标', value: '4' }
];

/** 提醒人员选项 */
const cautionMemberOptions: SelectOption[] = [
  { label: '参与人', value: '1' },
  { label: '负责人', value: '2' },
  { label: '责任人', value: '3' }
];

/** 提醒频次选项 */
const remindNumOptions: SelectOption[] = [
  { label: '仅一次', value: '1' },
  { label: '每天一次', value: '2' },
  { label: '每周一次', value: '3' },
  { label: '每月两次', value: '4' },
  { label: '每月一次', value: '5' }
];

/** 质保单位选项 */
const qualityUnitOptions: SelectOption[] = [
  { label: '年', value: '1' },
  { label: '月', value: '2' }
];

// ==================== 表格列定义 ====================

/** 付款计划列 */
const paymentPlanColumns: DataTableColumns<PaymentPlanItem> = [
  { title: '总批次', key: 'totalBatch', width: 80 },
  { title: '第几批次', key: 'currentBatch', width: 100 },
  { title: '付款比例', key: 'paymentRatio', width: 100 },
  { title: '付款金额', key: 'paymentAmount', width: 120 },
  { title: '付款条件', key: 'paymentCondition', width: 150 },
  { title: '付款方式', key: 'paymentMethod', width: 100 },
  { title: '验收标准', key: 'acceptanceStandard', width: 150 },
  { title: '结算方式', key: 'settlementMethod', width: 100 },
  { title: '账期', key: 'accountPeriod', width: 100 },
  { title: '任务时间', key: 'taskTime', width: 120 },
  { title: '付款状态', key: 'statusName', width: 100 },
  {
    title: '操作',
    key: 'action',
    width: 80,
    render: (row, index) => h(NSpace, { size: 'small' }, {
      default: () => [
        h(NButton, { size: 'tiny', type: 'error', onClick: () => deletePaymentPlan(index) }, {
          icon: () => h(NIcon, { component: RemoveCircleOutline })
        })
      ]
    })
  }
];

// ==================== 付款计划数据 ====================

/** 付款计划数据 */
const paymentPlanData = ref<PaymentPlanItem[]>([
  {
    totalBatch: 1,
    currentBatch: 1,
    paymentRatio: 0,
    paymentAmount: 0,
    paymentCondition: '',
    paymentMethod: '',
    acceptanceStandard: '',
    settlementMethod: '',
    accountPeriod: '',
    taskTime: '',
    paymentReminder: '',
    remark: '',
    status: 'pending'
  }
]);

// ==================== 方法定义 ====================

/**
 * 加载合同编号
 */
async function loadContractNo() {
  try {
    const no = await fetchContractNo();
    contractNo.value = no;
    formData.contractNo = no;
  } catch (error) {
    console.error('获取合同编号失败:', error);
  }
}

/**
 * 加载合同详情
 */
async function loadContractDetail() {
  if (!contractId.value) return;
  
  loading.value = true;
  try {
    const res = await fetchContractDetail(contractId.value);
    
    // 填充表单数据
    formData.id = res.id;
    formData.title = res.title || res.name || '';
    formData.name = res.title || res.name || '';
    formData.content = res.content || '';
    formData.important = res.important || '';
    formData.remarks = res.remarks || '';
    formData.type = res.type;
    formData.paymentType = res.paymentType;
    formData.contractMoney = res.contractMoney || res.amount || 0;
    formData.partyA = res.partyA || '';
    formData.partyB = res.partyB || '';
    formData.partyC = res.partyC || '';
    formData.partyD = res.partyD || '';
    formData.purchase = res.purchase || '';
    formData.reminder = res.reminder || '0';
    formData.beforeDay = res.beforeDay || 0;
    formData.beforeCautionMember = res.beforeCautionMember || '';
    formData.beforeNum = res.beforeNum || '';
    formData.out = res.out || '0';
    formData.outCautionMember = res.outCautionMember || '';
    formData.outNum = res.outNum || '';
    formData.quality = res.quality || '0';
    formData.qualityCount = res.qualityCount || 0;
    formData.qualityUnit = res.qualityUnit || '';
    formData.qualityStartDate = res.qualityStartDate || '';
    formData.qualityNum = res.qualityNum || 0;
    formData.qualityMember = res.qualityMember || '';
    formData.receipt = res.receipt || '';
    formData.verification = res.verification || '';
    formData.related = res.related || '';
    
    // 处理日期
    if (res.startTime && res.endTime) {
      contractDateRange.value = [
        dayjs(res.startTime).valueOf(),
        dayjs(res.endTime).valueOf()
      ];
    }
    if (res.signTime) {
      signDate.value = dayjs(res.signTime).valueOf();
    }
    if (res.qualityStartDate) {
      qualityStartDate.value = dayjs(res.qualityStartDate).valueOf();
    }
    
    // 处理负责人
    if (res.principal) {
      principalList.value = [{
        id: res.principal,
        name: res.principalName || '',
        photo: res.principalImage || ''
      }];
      formData.principal = res.principal;
    }
    
    // 处理合同成员
    if (res.contractMember && res.contractMember.length > 0) {
      contractMemberList.value = res.contractMember.map(m => ({
        id: m.userId,
        name: m.userName,
        photo: m.userImage || ''
      }));
      formData.contractMember = res.contractMember.map(m => ({
        userId: m.userId,
        type: 0
      }));
    }
    
    // 处理抄送成员
    if (res.cCpersonnel && res.cCpersonnel.length > 0) {
      ccPersonnelList.value = res.cCpersonnel.map(c => ({
        id: c.userId,
        name: c.userName,
        photo: c.userImage || ''
      }));
      formData.cCpersonnel = res.cCpersonnel.map(c => ({
        userId: c.userId,
        type: 1
      }));
    }
    
    // 处理附件
    if (res.fileList && res.fileList.length > 0) {
      formData.fileList = res.fileList.map(f => ({
        fileName: f.fileName,
        filePath: f.filePath
      }));
      uploadFileList.value = res.fileList.map(f => ({
        id: f.id,
        name: f.fileName,
        status: 'finished'
      }));
    }
    
    // 处理子合同
    if (res.subclassList && res.subclassList.length > 0) {
      subclassList.value = res.subclassList.map(s => s.id || '');
    }
    
    // 处理付款计划
    if (res.paymentPlanList && res.paymentPlanList.length > 0) {
      paymentPlanData.value = res.paymentPlanList;
    }
    
    pageTitle.value = '编辑合同';
  } catch (error) {
    message.error('加载合同详情失败');
    console.error('Contract detail load error:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 保存合同
 */
async function handleSave() {
  // 验证必填项
  if (!formData.title && !formData.name) {
    message.error('请输入合同标题');
    return;
  }
  
  if (!contractDateRange.value || contractDateRange.value.length !== 2) {
    message.error('请选择合同起止时间');
    return;
  }
  
  saving.value = true;
  loadingBar.start();
  
  try {
    // 处理日期
    if (contractDateRange.value && contractDateRange.value.length === 2) {
      formData.startTime = dayjs(contractDateRange.value[0]).format('YYYY-MM-DD');
      formData.endTime = dayjs(contractDateRange.value[1]).format('YYYY-MM-DD');
      // 计算合同期限
      formData.autoTime = calculateDuration(
        dayjs(contractDateRange.value[0]).format('YYYY-MM-DD'),
        dayjs(contractDateRange.value[1]).format('YYYY-MM-DD')
      );
    }
    
    if (signDate.value) {
      formData.signTime = dayjs(signDate.value).format('YYYY-MM-DD');
    }
    
    if (qualityStartDate.value) {
      formData.qualityStartDate = dayjs(qualityStartDate.value).format('YYYY-MM-DD');
    }
    
    // 处理负责人
    if (principalList.value.length > 0) {
      formData.principal = principalList.value[0].id;
    }
    
    // 处理合同成员
    formData.contractMember = contractMemberList.value.map(m => ({
      userId: m.id,
      type: 0
    }));
    
    // 处理抄送成员
    formData.cCpersonnel = ccPersonnelList.value.map(c => ({
      userId: c.id,
      type: 1
    }));
    
    // 处理子合同
    formData.subclassList = subclassList.value.map(id => ({ contractId: id }));
    
    if (isEdit.value && contractId.value) {
      // 更新合同
      await fetchContractUpdate(contractId.value, formData);
      message.success('更新成功');
    } else {
      // 创建合同
      await fetchContractCreate(formData);
      message.success('创建成功');
    }
    
    emit('success');
    router.push({ name: 'oa_contract_list' });
  } catch (error) {
    message.error(isEdit.value ? '更新失败' : '创建失败');
    console.error('Contract save error:', error);
  } finally {
    saving.value = false;
    loadingBar.finish();
  }
}

/**
 * 取消
 */
function handleCancel() {
  router.push({ name: 'oa_contract_list' });
}

/**
 * 打开人员选择器
 */
function openUserSelector(type: 'principal' | 'member' | 'cc') {
  userSelectorType.value = type;
  userSelectLimit.value = type === 'principal' ? 1 : 0;
  showUserSelector.value = true;
}

/**
 * 选择人员回调
 */
function handleUserSelect(users: Array<{ id: string; name: string; photo: string }>) {
  switch (userSelectorType.value) {
    case 'principal':
      principalList.value = users;
      break;
    case 'member':
      contractMemberList.value = users;
      break;
    case 'cc':
      ccPersonnelList.value = users;
      break;
  }
  showUserSelector.value = false;
}

/**
 * 移除人员
 */
function removeUser(type: 'principal' | 'member' | 'cc', index: number) {
  switch (type) {
    case 'principal':
      principalList.value = [];
      break;
    case 'member':
      contractMemberList.value.splice(index, 1);
      break;
    case 'cc':
      ccPersonnelList.value.splice(index, 1);
      break;
  }
}

/**
 * 上传文件
 */
async function handleUpload(options: { file: File }) {
  uploadLoading.value = true;
  
  try {
    const formDataUpload = new FormData();
    formDataUpload.append('file', options.file);
    formDataUpload.append('direName', 'contract');
    
    const res = await fetchContractUpload(formDataUpload);
    
    formData.fileList = formData.fileList || [];
    formData.fileList.push({
      fileName: res.fileName,
      filePath: res.filePath
    });
    
    uploadFileList.value.push({
      name: res.fileName,
      status: 'finished'
    });
    
    message.success('上传成功');
  } catch (error) {
    message.error('上传失败');
    throw error;
  } finally {
    uploadLoading.value = false;
  }
}

/**
 * 移除附件
 */
async function handleRemoveFile(index: number) {
  const file = formData.fileList?.[index];
  if (file?.id) {
    try {
      await fetchContractDeleteFile({ fileId: file.id });
    } catch (error) {
      console.error('Delete file error:', error);
    }
  }
  
  formData.fileList?.splice(index, 1);
  uploadFileList.value.splice(index, 1);
  message.success('删除成功');
}

/**
 * 添加付款计划行
 */
function addPaymentPlan() {
  paymentPlanData.value.push({
    totalBatch: paymentPlanData.value.length + 1,
    currentBatch: paymentPlanData.value.length + 1,
    paymentRatio: 0,
    paymentAmount: 0,
    paymentCondition: '',
    paymentMethod: '',
    acceptanceStandard: '',
    settlementMethod: '',
    accountPeriod: '',
    taskTime: '',
    paymentReminder: '',
    remark: '',
    status: 'pending'
  });
}

/**
 * 删除付款计划行
 */
function deletePaymentPlan(index: number) {
  paymentPlanData.value.splice(index, 1);
  // 重新计算总批次
  paymentPlanData.value.forEach((item, idx) => {
    item.totalBatch = paymentPlanData.value.length;
  });
}

/**
 * 计算合同期限
 */
function calculateDuration(startDate: string, endDate: string): string {
  const start = dayjs(startDate);
  const end = dayjs(endDate);
  
  const years = end.diff(start, 'year');
  const months = end.diff(start, 'month') % 12;
  const days = end.diff(start, 'day') % 30;
  
  let result = '';
  if (years > 0) result += `${years}年`;
  if (months > 0) result += `${months}月`;
  if (days > 0) result += `${days}天`;
  
  return result || '0天';
}

/**
 * 金额转大写
 */
function amountToChinese(amount: number | undefined): string {
  if (!amount) return '';
  
  const cnNums = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  const cnIntRadice = ['', '拾', '佰', '仟'];
  const cnIntUnits = ['', '万', '亿', '兆'];
  const cnDecUnits = ['角', '分'];
  const cnInteger = '整';
  const cnIntLast = '元';
  
  const maxNum = 9999999999999999.99;
  
  if (amount >= maxNum) return '';
  
  if (amount === 0) {
    return cnNums[0] + cnIntLast + cnInteger;
  }
  
  let integerNum = Math.floor(amount);
  let decimalNum = Math.round((amount - integerNum) * 100);
  
  let result = '';
  
  // 整数部分
  if (integerNum > 0) {
    let zeroCount = 0;
    const IntLen = integerNum.toString().length;
    
    for (let i = 0; i < IntLen; i++) {
      const n = integerNum.toString()[i];
      const p = IntLen - i - 1;
      const q = Math.floor(p / 4);
      const m = p % 4;
      
      if (n === '0') {
        zeroCount++;
      } else {
        if (zeroCount > 0) {
          result += cnNums[0];
        }
        zeroCount = 0;
        result += cnNums[parseInt(n)] + cnIntRadice[m];
      }
      
      if (m === 0 && zeroCount < 4) {
        result += cnIntUnits[q];
      }
    }
    result += cnIntLast;
  }
  
  // 小数部分
  if (decimalNum > 0) {
    const decLen = decimalNum.toString().length;
    for (let i = 0; i < decLen; i++) {
      const n = decimalNum.toString()[i];
      if (n !== '0') {
        result += cnNums[parseInt(n)] + cnDecUnits[i];
      }
    }
  } else {
    result += cnInteger;
  }
  
  return result;
}

/**
 * 删除相关数据
 */
function removeRelated(index: number) {
  relatedList.value.splice(index, 1);
}

// ==================== 生命周期 ====================

onMounted(async () => {
  if (isEdit.value) {
    await loadContractDetail();
  } else {
    await loadContractNo();
    // 默认添加当前用户为负责人
    const userInfo = JSON.parse(localStorage.getItem('pro__USER_INFO') || '{}');
    if (userInfo?.value?.id) {
      principalList.value = [{
        id: userInfo.value.id,
        name: userInfo.value.name,
        photo: userInfo.value.photo
      }];
    }
  }
});

/**
 * 监听路由变化
 */
watch(
  () => route.query,
  async (query) => {
    if (query.type === 'edit' && query.id) {
      await loadContractDetail();
    }
  }
);
</script>

<template>
  <div class="add-contract-container">
    <!-- 页面标题 -->
    <n-card class="title-card" :bordered="false">
      <div class="page-header">
        <div class="header-left">
          <n-button text @click="handleCancel">
            <template #icon>
              <n-icon :component="CloseOutline" aria-hidden="true" />
            </template>
          </n-button>
          <span class="page-title">{{ pageTitle }}</span>
        </div>
        <div class="header-right">
          <n-space>
            <n-button @click="handleCancel">取消</n-button>
            <n-button type="primary" :loading="saving" @click="handleSave">
              <template #icon>
                <n-icon :component="SaveOutline" aria-hidden="true" />
              </template>
              保存
            </n-button>
          </n-space>
        </div>
      </div>
    </n-card>

    <!-- 表单区域 -->
    <n-card class="form-card" :bordered="false">
      <n-tabs type="line" animated v-model:value="currentTab">
        <!-- 基本信息 -->
        <n-tab-pane name="basic" tab="基本信息">
          <n-grid :cols="3" :x-gap="24" :y-gap="16">
            <!-- 合同标题 -->
            <n-gi :span="2">
              <n-form-item label="合同标题" required>
                <n-input
                  v-model:value="formData.title"
                  placeholder="请输入合同标题"
                  clearable
                />
              </n-form-item>
            </n-gi>

            <!-- 合同编号 -->
            <n-gi>
              <n-form-item label="合同编号">
                <n-input
                  :value="contractNo"
                  placeholder="自动生成"
                  readonly
                />
              </n-form-item>
            </n-gi>

            <!-- 付款类型 -->
            <n-gi>
              <n-form-item label="付款类型">
                <n-select
                  v-model:value="formData.paymentType"
                  :options="PAYMENT_TYPE_OPTIONS"
                  placeholder="请选择"
                />
              </n-form-item>
            </n-gi>

            <!-- 合同类型 -->
            <n-gi>
              <n-form-item label="合同类型">
                <n-select
                  v-model:value="formData.type"
                  :options="CONTRACT_TYPE_OPTIONS"
                  placeholder="请选择"
                />
              </n-form-item>
            </n-gi>

            <!-- 采购来源 -->
            <n-gi>
              <n-form-item label="采购来源">
                <n-select
                  v-model:value="formData.purchase"
                  :options="purchaseOptions"
                  placeholder="请选择"
                  clearable
                />
              </n-form-item>
            </n-gi>

            <!-- 签署日期 -->
            <n-gi>
              <n-form-item label="签署日期">
                <n-date-picker
                  v-model:value="signDate"
                  type="date"
                  placeholder="选择日期"
                  style="width: 100%"
                  clearable
                />
              </n-form-item>
            </n-gi>

            <!-- 合同金额 -->
            <n-gi>
              <n-form-item label="合同金额">
                <n-input-group>
                  <n-input
                    v-model:value="formData.contractMoney"
                    placeholder="请输入金额"
                    clearable
                    style="width: 60%"
                  />
                  <n-input-group-label style="width: 40%">
                    {{ amountToChinese(formData.contractMoney) }}
                  </n-input-group-label>
                </n-input-group>
              </n-form-item>
            </n-gi>

            <!-- 起止时间 -->
            <n-gi :span="2">
              <n-form-item label="起止时间" required>
                <n-date-picker
                  v-model:value="contractDateRange"
                  type="daterange"
                  placeholder="选择时间范围"
                  style="width: 100%"
                  clearable
                />
                <span v-if="formData.autoTime" class="duration-text">
                  ({{ formData.autoTime }})
                </span>
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- 人员信息 -->
        <n-tab-pane name="person" tab="人员信息">
          <n-grid :cols="3" :x-gap="24" :y-gap="16">
            <!-- 合同负责人 -->
            <n-gi :span="3">
              <n-form-item label="合同负责人">
                <n-space>
                  <div
                    v-for="(user, index) in principalList"
                    :key="user.id"
                    class="user-item"
                  >
                    <n-avatar :src="user.photo" :size="48" round />
                    <div class="user-name">{{ user.name }}</div>
                    <n-button
                      text
                      type="error"
                      size="small"
                      @click="removeUser('principal', index)"
                    >
                      <template #icon>
                        <n-icon :component="RemoveCircleOutline" aria-hidden="true" />
                      </template>
                    </n-button>
                  </div>
                  <div class="add-user-btn" @click="openUserSelector('principal')" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                    <n-icon :component="PlusOutline" :size="24" aria-hidden="true" />
                    <span>添加</span>
                  </div>
                </n-space>
              </n-form-item>
            </n-gi>

            <!-- 合同成员 -->
            <n-gi :span="3">
              <n-form-item label="合同成员">
                <n-space>
                  <div
                    v-for="(user, index) in contractMemberList"
                    :key="user.id"
                    class="user-item"
                  >
                    <n-avatar :src="user.photo" :size="48" round />
                    <div class="user-name">{{ user.name }}</div>
                    <n-button
                      text
                      type="error"
                      size="small"
                      @click="removeUser('member', index)"
                    >
                      <template #icon>
                        <n-icon :component="RemoveCircleOutline" aria-hidden="true" />
                      </template>
                    </n-button>
                  </div>
                  <div class="add-user-btn" @click="openUserSelector('member')" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                    <n-icon :component="PlusOutline" :size="24" aria-hidden="true" />
                    <span>添加</span>
                  </div>
                </n-space>
              </n-form-item>
            </n-gi>

            <!-- 抄送成员 -->
            <n-gi :span="3">
              <n-form-item label="抄送成员">
                <n-space>
                  <div
                    v-for="(user, index) in ccPersonnelList"
                    :key="user.id"
                    class="user-item"
                  >
                    <n-avatar :src="user.photo" :size="48" round />
                    <div class="user-name">{{ user.name }}</div>
                    <n-button
                      text
                      type="error"
                      size="small"
                      @click="removeUser('cc', index)"
                    >
                      <template #icon>
                        <n-icon :component="RemoveCircleOutline" aria-hidden="true" />
                      </template>
                    </n-button>
                  </div>
                  <div class="add-user-btn" @click="openUserSelector('cc')" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                    <n-icon :component="PlusOutline" :size="24" aria-hidden="true" />
                    <span>添加</span>
                  </div>
                </n-space>
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- 相对方信息 -->
        <n-tab-pane name="party" tab="相对方信息">
          <n-grid :cols="2" :x-gap="24" :y-gap="16">
            <!-- 甲方 -->
            <n-gi>
              <n-form-item label="甲方">
                <n-input
                  v-model:value="formData.partyA"
                  placeholder="请输入甲方名称"
                  clearable
                />
              </n-form-item>
            </n-gi>

            <!-- 乙方 -->
            <n-gi>
              <n-form-item label="乙方">
                <n-input
                  v-model:value="formData.partyB"
                  placeholder="请输入乙方名称"
                  clearable
                />
              </n-form-item>
            </n-gi>

            <!-- 丙方 -->
            <n-gi>
              <n-form-item label="丙方">
                <n-input
                  v-model:value="formData.partyC"
                  placeholder="请输入丙方名称"
                  clearable
                />
              </n-form-item>
            </n-gi>

            <!-- 丁方 -->
            <n-gi>
              <n-form-item label="丁方">
                <n-input
                  v-model:value="formData.partyD"
                  placeholder="请输入丁方名称"
                  clearable
                />
              </n-form-item>
            </n-gi>
          </n-grid>
        </n-tab-pane>

        <!-- 合同内容 -->
        <n-tab-pane name="content" tab="合同内容">
          <!-- 主要内容 -->
          <n-form-item label="主要内容">
            <n-input
              v-model:value="formData.content"
              type="textarea"
              placeholder="请输入主要内容"
              :rows="4"
            />
          </n-form-item>

          <!-- 重要条款 -->
          <n-form-item label="重要条款">
            <n-input
              v-model:value="formData.important"
              type="textarea"
              placeholder="请输入重要条款"
              :rows="4"
            />
          </n-form-item>

          <!-- 说明备注 -->
          <n-form-item label="说明备注">
            <n-input
              v-model:value="formData.remarks"
              type="textarea"
              placeholder="请输入说明备注"
              :rows="4"
            />
          </n-form-item>
        </n-tab-pane>

        <!-- 附件管理 -->
        <n-tab-pane name="attachment" tab="附件管理">
          <n-upload
            v-model:file-list="uploadFileList"
            :custom-request="handleUpload"
            :show-file-list="true"
            multiple
          >
            <n-upload-dragger>
              <div class="upload-content">
                <n-icon :component="CloudUploadOutline" :size="48" aria-hidden="true" />
                <p class="upload-text">点击或拖拽文件到此处上传</p>
                <p class="upload-hint">支持 Word、Excel、PDF、图片等文件</p>
              </div>
            </n-upload-dragger>
          </n-upload>
          
          <!-- 已上传文件列表 -->
          <div v-if="uploadFileList.length > 0" class="file-list">
            <div
              v-for="(file, index) in uploadFileList"
              :key="index"
              class="file-item"
            >
              <n-icon :component="DocumentOutline" :size="16" aria-hidden="true" />
              <span class="file-name">{{ file.name }}</span>
              <n-button
                text
                type="error"
                size="small"
                @click="handleRemoveFile(index)"
              >
                <template #icon>
                  <n-icon :component="TrashOutline" aria-hidden="true" />
                </template>
              </n-button>
            </div>
          </div>
        </n-tab-pane>

        <!-- 提醒设置 -->
        <n-tab-pane name="reminder" tab="提醒设置">
          <n-card title="提醒设置" size="small">
            <n-space vertical :size="12">
              <n-form-item label="启用提醒">
                <n-switch v-model:value="reminderEnabled" />
              </n-form-item>

              <template v-if="reminderEnabled">
                <n-grid :cols="3" :x-gap="24">
                  <!-- 到期前提醒 -->
                  <n-gi>
                    <n-form-item label="到期前提醒">
                      <n-space vertical>
                        <n-space>
                          <span>提前</span>
                          <n-input-number
                            v-model:value="formData.beforeDay"
                            :min="0"
                            style="width: 80px"
                          />
                          <span>天</span>
                        </n-space>
                        <n-select
                          v-model:value="formData.beforeCautionMember"
                          :options="cautionMemberOptions"
                          placeholder="提醒人员"
                          clearable
                        />
                        <n-select
                          v-model:value="formData.beforeNum"
                          :options="remindNumOptions"
                          placeholder="提醒频次"
                          clearable
                        />
                      </n-space>
                    </n-form-item>
                  </n-gi>

                  <!-- 超期提醒 -->
                  <n-gi>
                    <n-form-item label="超期提醒">
                      <n-space vertical>
                        <n-checkbox
                          :checked="formData.out === '1'"
                          @update:checked="val => { formData.out = val ? '1' : '0'; }"
                        >
                          启用超期提醒
                        </n-checkbox>
                        <n-select
                          v-model:value="formData.outCautionMember"
                          :options="cautionMemberOptions"
                          placeholder="提醒人员"
                          clearable
                        />
                        <n-select
                          v-model:value="formData.outNum"
                          :options="remindNumOptions"
                          placeholder="提醒频次"
                          clearable
                        />
                      </n-space>
                    </n-form-item>
                  </n-gi>

                  <!-- 质保提醒 -->
                  <n-gi>
                    <n-form-item label="质保提醒">
                      <n-space vertical>
                        <n-checkbox v-model:checked="qualityEnabled">
                          启用质保提醒
                        </n-checkbox>
                        <n-space>
                          <n-input-number
                            v-model:value="formData.qualityCount"
                            :min="0"
                            placeholder="质保期"
                            style="width: 80px"
                          />
                          <n-select
                            v-model:value="formData.qualityUnit"
                            :options="qualityUnitOptions"
                            placeholder="单位"
                            style="width: 80px"
                          />
                        </n-space>
                        <n-select
                          v-model:value="formData.qualityMember"
                          :options="cautionMemberOptions"
                          placeholder="提醒人员"
                          clearable
                        />
                      </n-space>
                    </n-form-item>
                  </n-gi>
                </n-grid>
              </template>
            </n-space>
          </n-card>
        </n-tab-pane>

        <!-- 付款计划 -->
        <n-tab-pane name="payment" tab="付款计划">
          <n-card title="付款计划" size="small">
            <template #header-extra>
              <n-button type="primary" size="small" @click="addPaymentPlan">
                <template #icon>
                  <n-icon :component="PlusOutline" aria-hidden="true" />
                </template>
                添加批次
              </n-button>
            </template>
            
            <n-data-table
              :columns="paymentPlanColumns"
              :data="paymentPlanData"
              :pagination="false"
              :row-key="(row: PaymentPlanItem, index: number) => index"
              bordered
              size="small"
            />
          </n-card>
        </n-tab-pane>
      </n-tabs>
    </n-card>

    <!-- 人员选择器弹窗 -->
    <n-modal
      v-model:show="showUserSelector"
      preset="dialog"
      title="选择人员"
      style="width: 800px"
    >
      <div class="user-selector-content">
        <n-alert type="info" style="margin-bottom: 16px">
          请选择人员
        </n-alert>
        <n-input
          placeholder="搜索人员..."
          clearable
          style="margin-bottom: 16px"
        />
        <!-- 实际项目中这里应该接入人员选择组件 -->
        <n-empty description="人员选择组件需要接入公司人员系统" />
      </div>
      <template #action>
        <n-space justify="end">
          <n-button @click="showUserSelector = false">取消</n-button>
          <n-button type="primary" @click="handleUserSelect([])">确定</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.add-contract-container {
  padding: 16px;
  min-height: 100%;
}

/* 标题卡片 */
.title-card {
  margin-bottom: 12px;
  border-radius: 8px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

/* 表单卡片 */
.form-card {
  border-radius: 8px;
}

/* 人员样式 */
.user-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  position: relative;
}

.user-name {
  font-size: 12px;
  color: #333;
  text-align: center;
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.add-user-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 64px;
  height: 80px;
  border: 1px dashed #d9d9d9;
  border-radius: 8px;
  cursor: pointer;
  color: #999;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.add-user-btn:hover {
  border-color: #1890ff;
  color: #1890ff;
}

.add-user-btn span {
  font-size: 12px;
}

/* 期限文本 */
.duration-text {
  margin-left: 8px;
  color: #999;
  font-size: 12px;
}

/* 上传样式 */
.upload-content {
  padding: 32px;
  text-align: center;
}

.upload-text {
  margin-top: 8px;
  font-size: 14px;
  color: #333;
}

.upload-hint {
  margin-top: 4px;
  font-size: 12px;
  color: #999;
}

/* 文件列表 */
.file-list {
  margin-top: 16px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin-bottom: 8px;
}

.file-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 人员选择器 */
.user-selector-content {
  min-height: 300px;
}

/* 响应式 */
@media (max-width: 768px) {
  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
}
</style>

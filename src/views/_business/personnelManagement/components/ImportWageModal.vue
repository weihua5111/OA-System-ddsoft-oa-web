<script setup lang="ts">
/**
 * 工资导入向导弹窗
 * FlowEngine 人事管理模块
 * 功能：Excel导入向导、字段映射、错误预览、批量导入
 * 特性：完整的步骤向导，支持字段映射、错误提示、导入模板下载
 */
import { defineOptions } from 'vue';
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NPopconfirm,
  NProgress,
  NResult,
  NSelect,
  NSpace,
  NSpin,
  NStep,
  NSteps,
  NTag,
  NUpload,
  NUploadDragger,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import { fetchWageItems, saveWageItems } from '@/service/api/modules/personnel';
import type { WageItemPO } from '@/types/api/personnel';

// 服务层未迁移工资 Excel 上传/解析接口（uploadWageFile、parseWageExcel）。
// 旧代码引用未定义标识符，运行时调用即 ReferenceError；保留同名局部声明维持失败语义，待服务层补齐。
// 返回类型按调用处读取的最小结构声明（reject 实现不变），避免 Promise<never> 访问 .data 报错
const uploadWageFile = (_formData: FormData): Promise<{ data?: { relativeUrl?: string; url?: string } }> =>
  Promise.reject(new Error('uploadWageFile 服务接口尚未迁移'));
const parseWageExcel = (
  _params: { fileUrl: string; wageId?: string }
): Promise<{ data?: { rows?: Record<string, unknown>[]; headers?: string[] } }> =>
  Promise.reject(new Error('parseWageExcel 服务接口尚未迁移'));

const props = defineProps<{
  visible: boolean;
  wageId?: string;
  wageTitle?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

defineOptions({ name: 'ImportWageModal' });

const message = useMessage();

// 当前步骤
const currentStep = ref(0);
const steps = [
  { title: '上传文件', description: '选择Excel文件' },
  { title: '字段映射', description: '映射Excel列' },
  { title: '数据预览', description: '检查导入数据' },
  { title: '导入完成', description: '确认导入' }
];

// 加载状态
const uploadLoading = ref(false);
const parseLoading = ref(false);
const importLoading = ref(false);

// 文件信息
const uploadedFile = ref<{
  name: string;
  url: string;
  relativeUrl?: string;
} | null>(null);

// 解析后的数据
const parsedData = ref<Record<string, any>[]>([]);
const originalHeaders = ref<string[]>([]);

// 字段映射配置
const fieldMapping = ref<Record<string, string>>({});

// 错误数据
const errorRows = ref<{ row: number; field: string; message: string }[]>([]);

// 验证后的数据
const validatedData = ref<Record<string, any>[]>([]);

// 导入结果
const importResult = ref<{
  successCount: number;
  failCount: number;
  totalCount: number;
} | null>(null);

// 模板字段定义
const templateFields = [
  { key: 'personnelName', label: '员工姓名', required: true, type: 'string' },
  { key: 'phone', label: '手机号', required: false, type: 'string' },
  { key: 'departmentName', label: '部门', required: false, type: 'string' },
  { key: 'year', label: '年', required: true, type: 'number' },
  { key: 'month', label: '月', required: true, type: 'number' },
  { key: 'attendanceDays', label: '出勤天数', required: true, type: 'number' },
  { key: 'basePay', label: '基本工资', required: true, type: 'number' },
  { key: 'meritPay', label: '绩效工资', required: false, type: 'number' },
  { key: 'bonus', label: '奖金', required: false, type: 'number' },
  { key: 'overtimePay', label: '加班费', required: false, type: 'number' },
  { key: 'mealAllowance', label: '餐补', required: false, type: 'number' },
  { key: 'trafficAllowance', label: '交通补贴', required: false, type: 'number' },
  { key: 'communicationAllowance', label: '通讯补贴', required: false, type: 'number' },
  { key: 'positionAllowance', label: '岗位津贴', required: false, type: 'number' },
  { key: 'fullAttendanceAllowance', label: '全勤奖', required: false, type: 'number' },
  { key: 'otherAllowance', label: '其他补贴', required: false, type: 'number' },
  { key: 'socialSecurity', label: '社保扣款', required: false, type: 'number' },
  { key: 'providentFund', label: '公积金', required: false, type: 'number' },
  { key: 'individualTax', label: '个税', required: false, type: 'number' },
  { key: 'lateDeduction', label: '迟到扣款', required: false, type: 'number' },
  { key: 'absenceDeduction', label: '缺勤扣款', required: false, type: 'number' },
  { key: 'punishment', label: '罚款', required: false, type: 'number' },
  { key: 'otherDeduction', label: '其他扣款', required: false, type: 'number' },
  { key: 'remarks', label: '备注', required: false, type: 'string' }
];

// 可选导出字段
const exportFieldOptions = templateFields.map(f => ({
  label: f.label,
  value: f.key
}));

const selectedExportFields = ref<string[]>(templateFields.map(f => f.key));

// 预览列
const previewColumns = computed<DataTableColumns<Record<string, any>>>(() => {
  const cols: DataTableColumns<Record<string, any>> = [{ title: '行号', key: '_rowIndex', width: 70, fixed: 'left' }];
  if (uploadedFile.value) {
    originalHeaders.value.forEach(header => {
      cols.push({
        title: header,
        key: header,
        width: 120,
        ellipsis: { tooltip: true }
      });
    });
  }
  return cols;
});

// 验证后的预览列
const validatedColumns = computed<DataTableColumns<Record<string, any>>>(() => {
  const cols: DataTableColumns<Record<string, any>> = [
    { title: '行号', key: '_rowIndex', width: 70, fixed: 'left' },
    { title: '员工姓名', key: 'personnelName', width: 100, fixed: 'left' },
    { title: '部门', key: 'departmentName', width: 120 },
    { title: '出勤天数', key: 'attendanceDays', width: 90, align: 'center' },
    { title: '基本工资', key: 'basePay', width: 100, render: r => `¥${(r.basePay || 0).toFixed(2)}` },
    { title: '绩效工资', key: 'meritPay', width: 100, render: r => `¥${(r.meritPay || 0).toFixed(2)}` },
    { title: '奖金', key: 'bonus', width: 90, render: r => `¥${(r.bonus || 0).toFixed(2)}` },
    { title: '应发合计', key: 'netPay', width: 100, render: r => `¥${(r.netPay || 0).toFixed(2)}` },
    { title: '社保', key: 'socialSecurity', width: 90, render: r => `¥${(r.socialSecurity || 0).toFixed(2)}` },
    { title: '公积金', key: 'providentFund', width: 90, render: r => `¥${(r.providentFund || 0).toFixed(2)}` },
    { title: '个税', key: 'individualTax', width: 90, render: r => `¥${(r.individualTax || 0).toFixed(2)}` },
    {
      title: '实发工资',
      key: 'realPay',
      width: 110,
      render: r => h('span', { style: 'font-weight: 700; color: #18a058' }, `¥${(r.realPay || 0).toFixed(2)}`)
    },
    {
      title: '状态',
      key: '_status',
      width: 80,
      fixed: 'right',
      render: r => {
        if (r._error) {
          return h(NTag, { type: 'error', size: 'small' }, { default: () => '错误' });
        }
        return h(NTag, { type: 'success', size: 'small' }, { default: () => '正常' });
      }
    }
  ];
  return cols;
});

// 错误列表列
const errorColumns: DataTableColumns<{ row: number; field: string; message: string }> = [
  { title: '行号', key: 'row', width: 80, align: 'center' },
  { title: '字段', key: 'field', width: 120 },
  { title: '错误信息', key: 'message' }
];

// 预览数据（添加行号）
const previewData = computed(() => {
  return parsedData.value.map((row, index) => ({
    ...row,
    _rowIndex: index + 2 // Excel行号从2开始（第1行是表头）
  }));
});

// 验证后的数据
const validatedPreviewData = computed(() => {
  return validatedData.value.map((row, index) => ({
    ...row,
    _rowIndex: index + 2,
    _error: errorRows.value.some(e => e.row === index + 2)
  }));
});

// 统计信息
const statsInfo = computed(() => ({
  total: parsedData.value.length,
  valid: validatedData.value.length - errorRows.value.length,
  errors: errorRows.value.length
}));

const formatMoney = (value?: number) => {
  return (value || 0).toFixed(2);
};

// 处理文件上传
async function handleFileUpload(options: { file: UploadFileInfo }) {
  const file = options.file;
  if (!file.file) {
    message.warning('请选择文件');
    return;
  }

  uploadLoading.value = true;
  try {
    const formData = new FormData();
    formData.append('file', file.file as File);
    formData.append('wageId', props.wageId || '');

    const res = await uploadWageFile(formData);
    uploadedFile.value = {
      name: file.name,
      url: URL.createObjectURL(file.file as File),
      relativeUrl: res.data?.relativeUrl || res.data?.url
    };
    message.success('文件上传成功');
  } catch (error: any) {
    message.error(error.message || '文件上传失败');
  } finally {
    uploadLoading.value = false;
  }
}

// 删除已上传文件
function handleRemoveFile() {
  uploadedFile.value = null;
  parsedData.value = [];
  originalHeaders.value = [];
  fieldMapping.value = {};
  errorRows.value = [];
  validatedData.value = [];
}

// 下一步
async function handleNext() {
  if (currentStep.value === 0) {
    // 步骤1：上传文件后解析
    if (!uploadedFile.value?.relativeUrl) {
      message.warning('请先上传文件');
      return;
    }
    await parseExcelFile();
  } else if (currentStep.value === 1) {
    // 步骤2：验证字段映射
    if (!validateMapping()) {
      return;
    }
    await validateData();
  } else if (currentStep.value === 2) {
    // 步骤3：确认导入
    if (errorRows.value.length > 0) {
      message.warning('存在错误数据，请修正后再导入');
      return;
    }
    await confirmImport();
  }
  currentStep.value++;
}

// 上一步
function handlePrev() {
  currentStep.value--;
}

// 解析Excel文件
async function parseExcelFile() {
  parseLoading.value = true;
  try {
    const res = await parseWageExcel({
      fileUrl: uploadedFile.value!.relativeUrl!,
      wageId: props.wageId
    });

    parsedData.value = res.data?.rows || [];
    originalHeaders.value = res.data?.headers || [];

    // 自动尝试映射字段
    autoMapping();

    message.success(`解析成功，共 ${parsedData.value.length} 条数据`);
  } catch (error: any) {
    message.error(error.message || '文件解析失败');
  } finally {
    parseLoading.value = false;
  }
}

// 自动映射字段
function autoMapping() {
  const mapping: Record<string, string> = {};
  const headerMap: Record<string, string[]> = {
    personnelName: ['姓名', '员工姓名', 'name', 'personnelName'],
    phone: ['手机', '手机号', '电话', 'phone'],
    departmentName: ['部门', 'department', 'departmentName'],
    year: ['年', 'year'],
    month: ['月', 'month'],
    attendanceDays: ['出勤天数', '出勤', 'attendanceDays', 'attendance'],
    basePay: ['基本工资', 'basePay', 'base'],
    meritPay: ['绩效工资', '绩效', 'meritPay', 'performance'],
    bonus: ['奖金', 'bonus', 'reward'],
    overtimePay: ['加班费', 'overtimePay', 'overtime'],
    mealAllowance: ['餐补', '餐费补贴', 'mealAllowance', 'meal'],
    trafficAllowance: ['交通补贴', '交通', 'trafficAllowance', 'traffic'],
    communicationAllowance: ['通讯补贴', '通讯', 'communicationAllowance', 'communication'],
    positionAllowance: ['岗位津贴', '岗位', 'positionAllowance', 'position'],
    fullAttendanceAllowance: ['全勤奖', '全勤', 'fullAttendanceAllowance'],
    otherAllowance: ['其他补贴', '其他', 'otherAllowance'],
    socialSecurity: ['社保', '社保扣款', 'socialSecurity'],
    providentFund: ['公积金', 'providentFund', 'housingFund'],
    individualTax: ['个税', '个人所得税', 'individualTax', 'tax'],
    lateDeduction: ['迟到扣款', '迟到', 'lateDeduction'],
    absenceDeduction: ['缺勤扣款', '缺勤', 'absenceDeduction'],
    punishment: ['罚款', 'punishment', 'fine'],
    otherDeduction: ['其他扣款', '其他', 'otherDeduction'],
    remarks: ['备注', 'remark', 'remarks', 'note']
  };

  // 遍历每个字段找匹配的列名
  for (const [fieldKey, aliases] of Object.entries(headerMap)) {
    for (const header of originalHeaders.value) {
      const normalizedHeader = header.trim().toLowerCase();
      for (const alias of aliases) {
        if (normalizedHeader === alias.toLowerCase() || normalizedHeader.includes(alias.toLowerCase())) {
          mapping[fieldKey] = header;
          break;
        }
      }
      if (mapping[fieldKey]) break;
    }
  }

  fieldMapping.value = mapping;
}

// 验证字段映射
function validateMapping(): boolean {
  const requiredFields = templateFields.filter(f => f.required);
  const missingFields = requiredFields.filter(f => !fieldMapping.value[f.key]);

  if (missingFields.length > 0) {
    message.warning(`请先完成必填字段映射：${missingFields.map(f => f.label).join('、')}`);
    return false;
  }
  return true;
}

// 验证数据
async function validateData() {
  parseLoading.value = true;
  errorRows.value = [];
  validatedData.value = [];

  try {
    // 客户端预验证
    for (let i = 0; i < parsedData.value.length; i++) {
      const row = parsedData.value[i];
      const rowNum = i + 2;
      const rowErrors: { row: number; field: string; message: string }[] = [];

      // 验证必填字段
      for (const field of templateFields.filter(f => f.required)) {
        const header = fieldMapping.value[field.key];
        const value = row[header];
        if (value === undefined || value === null || value === '') {
          rowErrors.push({
            row: rowNum,
            field: field.label,
            message: `${field.label}不能为空`
          });
        } else if (field.type === 'number') {
          const num = Number(value);
          if (isNaN(num)) {
            rowErrors.push({
              row: rowNum,
              field: field.label,
              message: `${field.label}必须为数字`
            });
          }
        }
      }

      if (rowErrors.length === 0) {
        // 构建验证后的数据
        const validatedRow: Record<string, any> = {};
        for (const [fieldKey, header] of Object.entries(fieldMapping.value)) {
          let value = row[header];

          // 类型转换
          const field = templateFields.find(f => f.key === fieldKey);
          if (field?.type === 'number') {
            value = Number(value) || 0;
          }

          validatedRow[fieldKey] = value;
        }

        // 计算应发和实发
        validatedRow.netPay = calculateNetPay(validatedRow);
        validatedRow.realPay = calculateRealPay(validatedRow);

        validatedData.value.push(validatedRow);
      }

      errorRows.value.push(...rowErrors);
    }

    if (errorRows.value.length > 0) {
      message.warning(`发现 ${errorRows.value.length} 个错误，请检查并修正数据`);
    } else {
      message.success('数据验证通过');
    }
  } catch (error: any) {
    message.error(error.message || '数据验证失败');
  } finally {
    parseLoading.value = false;
  }
}

// 计算应发工资
function calculateNetPay(row: Record<string, any>): number {
  return (
    (row.basePay || 0) +
    (row.meritPay || 0) +
    (row.bonus || 0) +
    (row.overtimePay || 0) +
    (row.mealAllowance || 0) +
    (row.trafficAllowance || 0) +
    (row.communicationAllowance || 0) +
    (row.positionAllowance || 0) +
    (row.fullAttendanceAllowance || 0) +
    (row.otherAllowance || 0)
  );
}

// 计算实发工资
function calculateRealPay(row: Record<string, any>): number {
  const netPay = row.netPay || calculateNetPay(row);
  const deduction =
    (row.socialSecurity || 0) +
    (row.providentFund || 0) +
    (row.individualTax || 0) +
    (row.lateDeduction || 0) +
    (row.absenceDeduction || 0) +
    (row.punishment || 0) +
    (row.otherDeduction || 0);
  return netPay - deduction;
}

// 确认导入
async function confirmImport() {
  if (!props.wageId) {
    message.warning('缺少工资单ID');
    return;
  }

  importLoading.value = true;
  try {
    // 转换为WageItemPO格式
    const items: Partial<WageItemPO>[] = validatedData.value.map(row => ({
      wageId: props.wageId,
      personnelName: row.personnelName,
      phone: row.phone,
      departmentName: row.departmentName,
      year: row.year,
      month: row.month,
      attendanceDays: row.attendanceDays,
      basePay: row.basePay,
      meritPay: row.meritPay,
      bonus: row.bonus,
      overtimePay: row.overtimePay,
      mealAllowance: row.mealAllowance,
      trafficAllowance: row.trafficAllowance,
      communicationAllowance: row.communicationAllowance,
      positionAllowance: row.positionAllowance,
      fullAttendanceAllowance: row.fullAttendanceAllowance,
      otherAllowance: row.otherAllowance,
      netPay: row.netPay,
      socialSecurity: row.socialSecurity,
      providentFund: row.providentFund,
      individualTax: row.individualTax,
      lateDeduction: row.lateDeduction,
      absenceDeduction: row.absenceDeduction,
      punishment: row.punishment,
      otherDeduction: row.otherDeduction,
      realPay: row.realPay,
      remarks: row.remarks
    }));

    // saveWageItems 新契约仅接收明细数组，wageId 已在每条 item 中携带
    await saveWageItems(items);

    importResult.value = {
      successCount: validatedData.value.length,
      failCount: errorRows.value.length,
      totalCount: parsedData.value.length
    };

    message.success('导入成功');
    emit('success');
  } catch (error: any) {
    message.error(error.message || '导入失败');
  } finally {
    importLoading.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
  // 重置状态
  setTimeout(() => {
    currentStep.value = 0;
    uploadedFile.value = null;
    parsedData.value = [];
    originalHeaders.value = [];
    fieldMapping.value = {};
    errorRows.value = [];
    validatedData.value = [];
    importResult.value = null;
  }, 300);
}

// 下载模板
function handleDownloadTemplate() {
  const templateContent = generateTemplateContent();
  const blob = new Blob([templateContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = '工资导入模板.csv';
  link.click();
  URL.revokeObjectURL(url);
  message.success('模板下载成功');
}

// 生成模板内容
function generateTemplateContent(): string {
  const headers = templateFields.map(f => f.label);
  const keys = templateFields.map(f => f.key);
  const sampleRows = [
    [
      '张三',
      '13800138000',
      '技术部',
      '2026',
      '4',
      '22',
      '8000',
      '2000',
      '500',
      '0',
      '300',
      '200',
      '100',
      '0',
      '200',
      '0',
      '800',
      '500',
      '300',
      '0',
      '0',
      '0',
      '0',
      '备注示例'
    ],
    [
      '李四',
      '13900139000',
      '市场部',
      '2026',
      '4',
      '20',
      '6000',
      '1500',
      '300',
      '0',
      '300',
      '200',
      '100',
      '0',
      '200',
      '0',
      '700',
      '400',
      '250',
      '0',
      '0',
      '0',
      '0',
      ''
    ]
  ];

  const csvContent = [headers.join(','), ...sampleRows.map(row => row.join(','))].join('\n');

  return `\uFEFF${csvContent}`; // BOM for Excel
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="导入工资数据"
    style="width: 1200px; max-width: 95vw"
    :mask-closable="false"
    @update:show="handleClose"
  >
    <template #header-extra>
      <NSpace>
        <NButton size="small" @click="handleDownloadTemplate">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-ant-design-download-outlined" /></NIcon>
          </template>
          下载模板
        </NButton>
      </NSpace>
    </template>

    <!-- 步骤条 -->
    <NSteps :current="currentStep" size="small" style="margin-bottom: 24px">
      <NStep v-for="step in steps" :key="step.title" :title="step.title" :description="step.description" />
    </NSteps>

    <NSpin :show="parseLoading || importLoading">
      <!-- 步骤1：上传文件 -->
      <div v-show="currentStep === 0" class="step-content">
        <NAlert type="info" style="margin-bottom: 16px">
          <template #header>导入说明</template>
          <ul style="margin: 0; padding-left: 20px">
            <li>请先下载工资导入模板，按照模板格式填写数据</li>
            <li>支持 .xlsx、.xls、.csv 格式的Excel文件</li>
            <li>必填字段：员工姓名、年、月、出勤天数、基本工资</li>
            <li>金额字段请填写数字，不要包含货币符号</li>
          </ul>
        </NAlert>

        <div class="upload-section">
          <NUpload
            v-if="!uploadedFile"
            :max="1"
            accept=".xlsx,.xls,.csv"
            :show-file-list="false"
            :custom-request="handleFileUpload as any"
          >
            <NUploadDragger>
              <NSpin :show="uploadLoading">
                <div style="padding: 30px">
                  <NIcon size="48" color="#18a058" aria-hidden="true">
                    <i class="i-ant-design-cloud-upload-outlined" />
                  </NIcon>
                  <p style="margin-top: 16px; font-size: 16px; color: #333">点击或拖拽文件到此处上传</p>
                  <p style="color: #86909c; font-size: 12px; margin-top: 8px">支持 .xlsx, .xls, .csv 格式</p>
                </div>
              </NSpin>
            </NUploadDragger>
          </NUpload>

          <!-- 已上传文件展示 -->
          <div v-else class="uploaded-file">
            <div class="file-info">
              <NIcon size="40" color="#18a058" aria-hidden="true">
                <i class="i-ant-design-file-excel-outlined" />
              </NIcon>
              <div class="file-detail">
                <div class="file-name">{{ uploadedFile.name }}</div>
                <div class="file-size" style="color: #18a058">
                  <NIcon aria-hidden="true"><i class="i-ant-design-check-circle-outlined" /></NIcon>
                  上传成功
                </div>
              </div>
              <NPopconfirm @positive-click="handleRemoveFile">
                <template #trigger>
                  <NButton size="small" type="error" ghost>
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ant-design-delete-outlined" /></NIcon>
                    </template>
                    移除
                  </NButton>
                </template>
                确定要移除此文件吗？
              </NPopconfirm>
            </div>
          </div>
        </div>
      </div>

      <!-- 步骤2：字段映射 -->
      <div v-show="currentStep === 1" class="step-content">
        <NAlert type="warning" style="margin-bottom: 16px">
          <template #header>字段映射</template>
          请将Excel列与系统字段进行映射匹配，必填字段已标记红色
        </NAlert>

        <NGrid :cols="3" :x-gap="16" :y-gap="12" class="mapping-grid">
          <NGi v-for="field in templateFields" :key="field.key">
            <div class="mapping-item" :class="{ required: field.required }">
              <div class="mapping-label">
                {{ field.label }}
                <span v-if="field.required" class="required-star">*</span>
              </div>
              <NSelect
                v-model:value="fieldMapping[field.key]"
                :options="originalHeaders.map(h => ({ label: h, value: h }))"
                placeholder="选择对应列"
                clearable
                :disabled="originalHeaders.length === 0"
              />
            </div>
          </NGi>
        </NGrid>

        <!-- 数据预览 -->
        <NDivider>数据预览（前5行）</NDivider>
        <div class="preview-section">
          <NDataTable
            :columns="previewColumns"
            :data="previewData.slice(0, 5)"
            :bordered="true"
            size="small"
            :scroll-x="Math.max(800, originalHeaders.length * 120)"
          />
          <div v-if="parsedData.length > 5" style="text-align: center; padding: 12px; color: #86909c">
            还有 {{ parsedData.length - 5 }} 行数据...
          </div>
        </div>
      </div>

      <!-- 步骤3：数据预览与验证 -->
      <div v-show="currentStep === 2" class="step-content">
        <div class="validation-summary">
          <NGrid :cols="4" :x-gap="12">
            <NGi>
              <NCard size="small">
                <div class="stat-card">
                  <span class="stat-label">总行数</span>
                  <span class="stat-value">{{ statsInfo.total }}</span>
                </div>
              </NCard>
            </NGi>
            <NGi>
              <NCard size="small">
                <div class="stat-card">
                  <span class="stat-label">有效数据</span>
                  <span class="stat-value success">{{ statsInfo.valid }}</span>
                </div>
              </NCard>
            </NGi>
            <NGi>
              <NCard size="small">
                <div class="stat-card">
                  <span class="stat-label">错误数据</span>
                  <span class="stat-value error">{{ statsInfo.errors }}</span>
                </div>
              </NCard>
            </NGi>
            <NGi>
              <NCard size="small">
                <div class="stat-card">
                  <span class="stat-label">应发总额</span>
                  <span class="stat-value total">
                    ¥{{ formatMoney(validatedData.reduce((s, r) => s + (r.netPay || 0), 0)) }}
                  </span>
                </div>
              </NCard>
            </NGi>
          </NGrid>
        </div>

        <!-- 错误列表 -->
        <div v-if="errorRows.length > 0" class="error-section">
          <NAlert type="error" style="margin-bottom: 12px">
            <template #header>错误列表</template>
            请修正以下错误后重新导入
          </NAlert>
          <NDataTable :columns="errorColumns" :data="errorRows" :bordered="true" size="small" :pagination="false" />
        </div>

        <!-- 验证后的数据预览 -->
        <NDivider>验证结果预览</NDivider>
        <NDataTable
          :columns="validatedColumns"
          :data="validatedPreviewData"
          :bordered="true"
          size="small"
          :pagination="{ pageSize: 10 }"
          :scroll-x="1400"
          :row-class-name="(row: any) => (row._error ? 'error-row' : '')"
        />
      </div>

      <!-- 步骤4：导入完成 -->
      <div v-show="currentStep === 3" class="step-content">
        <NResult
          v-if="importResult && importResult.failCount === 0"
          status="success"
          title="导入成功"
          :description="`成功导入 ${importResult.successCount} 条工资数据`"
        >
          <template #footer>
            <NSpace justify="center">
              <NButton @click="handleClose">关闭</NButton>
              <NButton
                type="primary"
                @click="
                  emit('success');
                  handleClose();
                "
              >
                查看工资明细
              </NButton>
            </NSpace>
          </template>
        </NResult>

        <NResult
          v-else-if="importResult && importResult.failCount > 0"
          status="warning"
          title="部分导入成功"
          :description="`成功 ${importResult.successCount} 条，失败 ${importResult.failCount} 条`"
        >
          <template #footer>
            <NSpace justify="center">
              <NButton @click="handleClose">关闭</NButton>
              <NButton @click="currentStep = 0">重新导入</NButton>
            </NSpace>
          </template>
        </NResult>

        <NEmpty v-else description="正在处理..." />
      </div>
    </NSpin>

    <!-- 底部按钮 -->
    <template #footer>
      <NSpace justify="space-between">
        <NSpace>
          <NButton v-if="currentStep > 0 && currentStep < 3" @click="handlePrev">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-ant-design-left-outlined" /></NIcon>
            </template>
            上一步
          </NButton>
        </NSpace>
        <NSpace>
          <NButton @click="handleClose">取消</NButton>
          <NButton
            v-if="currentStep < 2"
            type="primary"
            :disabled="currentStep === 0 && !uploadedFile"
            :loading="parseLoading"
            @click="handleNext"
          >
            下一步
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-ant-design-right-outlined" /></NIcon>
            </template>
          </NButton>
          <NButton
            v-if="currentStep === 2"
            type="primary"
            :disabled="statsInfo.errors > 0"
            :loading="importLoading"
            @click="handleNext"
          >
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-ant-design-check-outlined" /></NIcon>
            </template>
            确认导入
          </NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.step-content {
  min-height: 400px;
  max-height: 70vh;
  overflow-y: auto;
}

.upload-section {
  margin-top: 20px;
}

.uploaded-file {
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 20px;
  border: 1px solid var(--line-color);
}

.file-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.file-detail {
  flex: 1;
}

.file-name {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 4px;
}

.file-size {
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 4px;
}

.mapping-grid {
  margin-bottom: 16px;
}

.mapping-item {
  background: var(--hover-bg-color);
  border-radius: 6px;
  padding: 12px;
  border: 1px solid var(--line-color);
}

.mapping-item.required {
  border-color: #ff4d4f;
  background: #fff2f0;
}

.mapping-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
  font-weight: 500;
}

.required-star {
  color: #ff4d4f;
  margin-left: 4px;
}

.preview-section {
  margin-top: 16px;
  overflow-x: auto;
}

.validation-summary {
  margin-bottom: 20px;
}

.stat-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
}

.stat-label {
  font-size: 13px;
  color: var(--text-3);
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
}

.stat-value.success {
  color: #18a058;
}

.stat-value.error {
  color: #d4240e;
}

.stat-value.total {
  color: #667eea;
}

.error-section {
  margin-bottom: 20px;
}
</style>

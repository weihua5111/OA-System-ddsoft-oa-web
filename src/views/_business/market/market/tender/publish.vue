<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NCard,
  NCascader,
  NDatePicker,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NSelect,
  NStep,
  NSteps,
  NUpload,
  useDialog,
  useMessage
} from 'naive-ui';
import type { UploadFile } from 'naive-ui';
import {
  CheckmarkCircleOutline,
  ChevronBackOutline,
  ChevronForwardOutline,
  CloudUploadOutline,
  DocumentOutline,
  DocumentTextOutline,
  EyeOutline
} from '@vicons/ionicons5';
import { fetchTenderPublish } from '@/service/api/market';
import { getLocale } from '@/utils/format';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 状态
const currentStep = ref(0);
const stepStatus = computed(() => (currentStep.value === 2 ? 'finish' : 'process'));
const submitting = ref(false);
const formRef = ref();
const publishedId = ref<string | number>('');
const publishedTenderCode = ref('');
const fileList = ref<UploadFile[]>([]);

// 表单数据
const formData = reactive({
  tenderTitle: '',
  tenderType: null as string | null,
  region: null as string | null,
  industry: null as string | null,
  budgetAmount: null as number | null,
  deadline: null as number | null,
  tenderContent: '',
  requirements: '',
  contactPerson: '',
  contactPhone: '',
  contactEmail: '',
  contactAddress: ''
});

// 表单验证规则
const rules = {
  tenderTitle: {
    required: true,
    message: '请输入招标标题',
    trigger: 'blur'
  },
  tenderType: {
    required: true,
    message: '请选择招标类型',
    trigger: 'change'
  },
  region: {
    required: true,
    message: '请选择地区',
    trigger: 'change'
  },
  industry: {
    required: true,
    message: '请选择行业分类',
    trigger: 'change'
  },
  tenderContent: {
    required: true,
    message: '请输入正文内容',
    trigger: 'blur'
  },
  contactPhone: {
    pattern: /^1[3-9]\d{9}$/,
    message: '请输入正确的手机号码',
    trigger: 'blur'
  },
  contactEmail: {
    type: 'email',
    message: '请输入正确的邮箱地址',
    trigger: 'blur'
  }
};

// 招标类型选项
const typeOptions = [
  { label: '公开招标', value: 'public' },
  { label: '邀请招标', value: 'invite' },
  { label: '竞争性谈判', value: 'negotiation' },
  { label: '单一来源采购', value: 'single' },
  { label: '询价采购', value: 'inquiry' }
];

// 地区选项（省市区三级联动）
const regionOptions = [
  {
    label: '北京市',
    value: 'beijing',
    children: [
      { label: '东城区', value: 'beijing_dongcheng' },
      { label: '西城区', value: 'beijing_xicheng' },
      { label: '朝阳区', value: 'beijing_chaoyang' },
      { label: '海淀区', value: 'beijing_haidian' }
    ]
  },
  {
    label: '上海市',
    value: 'shanghai',
    children: [
      { label: '黄浦区', value: 'shanghai_huangpu' },
      { label: '徐汇区', value: 'shanghai_xuhui' },
      { label: '浦东新区', value: 'shanghai_pudong' }
    ]
  },
  {
    label: '广东省',
    value: 'guangdong',
    children: [
      { label: '广州市', value: 'guangdong_guangzhou' },
      { label: '深圳市', value: 'guangdong_shenzhen' },
      { label: '珠海市', value: 'guangdong_zhuhai' }
    ]
  },
  {
    label: '浙江省',
    value: 'zhejiang',
    children: [
      { label: '杭州市', value: 'zhejiang_hangzhou' },
      { label: '宁波市', value: 'zhejiang_ningbo' },
      { label: '温州市', value: 'zhejiang_wenzhou' }
    ]
  },
  {
    label: '江苏省',
    value: 'jiangsu',
    children: [
      { label: '南京市', value: 'jiangsu_nanjing' },
      { label: '苏州市', value: 'jiangsu_suzhou' },
      { label: '无锡市', value: 'jiangsu_wuxi' }
    ]
  },
  {
    label: '四川省',
    value: 'sichuan',
    children: [
      { label: '成都市', value: 'sichuan_chengdu' },
      { label: '绵阳市', value: 'sichuan_mianyang' }
    ]
  },
  {
    label: '湖北省',
    value: 'hubei',
    children: [
      { label: '武汉市', value: 'hubei_wuhan' },
      { label: '宜昌市', value: 'hubei_yichang' }
    ]
  },
  {
    label: '全国',
    value: 'nationwide'
  }
];

// 行业分类选项
const industryOptions = [
  { label: '建筑工程', value: 'engineering' },
  { label: 'IT服务', value: 'it' },
  { label: '咨询服务', value: 'consulting' },
  { label: '设备采购', value: 'equipment' },
  { label: '货物运输', value: 'logistics' },
  { label: '教育培训', value: 'education' },
  { label: '医疗健康', value: 'medical' },
  { label: '金融服务', value: 'finance' },
  { label: '其他', value: 'other' }
];

// 下一步
const handleNext = async () => {
  try {
    await formRef.value?.validate();
  } catch {
    message.warning('请完善必填信息');
    return;
  }
  currentStep.value = 1;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 返回
const handleBack = () => {
  currentStep.value = 0;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 上传变更
const handleUploadChange = (options: { file: UploadFile }) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 上传移除
const handleUploadRemove = (options: { file: UploadFile }) => {
  return true;
};

// 提交发布
const handleSubmit = async () => {
  submitting.value = true;
  try {
    const data = {
      tenderTitle: formData.tenderTitle,
      tenderType: formData.tenderType || undefined,
      region: formData.region || undefined,
      industry: formData.industry || undefined,
      budgetAmount: formData.budgetAmount || undefined,
      deadline: formData.deadline ? new Date(formData.deadline).toISOString() : undefined,
      tenderContent: formData.tenderContent,
      requirements: formData.requirements || undefined
    };

    const res = await fetchTenderPublish(data);
    publishedId.value = res as string | number;
    publishedTenderCode.value = generateTenderCode();
    currentStep.value = 2;
    message.success('发布成功');
  } catch (error) {
    message.error('发布失败，请重试');
  } finally {
    submitting.value = false;
  }
};

// 取消
const handleCancel = () => {
  dialog.warning({
    title: '确认取消',
    content: '确定要取消发布吗？已填写的信息将会丢失。',
    positiveText: '确定',
    negativeText: '继续编辑',
    onPositiveClick: () => {
      router.push('/market/tender');
    }
  });
};

// 查看详情
const goToDetail = () => {
  router.push(`/market/tender/detail/${publishedId.value}`);
};

// 返回列表
const goToList = () => {
  router.push('/market/tender');
};

// 继续发布
const handlePublishAnother = () => {
  // 重置表单
  formData.tenderTitle = '';
  formData.tenderType = null;
  formData.region = null;
  formData.industry = null;
  formData.budgetAmount = null;
  formData.deadline = null;
  formData.tenderContent = '';
  formData.requirements = '';
  formData.contactPerson = '';
  formData.contactPhone = '';
  formData.contactEmail = '';
  formData.contactAddress = '';
  fileList.value = [];
  currentStep.value = 0;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 工具函数
const getTypeText = (value: string | null) => {
  if (!value) return '-';
  const item = typeOptions.find(o => o.value === value);
  return item ? item.label : '-';
};

const getRegionText = (value: string | null) => {
  if (!value) return '-';

  const findLabel = (options: typeof regionOptions, val: string): string | null => {
    for (const opt of options) {
      if (opt.value === val) return opt.label;
      if (opt.children) {
        const child = opt.children.find(c => c.value === val);
        if (child) return `${opt.label} - ${child.label}`;
      }
    }
    return null;
  };

  return findLabel(regionOptions, value) || '-';
};

const getIndustryText = (value: string | null) => {
  if (!value) return '-';
  const item = industryOptions.find(o => o.value === value);
  return item ? item.label : '-';
};

const formatDeadline = (timestamp: number) => {
  const date = new Date(timestamp);
  return date.toLocaleString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const formatFileSize = (bytes: number | undefined) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
};

const generateTenderCode = () => {
  const now = new Date();
  return `ZB${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
};
</script>

<template>
  <div class="tender-publish-container">
    <!-- 面包屑导航 -->
    <div class="breadcrumb-section">
      <NBreadcrumb>
        <NBreadcrumbItem>
          <RouterLink to="/market/tender">首页</RouterLink>
        </NBreadcrumbItem>
        <NBreadcrumbItem>发布招标</NBreadcrumbItem>
      </NBreadcrumb>
    </div>

    <!-- 步骤条 -->
    <div class="steps-section">
      <NSteps :current="currentStep" :status="stepStatus">
        <NStep title="填写信息" description="填写招标基本信息" />
        <NStep title="预览确认" description="确认招标信息" />
        <NStep title="发布成功" description="完成发布" />
      </NSteps>
    </div>

    <!-- 主内容 -->
    <div class="content-section">
      <!-- 步骤1：填写信息 -->
      <NCard v-show="currentStep === 0" class="form-card" :bordered="false">
        <template #header>
          <div class="card-header">
            <NIcon size="24" color="#667eea" aria-hidden="true">
              <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
            </NIcon>
            <span>填写招标信息</span>
          </div>
        </template>

        <NForm
          ref="formRef"
          :model="formData"
          :rules="rules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <!-- 基本信息 -->
          <NDivider title-text="基本信息" />

          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <n-form-item label="招标标题" path="tenderTitle">
                <n-input
                  v-model:value="formData.tenderTitle"
                  placeholder="请输入招标标题"
                  maxlength="100"
                  show-count
                />
              </n-form-item>
            </NGi>
            <NGi>
              <n-form-item label="招标类型" path="tenderType">
                <n-select
                  v-model:value="formData.tenderType"
                  :options="typeOptions"
                  placeholder="请选择招标类型"
                />
              </n-form-item>
            </NGi>
          </NGrid>

          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <n-form-item label="地区" path="region">
                <n-cascader
                  v-model:value="formData.region"
                  :options="regionOptions"
                  placeholder="请选择地区"
                  check-strategy="child"
                  clearable
                  filterable
                  expand-trigger="hover"
                />
              </n-form-item>
            </NGi>
            <NGi>
              <n-form-item label="行业分类" path="industry">
                <n-select
                  v-model:value="formData.industry"
                  :options="industryOptions"
                  placeholder="请选择行业分类"
                  filterable
                />
              </n-form-item>
            </NGi>
          </NGrid>

          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <n-form-item label="预算金额" path="budgetAmount">
                <n-input-number
                  v-model:value="formData.budgetAmount"
                  :min="0"
                  :precision="2"
                  placeholder="请输入预算金额（留空表示面议）"
                  style="width: 100%"
                >
                  <template #suffix>元</template>
                </n-input-number>
              </n-form-item>
            </NGi>
            <NGi>
              <n-form-item label="报名截止时间" path="deadline">
                <n-date-picker
                  v-model:value="formData.deadline"
                  type="datetime"
                  placeholder="请选择截止时间"
                  style="width: 100%"
                  clearable
                />
              </n-form-item>
            </NGi>
          </NGrid>

          <!-- 联系方式 -->
          <NDivider title-text="联系方式" />

          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <n-form-item label="联系人" path="contactPerson">
                <n-input v-model:value="formData.contactPerson" placeholder="请输入联系人" />
              </n-form-item>
            </NGi>
            <NGi>
              <n-form-item label="联系电话" path="contactPhone">
                <n-input v-model:value="formData.contactPhone" placeholder="请输入联系电话" />
              </n-form-item>
            </NGi>
          </NGrid>

          <NGrid :cols="2" :x-gap="24">
            <NGi>
              <n-form-item label="电子邮箱" path="contactEmail">
                <n-input v-model:value="formData.contactEmail" placeholder="请输入电子邮箱" />
              </n-form-item>
            </NGi>
            <NGi>
              <n-form-item label="联系地址" path="contactAddress">
                <n-input v-model:value="formData.contactAddress" placeholder="请输入联系地址" />
              </n-form-item>
            </NGi>
          </NGrid>

          <!-- 招标内容 -->
          <NDivider title-text="招标内容" />

          <NFormItem label="正文内容" path="tenderContent">
            <NInput
              v-model:value="formData.tenderContent"
              type="textarea"
              placeholder="请输入招标正文内容，包括项目介绍、技术要求、投标须知等..."
              :rows="12"
              maxlength="50000"
              show-count
              class="content-textarea"
            />
          </NFormItem>

          <!-- 招标要求 -->
          <NFormItem label="招标要求" path="requirements">
            <NInput
              v-model:value="formData.requirements"
              type="textarea"
              placeholder="请输入招标要求，包括资质要求、业绩要求、人员要求等..."
              :rows="6"
              maxlength="10000"
              show-count
              class="content-textarea"
            />
          </NFormItem>

          <!-- 附件上传 -->
          <NDivider title-text="附件上传" />

          <NFormItem label="招标附件" path="attachments">
            <NUpload
              v-model:file-list="fileList"
              action="#"
              :max="10"
              :multiple="true"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.rar"
              @change="handleUploadChange"
              @remove="handleUploadRemove"
            >
              <n-button>
                <template #icon>
                  <n-icon aria-hidden="true"><NIcon aria-hidden="true"><CloudUploadOutline /></NIcon></n-icon>
                </template>
                点击上传附件
              </n-button>
            </NUpload>
            <div class="upload-tips">支持 PDF、Word、Excel、压缩包等格式，单个文件不超过50MB，最多上传10个文件</div>
          </NFormItem>
        </NForm>

        <!-- 操作按钮 -->
        <div class="form-actions">
          <NButton size="large" @click="handleCancel">取消</NButton>
          <NButton type="primary" size="large" @click="handleNext">
            下一步，预览确认
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
              </NIcon>
            </template>
          </NButton>
        </div>
      </NCard>

      <!-- 步骤2：预览确认 -->
      <NCard v-show="currentStep === 1" class="preview-card" :bordered="false">
        <template #header>
          <div class="card-header">
            <NIcon size="24" color="#667eea" aria-hidden="true">
              <NIcon aria-hidden="true"><EyeOutline /></NIcon>
            </NIcon>
            <span>预览确认</span>
          </div>
        </template>

        <NAlert type="info" :show-icon="true" class="preview-alert">
          请仔细核对以下信息，确认无误后点击"确认发布"按钮。发布后将无法修改。
        </NAlert>

        <!-- 预览内容 -->
        <div class="preview-content">
          <div class="preview-section">
            <h3 class="preview-title">基本信息</h3>
            <div class="preview-grid">
              <div class="preview-item">
                <span class="preview-label">招标标题</span>
                <span class="preview-value">{{ formData.tenderTitle || '-' }}</span>
              </div>
              <div class="preview-item">
                <span class="preview-label">招标类型</span>
                <span class="preview-value">{{ getTypeText(formData.tenderType) }}</span>
              </div>
              <div class="preview-item">
                <span class="preview-label">地区</span>
                <span class="preview-value">{{ getRegionText(formData.region) }}</span>
              </div>
              <div class="preview-item">
                <span class="preview-label">行业分类</span>
                <span class="preview-value">{{ getIndustryText(formData.industry) }}</span>
              </div>
              <div class="preview-item">
                <span class="preview-label">预算金额</span>
                <span class="preview-value budget">
                  {{ formData.budgetAmount ? `¥${formatNumber(formData.budgetAmount)}` : '面议' }}
                </span>
              </div>
              <div class="preview-item">
                <span class="preview-label">截止时间</span>
                <span class="preview-value deadline">
                  {{ formData.deadline ? formatDeadline(formData.deadline) : '长期有效' }}
                </span>
              </div>
            </div>
          </div>

          <div class="preview-section">
            <h3 class="preview-title">联系方式</h3>
            <div class="preview-grid">
              <div class="preview-item">
                <span class="preview-label">联系人</span>
                <span class="preview-value">{{ formData.contactPerson || '-' }}</span>
              </div>
              <div class="preview-item">
                <span class="preview-label">联系电话</span>
                <span class="preview-value">{{ formData.contactPhone || '-' }}</span>
              </div>
              <div class="preview-item">
                <span class="preview-label">电子邮箱</span>
                <span class="preview-value">{{ formData.contactEmail || '-' }}</span>
              </div>
              <div class="preview-item">
                <span class="preview-label">联系地址</span>
                <span class="preview-value">{{ formData.contactAddress || '-' }}</span>
              </div>
            </div>
          </div>

          <div class="preview-section">
            <h3 class="preview-title">正文内容</h3>
            <div class="preview-content-box">
              {{ formData.tenderContent || '暂无内容' }}
            </div>
          </div>

          <div v-if="formData.requirements" class="preview-section">
            <h3 class="preview-title">招标要求</h3>
            <div class="preview-content-box">
              {{ formData.requirements }}
            </div>
          </div>

          <div v-if="fileList.length > 0" class="preview-section">
            <h3 class="preview-title">附件列表（{{ fileList.length }}个文件）</h3>
            <div class="preview-attachments">
              <div v-for="file in fileList" :key="file.id" class="preview-attachment">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><DocumentOutline /></NIcon>
                </NIcon>
                <span>{{ file.name }}</span>
                <span class="attachment-size">{{ formatFileSize(file.size) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="form-actions">
          <NButton size="large" @click="handleBack">
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><ChevronBackOutline /></NIcon>
              </NIcon>
            </template>
            返回修改
          </NButton>
          <NButton type="primary" size="large" :loading="submitting" @click="handleSubmit">确认发布</NButton>
        </div>
      </NCard>

      <!-- 步骤3：发布成功 -->
      <NCard v-show="currentStep === 2" class="success-card" :bordered="false">
        <div class="success-content">
          <NIcon size="80" color="#18a058" aria-hidden="true">
            <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
          </NIcon>
          <h2>发布成功</h2>
          <p>您的招标信息已成功发布！</p>
          <div class="success-info">
            <span>招标编号：</span>
            <span class="tender-code">{{ publishedTenderCode }}</span>
          </div>
          <div class="success-actions">
            <NButton type="primary" size="large" @click="goToDetail">查看招标详情</NButton>
            <NButton size="large" @click="goToList">返回招标列表</NButton>
            <NButton size="large" @click="handlePublishAnother">继续发布</NButton>
          </div>
        </div>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.tender-publish-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.breadcrumb-section {
  margin-bottom: 24px;
}

.steps-section {
  background: rgb(var(--container-bg-color));
  padding: 24px;
  border-radius: 12px;
  margin-bottom: 24px;
}

.content-section {
  max-width: 1000px;
  margin: 0 auto;
}

.form-card,
.preview-card,
.success-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.content-textarea {
  font-family: 'Monaco', 'Menlo', monospace;
  line-height: 1.8;
}

.upload-tips {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.form-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid var(--line-color);
}

.preview-alert {
  margin-bottom: 24px;
}

.preview-content {
  background: var(--fill-2);
  border-radius: 12px;
  padding: 24px;
}

.preview-section {
  margin-bottom: 24px;
}

.preview-section:last-child {
  margin-bottom: 0;
}

.preview-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 16px;
  padding-bottom: 8px;
  border-bottom: 2px solid #667eea;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.preview-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preview-label {
  font-size: 13px;
  color: var(--text-3);
}

.preview-value {
  font-size: 15px;
  color: var(--text-1);
}

.preview-value.budget {
  color: #18a058;
  font-weight: 600;
}

.preview-value.deadline {
  color: #d03050;
}

.preview-content-box {
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-2);
  min-height: 150px;
  white-space: pre-wrap;
  word-break: break-all;
}

.preview-attachments {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preview-attachment {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  font-size: 14px;
  color: var(--text-1);
}

.attachment-size {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-3);
}

.success-content {
  text-align: center;
  padding: 60px 40px;
}

.success-content h2 {
  font-size: 28px;
  color: var(--text-1);
  margin: 24px 0 8px;
}

.success-content p {
  font-size: 16px;
  color: var(--text-2);
  margin: 0 0 16px;
}

.success-info {
  font-size: 14px;
  color: var(--text-2);
  margin-bottom: 32px;
}

.tender-code {
  color: #667eea;
  font-weight: 600;
  margin-left: 8px;
}

.success-actions {
  display: flex;
  justify-content: center;
  gap: 16px;
}
</style>

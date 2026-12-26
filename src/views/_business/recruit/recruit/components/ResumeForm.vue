<script setup lang="ts">
/**
 * 简历投递表单组件
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import {
  NButton,
  NDivider,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import type { FormInst, FormItemRule } from 'naive-ui';
import { useI18n } from 'vue-i18n';
import type { Resume } from '@/service/api/recruit';
import { $t } from '@/locales';

interface Props {
  postName?: string;
  loading?: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'submit', data: Partial<Resume>): void;
  (e: 'cancel'): void;
}>();

const { t } = useI18n();
const message = useMessage();

const formRef = ref<FormInst | null>(null);

const formData = reactive({
  name: '',
  sex: '',
  age: undefined,
  phone: '',
  email: '',
  education: '',
  school: '',
  major: '',
  workYears: undefined,
  currentCompany: '',
  currentPosition: '',
  expectedPosition: '',
  expectedLocation: '',
  selfEvaluation: '',
  // 历史上传处理字段（handleUpload 当前未在模板绑定，保留字段与赋值逻辑）
  resumeFile: undefined as File | undefined,
  resumeFileName: undefined as string | undefined
});

const rules = {
  name: [
    {
      required: true,
      message: '请输入姓名',
      trigger: ['blur', 'input']
    }
  ],
  phone: [
    {
      required: true,
      message: '请输入联系电话',
      trigger: ['blur', 'input']
    },
    {
      pattern: /^1[3-9]\d{9}$/,
      message: '请输入正确的手机号',
      trigger: ['blur', 'input']
    }
  ],
  email: [
    {
      pattern: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      message: '请输入正确的邮箱',
      trigger: ['blur', 'input']
    }
  ]
};

const sexOptions = [
  { label: '男', value: '1' },
  { label: '女', value: '2' }
];

const educationOptions = [
  { label: '初中及以下', value: '1' },
  { label: '高中/中专', value: '2' },
  { label: '大专', value: '3' },
  { label: '本科', value: '4' },
  { label: '硕士', value: '5' },
  { label: '博士', value: '6' }
];

const workYearsOptions = [
  { label: '应届毕业生', value: '0' },
  { label: '1年以下', value: '1' },
  { label: '1-3年', value: '3' },
  { label: '3-5年', value: '5' },
  { label: '5-10年', value: '10' },
  { label: '10年以上', value: '20' }
];

const salaryOptions = [
  { label: '3K以下', value: '0-3000' },
  { label: '3K-5K', value: '3000-5000' },
  { label: '5K-8K', value: '5000-8000' },
  { label: '8K-10K', value: '8000-10000' },
  { label: '10K-15K', value: '10000-15000' },
  { label: '15K-20K', value: '15000-20000' },
  { label: '20K以上', value: '20000-999999' }
];

/** 处理表单提交 */
async function handleSubmit() {
  try {
    await formRef.value?.validate();
    const submitData: Partial<Resume> = {
      name: formData.name,
      sex: formData.sex,
      age: formData.age,
      phone: formData.phone,
      email: formData.email,
      education: formData.education,
      school: formData.school,
      major: formData.major,
      workYears: formData.workYears,
      currentCompany: formData.currentCompany,
      currentPosition: formData.currentPosition,
      expectedPosition: formData.expectedPosition,
      expectedLocation: formData.expectedLocation,
      selfEvaluation: formData.selfEvaluation
    };
    emit('submit', submitData);
  } catch (error) {
    // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  }
}

/** 处理取消 */
function handleCancel() {
  emit('cancel');
}

/** 处理文件上传（naive 上传选项的 file 为 UploadFileInfo 包装结构，原生 File 在其 file 字段） */
function handleUpload(options: { file: { file?: File | null; name?: string } }) {
  const { file } = options;
  if (file.file) {
    formData.resumeFile = file.file;
    formData.resumeFileName = file.name;
  }
  return false;
}

/** 获取性别文本 */
function getSexText(value: string): string {
  return value === '1' ? '男' : '女';
}
</script>

<template>
  <div class="resume-form">
    <!-- 投递岗位信息 -->
    <div v-if="postName" class="mb-4 rounded-lg bg-primary/5 p-4">
      <div class="mb-1 text-sm text-gray-500">{{ $t('recruit.targetPosition') }}</div>
      <div class="text-lg text-primary font-bold">{{ postName }}</div>
    </div>

    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top" require-mark-placement="right-hanging">
      <!-- 基本信息 -->
      <NDivider>{{ $t('recruit.basicInfo') }}</NDivider>

      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem :label="$t('recruit.name')" path="name">
            <NInput
              v-model:value="formData.name"
              :placeholder="$t('recruit.namePlaceholder')"
              maxlength="50"
              show-count
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('recruit.sex')" path="sex">
            <NSelect v-model:value="formData.sex" :options="sexOptions" :placeholder="$t('recruit.sexPlaceholder')" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem :label="$t('recruit.age')" path="age">
            <NInputNumber
              v-model:value="formData.age"
              :placeholder="$t('recruit.agePlaceholder')"
              :min="18"
              :max="65"
              class="w-full"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('recruit.phone')" path="phone" required>
            <NInput v-model:value="formData.phone" :placeholder="$t('recruit.phonePlaceholder')" maxlength="11" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem :label="$t('recruit.email')" path="email">
            <NInput v-model:value="formData.email" :placeholder="$t('recruit.emailPlaceholder')" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('recruit.education')" path="education">
            <NSelect
              v-model:value="formData.education"
              :options="educationOptions"
              :placeholder="$t('recruit.educationPlaceholder')"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem :label="$t('recruit.school')" path="school">
            <NInput v-model:value="formData.school" :placeholder="$t('recruit.schoolPlaceholder')" maxlength="100" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('recruit.major')" path="major">
            <NInput v-model:value="formData.major" :placeholder="$t('recruit.majorPlaceholder')" maxlength="100" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem :label="$t('recruit.workYears')" path="workYears">
            <NSelect
              v-model:value="formData.workYears"
              :options="workYearsOptions"
              :placeholder="$t('recruit.workYearsPlaceholder')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('recruit.currentCompany')" path="currentCompany">
            <NInput
              v-model:value="formData.currentCompany"
              :placeholder="$t('recruit.currentCompanyPlaceholder')"
              maxlength="100"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem :label="$t('recruit.currentPosition')" path="currentPosition">
            <NInput
              v-model:value="formData.currentPosition"
              :placeholder="$t('recruit.currentPositionPlaceholder')"
              maxlength="50"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 期望信息 -->
      <NDivider>{{ $t('recruit.expectedInfo') }}</NDivider>

      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem :label="$t('recruit.expectedPosition')" path="expectedPosition">
            <NInput
              v-model:value="formData.expectedPosition"
              :placeholder="$t('recruit.expectedPositionPlaceholder')"
              maxlength="50"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('recruit.expectedLocation')" path="expectedLocation">
            <NInput
              v-model:value="formData.expectedLocation"
              :placeholder="$t('recruit.expectedLocationPlaceholder')"
              maxlength="100"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 个人优势 -->
      <NDivider>{{ $t('recruit.selfEvaluation') }}</NDivider>

      <NFormItem :label="$t('recruit.selfEvaluation')" path="selfEvaluation">
        <NInput
          v-model:value="formData.selfEvaluation"
          type="textarea"
          :placeholder="$t('recruit.selfEvaluationPlaceholder')"
          :rows="4"
          maxlength="500"
          show-count
        />
      </NFormItem>
    </NForm>

    <!-- 操作按钮 -->
    <div class="mt-6 flex justify-end gap-4">
      <NButton :disabled="loading" @click="handleCancel">
        {{ $t('common.cancel') }}
      </NButton>
      <NButton type="primary" :loading="loading" @click="handleSubmit">
        {{ $t('recruit.submitResume') }}
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.w-full {
  width: 100%;
}
</style>

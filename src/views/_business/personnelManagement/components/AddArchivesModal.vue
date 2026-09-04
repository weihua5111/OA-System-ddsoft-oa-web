<script setup lang="ts">
/**
 * 新增档案弹窗
 * FlowEngine 人事管理模块
 * 功能：创建员工档案信息
 */
import { defineOptions } from 'vue';
import { ref, reactive, watch } from 'vue';
import { NModal, NCard, NForm, NFormItem, NInput, NInputNumber, NSelect, NButton, NSpace, NDatePicker, NRadioGroup, NRadio, NUpload, NIcon, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';


;;;
import { createArchive } from '@/service/api/modules/personnel';

defineOptions({ name: 'AddArchivesModal' });

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const submitting = ref(false);

// 性别选项
const genderOptions = [
  { label: '男', value: '1' },
  { label: '女', value: '2' }
];

// 婚姻状况选项
const maritalOptions = [
  { label: '未婚', value: '0' },
  { label: '已婚', value: '1' },
  { label: '离异', value: '2' },
  { label: '丧偶', value: '3' }
];

// 学历选项
const educationOptions = [
  { label: '初中', value: '1' },
  { label: '高中', value: '2' },
  { label: '中专', value: '3' },
  { label: '大专', value: '4' },
  { label: '本科', value: '5' },
  { label: '硕士', value: '6' },
  { label: '博士', value: '7' }
];

// 政治面貌选项
const politicalOptions = [
  { label: '群众', value: '0' },
  { label: '共青团员', value: '1' },
  { label: '中共党员', value: '2' },
  { label: '民主党派', value: '3' }
];

// 员工状态选项
const statusOptions = [
  { label: '试用期', value: 'probation' },
  { label: '正式员工', value: '正式' },
  { label: '实习生', value: '实习' },
  { label: '离职', value: '离职' }
];

// 表单数据
const formData = reactive({
  // 基本信息
  name: '',
  gender: '1',
  birthDate: null as number | null,
  idCard: '',
  phone: '',
  email: '',
  nation: '',
  maritalStatus: '0',
  politicalStatus: '0',
  address: '',
  // 职位信息
  department: '',
  position: '',
  employeeType: '正式',
  entryDate: null as number | null,
  // 教育信息
  education: '5',
  graduateSchool: '',
  major: '',
  // 紧急联系人
  emergencyContact: '',
  emergencyPhone: '',
  // 财务信息
  bankName: '',
  bankAccount: '',
  socialSecurityNo: '',
  remark: ''
});

// 监听props变化
watch(() => props.visible, (val) => {
  if (val) {
    // 重置表单
    Object.assign(formData, {
      name: '',
      gender: '1',
      birthDate: null,
      idCard: '',
      phone: '',
      email: '',
      nation: '',
      maritalStatus: '0',
      politicalStatus: '0',
      address: '',
      department: '',
      position: '',
      employeeType: '正式',
      entryDate: null,
      education: '5',
      graduateSchool: '',
      major: '',
      emergencyContact: '',
      emergencyPhone: '',
      bankName: '',
      bankAccount: '',
      socialSecurityNo: '',
      remark: ''
    });
  }
});

/** 上传头像 */
async function handleAvatarUpload(options: { file: UploadFileInfo }) {
  // TODO: 实现头像上传
  message.success('头像上传成功');
  return true;
}

/** 提交保存 */
async function handleSubmit() {
  if (!formData.name) {
    message.warning('请输入员工姓名');
    return;
  }
  if (!formData.idCard) {
    message.warning('请输入身份证号');
    return;
  }
  if (!formData.phone) {
    message.warning('请输入手机号');
    return;
  }

  submitting.value = true;
  try {
    await createArchive({
      ...formData,
      birthDate: formData.birthDate ? new Date(formData.birthDate).toISOString() : '',
      entryDate: formData.entryDate ? new Date(formData.entryDate).toISOString() : ''
    });
    message.success('档案创建成功');
    emit('success');
    handleClose();
  } catch (error) {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="新增档案"
    style="width: 900px; max-height: 90vh; overflow-y: auto;"
    @update:show="handleClose"
  >
    <NForm :model="formData" label-placement="top">
      <!-- 基本信息 -->
      <div class="section-title">基本信息</div>
      <NGrid :cols="4" :x-gap="16">
        <NGi>
          <NFormItem label="姓名" required>
            <NInput v-model:value="formData.name" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="性别">
            <NRadioGroup v-model:value="formData.gender">
              <NRadio value="1">男</NRadio>
              <NRadio value="2">女</NRadio>
            </NRadioGroup>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="出生日期">
            <NDatePicker
              v-model:value="formData.birthDate"
              type="date"
              style="width: 100%"
              placeholder="选择日期"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="民族">
            <NInput v-model:value="formData.nation" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="身份证号" required>
            <NInput v-model:value="formData.idCard" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="婚姻状况">
            <NSelect
              v-model:value="formData.maritalStatus"
              :options="maritalOptions"
              placeholder="请选择"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="政治面貌">
            <NSelect
              v-model:value="formData.politicalStatus"
              :options="politicalOptions"
              placeholder="请选择"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="手机号" required>
            <NInput v-model:value="formData.phone" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="邮箱">
            <NInput v-model:value="formData.email" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi :span="4">
          <NFormItem label="家庭住址">
            <NInput v-model:value="formData.address" placeholder="请输入详细地址" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 职位信息 -->
      <div class="section-title">职位信息</div>
      <NGrid :cols="4" :x-gap="16">
        <NGi>
          <NFormItem label="所属部门">
            <NInput v-model:value="formData.department" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="职位">
            <NInput v-model:value="formData.position" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="员工类型">
            <NSelect
              v-model:value="formData.employeeType"
              :options="statusOptions"
              placeholder="请选择"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="入职日期">
            <NDatePicker
              v-model:value="formData.entryDate"
              type="date"
              style="width: 100%"
              placeholder="选择日期"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 教育信息 -->
      <div class="section-title">教育信息</div>
      <NGrid :cols="3" :x-gap="16">
        <NGi>
          <NFormItem label="学历">
            <NSelect
              v-model:value="formData.education"
              :options="educationOptions"
              placeholder="请选择"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="毕业院校">
            <NInput v-model:value="formData.graduateSchool" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="专业">
            <NInput v-model:value="formData.major" placeholder="请输入" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 紧急联系人 -->
      <div class="section-title">紧急联系</div>
      <NGrid :cols="4" :x-gap="16">
        <NGi>
          <NFormItem label="联系人">
            <NInput v-model:value="formData.emergencyContact" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="联系电话">
            <NInput v-model:value="formData.emergencyPhone" placeholder="请输入" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 财务信息 -->
      <div class="section-title">财务信息</div>
      <NGrid :cols="3" :x-gap="16">
        <NGi>
          <NFormItem label="开户行">
            <NInput v-model:value="formData.bankName" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="银行账号">
            <NInput v-model:value="formData.bankAccount" placeholder="请输入" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="社保账号">
            <NInput v-model:value="formData.socialSecurityNo" placeholder="请输入" />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 备注 -->
      <NFormItem label="备注">
        <NInput
          v-model:value="formData.remark"
          type="textarea"
          :rows="2"
          placeholder="请输入备注信息"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确认创建</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.section-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin: 20px 0 12px;
  padding-left: 8px;
  border-left: 3px solid #667eea;
}

.section-title:first-child {
  margin-top: 0;
}
</style>

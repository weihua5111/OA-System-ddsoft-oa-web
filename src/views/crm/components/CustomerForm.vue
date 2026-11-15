<script setup lang="ts">
/**
 * 客户表单组件
 * @author chenweihua
 * @date 2026-04-23
 */
import { defineOptions } from 'vue';
import { ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NDivider,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NScrollbar,
  NSelect,
  NSpace,
  NTag,
  NText
} from 'naive-ui';
import {
  type CrmCustomerFull,
  CrmCustomerLevelOptions,
  CrmCustomerPoolOptions,
  CrmCustomerSourceOptions,
  CrmCustomerStatusOptions,
  CrmCustomerTagOptions,
  CrmCustomerTypeOptions,
  CrmDealStatusOptions,
  CrmEmployeeScaleOptions,
  CrmEnterpriseNatureOptions,
  CrmGenderOptions,
  CrmIndustryOptions,
  CrmPublicPoolStatusOptions,
  CrmRevenueRangeOptions,
  CrmScaleOptions
} from '../types';

const props = defineProps<{
  modelValue: Partial<CrmCustomerFull>;
  readonly?: boolean;
  isEdit?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: Partial<CrmCustomerFull>];
  save: [value: Partial<CrmCustomerFull>];
}>();

defineOptions({ name: 'CustomerForm' });

const formData = ref<Partial<CrmCustomerFull>>({
  tags: [],
  products: [],
  ...props.modelValue
});

watch(
  () => props.modelValue,
  val => {
    formData.value = {
      tags: [],
      products: [],
      ...val
    };
  },
  { deep: true, immediate: true }
);

watch(
  formData,
  val => {
    emit('update:modelValue', val);
  },
  { deep: true }
);

const rules = {
  customerName: { required: true, message: '请输入客户名称', trigger: 'blur' },
  customerType: { required: true, message: '请选择客户类型', trigger: 'change' },
  contactName: { required: true, message: '请输入联系人姓名', trigger: 'blur' },
  contactPhone: { required: true, message: '请输入联系电话', trigger: 'blur' }
};

function handleSave() {
  emit('save', formData.value);
}

function handleCancel() {
  emit('update:modelValue', formData.value);
}

/** 格式化日期 */
function formatDate(timestamp: number | null): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toISOString().split('T')[0];
}
</script>

<template>
  <NScrollbar style="max-height: calc(100vh - 200px)">
    <NForm
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="120"
      :disabled="readonly"
      require-mark-placement="right-hang"
    >
      <!-- ========== 一、核心基础字段 ========== -->
      <div class="section-title">
        <NText strong>一、核心基础字段</NText>
        <NText depth="3" style="margin-left: 8px">（必填项）</NText>
      </div>

      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGridItem>
          <NFormItem label="客户编号" path="customerNo">
            <NInput v-model:value="formData.customerNo" placeholder="系统自动生成" disabled />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="客户名称" path="customerName" required>
            <NInput v-model:value="formData.customerName" placeholder="请输入客户名称" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="客户类型" path="customerType" required>
            <NSelect v-model:value="formData.customerType" :options="CrmCustomerTypeOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="联系人姓名" path="contactName" required>
            <NInput v-model:value="formData.contactName" placeholder="请输入联系人姓名" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="联系电话" path="contactPhone" required>
            <NInput v-model:value="formData.contactPhone" placeholder="请输入手机号" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="电子邮箱" path="contactEmail">
            <NInput v-model:value="formData.contactEmail" placeholder="请输入邮箱" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="所属行业" path="industry">
            <NSelect v-model:value="formData.industry" :options="CrmIndustryOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="行业细分" path="industryDetail">
            <NInput v-model:value="formData.industryDetail" placeholder="请输入行业细分" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="客户等级" path="customerLevel">
            <NSelect v-model:value="formData.customerLevel" :options="CrmCustomerLevelOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="客户来源" path="source">
            <NSelect v-model:value="formData.source" :options="CrmCustomerSourceOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="跟进状态" path="customerStatus">
            <NSelect v-model:value="formData.customerStatus" :options="CrmCustomerStatusOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="负责员工" path="ownerName">
            <NInput v-model:value="formData.ownerName" placeholder="请选择负责员工" />
          </NFormItem>
        </NGridItem>
      </NGrid>

      <NDivider />

      <!-- ========== 二、详细信息字段 ========== -->
      <div class="section-title">
        <NText strong>二、详细信息字段</NText>
        <NText depth="3" style="margin-left: 8px">（常用信息）</NText>
      </div>

      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGridItem>
          <NFormItem label="性别" path="gender">
            <NSelect v-model:value="formData.gender" :options="CrmGenderOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="生日" path="birthday">
            <NInput v-model:value="formData.birthday" placeholder="如：1990-05-20" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="职务/职位" path="position">
            <NInput v-model:value="formData.position" placeholder="请输入职务" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="所在地区" path="region">
            <NInput v-model:value="formData.region" placeholder="省" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="城市" path="city">
            <NInput v-model:value="formData.city" placeholder="市" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="区县" path="district">
            <NInput v-model:value="formData.district" placeholder="区/县" />
          </NFormItem>
        </NGridItem>

        <NGridItem :span="3">
          <NFormItem label="详细地址" path="address">
            <NInput v-model:value="formData.address" placeholder="请输入详细地址" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="固定电话" path="landlinePhone">
            <NInput v-model:value="formData.landlinePhone" placeholder="如：010-12345678" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="微信" path="wechat">
            <NInput v-model:value="formData.wechat" placeholder="请输入微信号" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="QQ" path="qq">
            <NInput v-model:value="formData.qq" placeholder="请输入QQ号" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="其他社交账号" path="otherSocialAccount">
            <NInput v-model:value="formData.otherSocialAccount" placeholder="请输入其他社交账号" />
          </NFormItem>
        </NGridItem>

        <NGridItem :span="3">
          <NFormItem label="备注" path="remark">
            <NInput
              v-model:value="formData.remark"
              type="textarea"
              :rows="3"
              placeholder="需求、偏好、禁忌等备注信息"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>

      <NDivider />

      <!-- ========== 三、业务相关字段 ========== -->
      <div class="section-title">
        <NText strong>三、业务相关字段</NText>
        <NText depth="3" style="margin-left: 8px">（CRM常用）</NText>
      </div>

      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGridItem>
          <NFormItem label="首次接触时间" path="firstContactTime">
            <NInput v-model:value="formData.firstContactTime" placeholder="如：2026-01-15" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="最近跟进时间" path="lastFollowTime">
            <NInput v-model:value="formData.lastFollowTime" placeholder="如：2026-04-10" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="下次跟进时间" path="nextFollowTime">
            <NInput v-model:value="formData.nextFollowTime" placeholder="如：2026-04-20" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="跟进次数" path="followCount">
            <NInputNumber v-model:value="formData.followCount" :min="0" placeholder="0" style="width: 100%" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="预计成交金额" path="expectedAmount">
            <NInputNumber
              v-model:value="formData.expectedAmount"
              :min="0"
              :precision="2"
              placeholder="0"
              style="width: 100%"
            >
              <template #suffix>元</template>
            </NInputNumber>
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="成交状态" path="dealStatus">
            <NSelect v-model:value="formData.dealStatus" :options="CrmDealStatusOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="成交次数" path="dealCount">
            <NInputNumber v-model:value="formData.dealCount" :min="0" placeholder="0" style="width: 100%" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="成交总金额" path="totalDealAmount">
            <NInputNumber
              v-model:value="formData.totalDealAmount"
              :min="0"
              :precision="2"
              placeholder="0"
              style="width: 100%"
            >
              <template #suffix>元</template>
            </NInputNumber>
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="已回款金额" path="receivedAmount">
            <NInputNumber
              v-model:value="formData.receivedAmount"
              :min="0"
              :precision="2"
              placeholder="0"
              style="width: 100%"
            >
              <template #suffix>元</template>
            </NInputNumber>
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="员工规模" path="employeeScale">
            <NSelect v-model:value="formData.employeeScale" :options="CrmEmployeeScaleOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="年营收" path="annualRevenue">
            <NInputNumber
              v-model:value="formData.annualRevenue"
              :min="0"
              :precision="2"
              placeholder="0"
              style="width: 100%"
            >
              <template #suffix>元</template>
            </NInputNumber>
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="所属公海/私海" path="pool">
            <NSelect v-model:value="formData.pool" :options="CrmCustomerPoolOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="公海状态" path="publicPoolStatus">
            <NSelect
              v-model:value="formData.publicPoolStatus"
              :options="CrmPublicPoolStatusOptions"
              placeholder="请选择"
            />
          </NFormItem>
        </NGridItem>

        <NGridItem :span="3">
          <NFormItem label="客户标签" path="tags">
            <NSelect
              v-model:value="formData.tags"
              :options="CrmCustomerTagOptions"
              multiple
              placeholder="请选择客户标签"
            />
          </NFormItem>
        </NGridItem>

        <!-- 发票信息 -->
        <NGridItem>
          <NFormItem label="发票抬头" path="invoiceTitle">
            <NInput v-model:value="formData.invoiceTitle" placeholder="请输入发票抬头" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="税号" path="taxNumber">
            <NInput v-model:value="formData.taxNumber" placeholder="请输入税号" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="开户行" path="bankName">
            <NInput v-model:value="formData.bankName" placeholder="请输入开户行" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="银行账号" path="bankAccount">
            <NInput v-model:value="formData.bankAccount" placeholder="请输入银行账号" />
          </NFormItem>
        </NGridItem>
      </NGrid>

      <NDivider />

      <!-- ========== 四、企业客户专用字段 ========== -->
      <div class="section-title">
        <NText strong>四、企业客户专用字段</NText>
        <NText depth="3" style="margin-left: 8px">（企业客户填写）</NText>
      </div>

      <NGrid :cols="3" :x-gap="16" :y-gap="12">
        <NGridItem>
          <NFormItem label="统一社会信用代码" path="creditCode">
            <NInput v-model:value="formData.creditCode" placeholder="请输入18位统一社会信用代码" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="法定代表人" path="legalPerson">
            <NInput v-model:value="formData.legalPerson" placeholder="请输入法定代表人" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="注册资本" path="registeredCapital">
            <NInput v-model:value="formData.registeredCapital" placeholder="如：5000万元" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="成立日期" path="establishmentDate">
            <NInput v-model:value="formData.establishmentDate" placeholder="如：2015-06-18" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="企业性质" path="enterpriseNature">
            <NSelect
              v-model:value="formData.enterpriseNature"
              :options="CrmEnterpriseNatureOptions"
              placeholder="请选择"
            />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="官网" path="website">
            <NInput v-model:value="formData.website" placeholder="如：www.example.com" />
          </NFormItem>
        </NGridItem>
        <NGridItem>
          <NFormItem label="企业规模" path="scale">
            <NSelect v-model:value="formData.scale" :options="CrmScaleOptions" placeholder="请选择" />
          </NFormItem>
        </NGridItem>

        <NGridItem :span="3">
          <NFormItem label="注册地址" path="registeredAddress">
            <NInput v-model:value="formData.registeredAddress" placeholder="请输入注册地址" />
          </NFormItem>
        </NGridItem>

        <NGridItem :span="3">
          <NFormItem label="经营地址" path="businessAddress">
            <NInput v-model:value="formData.businessAddress" placeholder="请输入经营地址" />
          </NFormItem>
        </NGridItem>

        <NGridItem :span="3">
          <NFormItem label="经营范围" path="businessScope">
            <NInput v-model:value="formData.businessScope" type="textarea" :rows="2" placeholder="请输入经营范围" />
          </NFormItem>
        </NGridItem>

        <NGridItem :span="3">
          <NFormItem label="合作意向产品/服务" path="products">
            <NSelect
              v-model:value="formData.products"
              multiple
              filterable
              tag
              placeholder="请输入或选择合作意向产品/服务"
            />
          </NFormItem>
        </NGridItem>
      </NGrid>

      <!-- 操作按钮 -->
      <div v-if="!readonly" class="form-actions">
        <NSpace justify="end">
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" @click="handleSave">保存</NButton>
        </NSpace>
      </div>
    </NForm>
  </NScrollbar>
</template>

<style scoped>
.section-title {
  margin-bottom: 16px;
  padding: 8px 12px;
  background: var(--fill-2);
  border-radius: 4px;
  border-left: 3px solid #3b82f6;
}

.form-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}
</style>

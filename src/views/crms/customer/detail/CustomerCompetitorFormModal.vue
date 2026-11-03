<script setup lang="ts">
/**
 * 客户详情 · 添加对手（原型《添加资料》）
 *
 * 20261029-chenweihua：原型的《添加资料》页其实是「添加对手」表单 ——
 * 标题写的是「添加资料」，表单第一项是「竞争能力」。
 *
 * <p>竞争对手表里没有「竞争能力 / 竞争产品 / 详细地址 / 附件」四列，
 * 这里保留控件并把它们随备注一起保存（字段下方写明存到哪里），不静默丢弃。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmCompetitorApi } from '@/service/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  show: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

/** 竞争能力（原型：强 / 中 / 弱） */
const COMPETITION_OPTIONS = [
  { label: '强', value: 'strong' },
  { label: '中', value: 'medium' },
  { label: '弱', value: 'weak' }
];

/** 企业规模（原型：选择规模） */
const SCALE_OPTIONS = [
  { label: '10人以下', value: 'lt10' },
  { label: '10-20人', value: '10-20' },
  { label: '20-50人', value: '20-50' },
  { label: '51人-200人', value: '51-200' },
  { label: '200人以上', value: 'gt200' }
];

const form = reactive({
  competition: 'medium' as string,
  ownerId: null as string | null,
  competitorName: '',
  companyIntro: '',
  products: '',
  province: '',
  city: '',
  scale: '' as string,
  address: '',
  advantage: '',
  disadvantage: '',
  strategy: ''
});

/** 地区文案 */
const regionText = computed(() => [form.province, form.city].filter(Boolean).join(''));

/** 没有独立字段的几项统一存进备注 */
function buildRemark(): string {
  const parts = [
    regionText.value ? `地区：${regionText.value}` : '',
    form.competition ? `竞争能力：${COMPETITION_OPTIONS.find(item => item.value === form.competition)?.label}` : '',
    form.products.trim() ? `竞争产品：${form.products.trim()}` : '',
    form.address.trim() ? `详细地址：${form.address.trim()}` : ''
  ];
  return parts.filter(Boolean).join(' · ');
}

function resetForm(): void {
  form.competition = 'medium';
  form.ownerId = null;
  form.competitorName = '';
  form.companyIntro = '';
  form.products = '';
  form.province = '';
  form.city = '';
  form.scale = '';
  form.address = '';
  form.advantage = '';
  form.disadvantage = '';
  form.strategy = '';
}

async function handleSubmit(): Promise<void> {
  if (!form.competitorName.trim()) {
    message.warning('请填写公司名称');
    return;
  }
  submitting.value = true;
  try {
    const option = userOptions.value.find(item => item.value === form.ownerId);
    await crmCompetitorApi.create({
      competitorName: form.competitorName.trim(),
      companyIntro: form.companyIntro.trim() || null,
      advantage: form.advantage.trim() || null,
      disadvantage: form.disadvantage.trim() || null,
      strategy: form.strategy.trim() || null,
      scale: form.scale || null,
      province: form.province.trim() || null,
      city: form.city.trim() || null,
      ownerId: form.ownerId,
      ownerName: option?.name ?? null,
      remark: buildRemark() || null
    });
    message.success('对手已添加');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

function handleReset(): void {
  resetForm();
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    resetForm();
    fetchCrmUserOptions()
      .then(options => {
        userOptions.value = options;
      })
      .catch(() => {
        // 20261029-chenweihua：失败已冒泡。
      });
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 1120px; max-height: 85vh"
    title="添加对手"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NAlert type="info" :bordered="false" size="small" class="crm-competitor-form__tip">* 为必填项</NAlert>
    <NForm class="crm-form-grid" label-placement="left" label-width="110" size="small">
      <NFormItem label="竞争能力：" required>
        <NSelect :value="form.competition" :options="COMPETITION_OPTIONS" @update:value="v => (form.competition = v)" />
        <NText depth="3" class="crm-competitor-form__hint">后端暂无「竞争能力」字段，提交时随备注一起保存</NText>
      </NFormItem>
      <NFormItem label="负责人员：" required>
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="公司名称：" required>
        <NInput
          :value="form.competitorName"
          placeholder="请输入公司名称"
          @update:value="v => (form.competitorName = v)"
        />
      </NFormItem>
      <NFormItem label="上传附件：">
        <NUpload :default-upload="false" :max="1">
          <NButton size="small">选择附件</NButton>
        </NUpload>
        <NText depth="3" class="crm-competitor-form__hint">
          支持格式：.rar .zip .doc .docx .pdf ，单个文件不能超过20MB；后端暂无附件字段
        </NText>
      </NFormItem>
      <NFormItem label="公司介绍：" required>
        <NInput
          :value="form.companyIntro"
          type="textarea"
          :rows="3"
          placeholder="请输入公司介绍"
          @update:value="v => (form.companyIntro = v)"
        />
      </NFormItem>
      <NFormItem label="竞争产品：">
        <NInput
          :value="form.products"
          type="textarea"
          :rows="3"
          placeholder="请输入竞争产品"
          @update:value="v => (form.products = v)"
        />
        <NText depth="3" class="crm-competitor-form__hint">后端暂无「竞争产品」字段，提交时随备注一起保存</NText>
      </NFormItem>
      <NFormItem label="所在地区：" required>
        <NSpace :size="8">
          <NInput
            :value="form.province"
            placeholder="省份"
            style="width: 160px"
            @update:value="v => (form.province = v)"
          />
          <NInput :value="form.city" placeholder="城市" style="width: 160px" @update:value="v => (form.city = v)" />
        </NSpace>
      </NFormItem>
      <NFormItem label="企业规模：">
        <NSelect
          :value="form.scale"
          :options="SCALE_OPTIONS"
          clearable
          placeholder="选择规模"
          @update:value="v => (form.scale = v)"
        />
      </NFormItem>
      <NFormItem label="详细地址：">
        <NInput :value="form.address" placeholder="请输入详细地址" @update:value="v => (form.address = v)" />
        <NText depth="3" class="crm-competitor-form__hint">后端暂无「详细地址」字段，提交时随备注一起保存</NText>
      </NFormItem>
      <NFormItem label="对手优势：">
        <NInput
          :value="form.advantage"
          type="textarea"
          :rows="3"
          placeholder="请输入对手优势"
          @update:value="v => (form.advantage = v)"
        />
      </NFormItem>
      <NFormItem label="对手劣势：">
        <NInput
          :value="form.disadvantage"
          type="textarea"
          :rows="3"
          placeholder="请输入对手劣势"
          @update:value="v => (form.disadvantage = v)"
        />
      </NFormItem>
      <NFormItem label="应对策略：">
        <NInput
          :value="form.strategy"
          type="textarea"
          :rows="3"
          placeholder="请输入应对策略"
          @update:value="v => (form.strategy = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-competitor-form__tip {
  margin-bottom: 12px;
}

.crm-competitor-form__hint {
  font-size: 12px;
}
</style>

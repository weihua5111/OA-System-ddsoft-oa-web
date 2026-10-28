<script setup lang="ts">
/**
 * 自动祝福设置 —— 短信祝福 / 邮件祝福 / 发送时间
 *
 * 20261028-chenweihua：原型《生日自动祝福功能设置》与《节假日自动祝福功能设置》
 * 的中间三段一模一样（发送手机短信祝福 → 短信内容 → 从短信模板库选择；
 * 发送邮件祝福 → 发件人 / 邮件标题 / 邮件正文 → 从邮件模板库选择；发送时间），
 * 所以抽成一个组件两页共用。
 *
 * <p>短信内容有 65 个字的上限（原型写死的口径），实时显示已输入字数；
 * 「从短信模板库选择 / 从邮件模板库选择」需要模板库接口（进度总表 BP-12），
 * 点了如实提示还没有后端，不假装选了就能填进来。
 */
import { computed } from 'vue';
import { useMessage } from 'naive-ui';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import { CRM_CARE_SEND_TIME_OPTIONS } from '@/views/cmrs/marketing/components/customerAttributeOptions';
import type { CareSettingForm } from '../careSetting';
import { CARE_SMS_MAX_LENGTH } from '../careSetting';

interface Props {
  /** 表单 */
  form: CareSettingForm;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:form': [value: CareSettingForm];
}>();

const message = useMessage();

/** 已输入字数 */
const smsLength = computed(() => props.form.smsContent.length);

/** 字数提示文案 */
const smsLengthTip = computed(() => `短信内容不能多于 ${CARE_SMS_MAX_LENGTH} 个字，当前已输入 ${smsLength.value} 个字`);

function patch(partial: Partial<CareSettingForm>): void {
  emit('update:form', { ...props.form, ...partial });
}

function onSmsContentChange(value: string | null): void {
  patch({ smsContent: value ?? '' });
}

function onTemplateLibraryPick(): void {
  message.warning('模板库还没有后端接口（进度总表 BP-12），暂时不能从模板库选择内容');
}
</script>

<template>
  <div class="crm-care-setting__section">
    <div class="crm-care-setting__row">
      <span class="crm-care-setting__label crm-care-setting__label--blank" />
      <NCheckbox :checked="props.form.smsEnabled" @update:checked="(v: boolean) => patch({ smsEnabled: v })">
        发送手机短信祝福
      </NCheckbox>
    </div>

    <div v-if="props.form.smsEnabled" class="crm-care-setting__row crm-care-setting__row--indent">
      <label class="crm-care-setting__label crm-care-setting__label--indent">
        <span class="crm-care-setting__required">*</span>
        短信内容：
      </label>
      <div class="crm-care-setting__field">
        <NInput
          :value="props.form.smsContent"
          type="textarea"
          :rows="3"
          :status="smsLength > CARE_SMS_MAX_LENGTH ? 'error' : undefined"
          @update:value="onSmsContentChange"
        />
        <div class="crm-care-setting__field-foot">
          <NText depth="3">{{ smsLengthTip }}</NText>
          <NButton text type="primary" @click="onTemplateLibraryPick">从短信模板库选择</NButton>
        </div>
      </div>
    </div>

    <div class="crm-care-setting__row">
      <span class="crm-care-setting__label crm-care-setting__label--blank" />
      <NCheckbox :checked="props.form.emailEnabled" @update:checked="(v: boolean) => patch({ emailEnabled: v })">
        发送邮件祝福
      </NCheckbox>
    </div>

    <template v-if="props.form.emailEnabled">
      <div class="crm-care-setting__row crm-care-setting__row--indent">
        <label class="crm-care-setting__label crm-care-setting__label--indent">
          <span class="crm-care-setting__required">*</span>
          发件人：
        </label>
        <NInput
          :value="props.form.senderEmail"
          class="crm-care-setting__input"
          placeholder="请写发件人邮箱地址，请填写公司内部邮件地址"
          @update:value="(v: string | null) => patch({ senderEmail: v ?? '' })"
        />
      </div>

      <div class="crm-care-setting__row crm-care-setting__row--indent">
        <label class="crm-care-setting__label crm-care-setting__label--indent">
          <span class="crm-care-setting__required">*</span>
          邮件标题：
        </label>
        <NInput
          :value="props.form.emailTitle"
          class="crm-care-setting__input"
          @update:value="(v: string | null) => patch({ emailTitle: v ?? '' })"
        />
      </div>

      <div class="crm-care-setting__row crm-care-setting__row--indent">
        <label class="crm-care-setting__label crm-care-setting__label--indent">
          <span class="crm-care-setting__required">*</span>
          邮件正文：
        </label>
        <div class="crm-care-setting__field">
          <RichTextEditor
            :model-value="props.form.emailBody"
            :height="260"
            placeholder="请输入邮件正文"
            @update:model-value="(v: string) => patch({ emailBody: v })"
          />
          <div class="crm-care-setting__field-foot">
            <NButton text type="primary" @click="onTemplateLibraryPick">从邮件模板库选择</NButton>
          </div>
        </div>
      </div>
    </template>

    <div class="crm-care-setting__row">
      <label class="crm-care-setting__label">
        <span class="crm-care-setting__required">*</span>
        发送时间：
      </label>
      <NSelect
        :value="props.form.sendTime"
        :options="CRM_CARE_SEND_TIME_OPTIONS"
        class="crm-care-setting__time"
        placeholder="选择时间"
        @update:value="(v: string | null) => patch({ sendTime: v })"
      />
    </div>
  </div>
</template>

<style scoped>
.crm-care-setting__section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-care-setting__row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-care-setting__row--indent {
  padding-left: 8px;
}

.crm-care-setting__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
}

.crm-care-setting__label--indent {
  width: 104px;
}

.crm-care-setting__label--blank {
  width: 104px;
}

.crm-care-setting__required {
  color: var(--n-color-error, #d03050);
  margin-right: 2px;
}

.crm-care-setting__input {
  width: 460px;
}

.crm-care-setting__time {
  width: 200px;
}

.crm-care-setting__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 560px;
}

.crm-care-setting__field-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
</style>

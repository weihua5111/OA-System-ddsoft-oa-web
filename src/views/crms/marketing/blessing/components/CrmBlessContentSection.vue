<script setup lang="ts">
/**
 * 自动祝福设置 —— 短信祝福 / 邮件祝福 / 发送时间
 *
 * 20261029-chenweihua：原型《生日自动祝福功能设置》与《节假日自动祝福功能设置》
 * 的中间三段一模一样（发送手机短信祝福 → 短信内容 → 从短信模板库选择；
 * 发送邮件祝福 → 发件人 / 邮件标题 / 邮件正文 → 从邮件模板库选择；发送时间），
 * 所以抽成一个组件两页共用。
 *
 * <p>短信内容有 65 个字的上限（原型写死的口径），实时显示已输入字数；
 * 「从短信模板库选择 / 从邮件模板库选择」由页面打开模板库选择面板，
 * 面板里没有后端模板表时如实提示，不假装选了就能填进来。
 */
import { computed } from 'vue';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import { CRM_CARE_SEND_TIME_OPTIONS } from '@/views/crms/marketing/components/customerAttributeOptions';
import type { BlessForm } from '../blessing';
import { BLESS_SMS_MAX_LENGTH } from '../blessing';

interface Props {
  /** 表单 */
  form: BlessForm;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:form': [value: BlessForm];
  pickSms: [];
  pickEmail: [];
}>();

/** 已输入字数 */
const smsLength = computed(() => props.form.smsContent.length);

/** 字数提示文案 */
const smsLengthTip = computed(() => `短信内容不能多于${BLESS_SMS_MAX_LENGTH}个字，当前已输入${smsLength.value}个字`);

/** 发件人输入框的提示（原型原文） */
const SENDER_PLACEHOLDER = '请写发件人邮箱地址，请填写公司内部邮件地址';

function patch(partial: Partial<BlessForm>): void {
  emit('update:form', { ...props.form, ...partial });
}

function onSmsContentChange(value: string | null): void {
  patch({ smsContent: value ?? '' });
}
</script>

<template>
  <div class="crm-bless-content">
    <div class="crm-bless-content__row">
      <span class="crm-bless-content__label crm-bless-content__label--blank" />
      <NCheckbox :checked="props.form.smsEnabled" @update:checked="(v: boolean) => patch({ smsEnabled: v })">
        发送手机短信祝福
      </NCheckbox>
    </div>

    <div v-if="props.form.smsEnabled" class="crm-bless-content__row crm-bless-content__row--indent">
      <label class="crm-bless-content__label">
        <span class="crm-bless-content__required">*</span>
        短信内容：
      </label>
      <div class="crm-bless-content__field">
        <NInput
          :value="props.form.smsContent"
          type="textarea"
          :rows="3"
          :status="smsLength > BLESS_SMS_MAX_LENGTH ? 'error' : undefined"
          @update:value="onSmsContentChange"
        />
        <div class="crm-bless-content__foot">
          <NButton text type="primary" @click="emit('pickSms')">从短信模板库选择</NButton>
          <NText depth="3">{{ smsLengthTip }}</NText>
        </div>
      </div>
    </div>

    <div class="crm-bless-content__row">
      <span class="crm-bless-content__label crm-bless-content__label--blank" />
      <NCheckbox :checked="props.form.emailEnabled" @update:checked="(v: boolean) => patch({ emailEnabled: v })">
        发送邮件祝福
      </NCheckbox>
    </div>

    <template v-if="props.form.emailEnabled">
      <div class="crm-bless-content__row crm-bless-content__row--indent">
        <label class="crm-bless-content__label">
          <span class="crm-bless-content__required">*</span>
          发件人：
        </label>
        <NInput
          :value="props.form.senderEmail"
          class="crm-bless-content__input"
          :placeholder="SENDER_PLACEHOLDER"
          @update:value="(v: string | null) => patch({ senderEmail: v ?? '' })"
        />
      </div>

      <div class="crm-bless-content__row crm-bless-content__row--indent">
        <label class="crm-bless-content__label">
          <span class="crm-bless-content__required">*</span>
          邮件标题：
        </label>
        <NInput
          :value="props.form.emailTitle"
          class="crm-bless-content__input"
          @update:value="(v: string | null) => patch({ emailTitle: v ?? '' })"
        />
      </div>

      <div class="crm-bless-content__row crm-bless-content__row--indent">
        <label class="crm-bless-content__label">
          <span class="crm-bless-content__required">*</span>
          邮件正文：
        </label>
        <div class="crm-bless-content__field">
          <RichTextEditor
            :model-value="props.form.emailBody"
            :height="260"
            placeholder="请输入邮件正文"
            @update:model-value="(v: string) => patch({ emailBody: v })"
          />
          <div class="crm-bless-content__foot">
            <NButton text type="primary" @click="emit('pickEmail')">从邮件模板库选择</NButton>
          </div>
        </div>
      </div>
    </template>

    <div class="crm-bless-content__row">
      <label class="crm-bless-content__label">
        <span class="crm-bless-content__required">*</span>
        发送时间：
      </label>
      <NSelect
        :value="props.form.sendTime"
        :options="CRM_CARE_SEND_TIME_OPTIONS"
        class="crm-bless-content__time"
        placeholder="选择时间"
        @update:value="(v: string | null) => patch({ sendTime: v })"
      />
    </div>
  </div>
</template>

<style scoped>
.crm-bless-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-bless-content__row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-bless-content__row--indent {
  padding-left: 8px;
}

.crm-bless-content__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
}

.crm-bless-content__label--blank {
  width: 104px;
}

.crm-bless-content__required {
  color: #d03050;
  margin-right: 2px;
}

.crm-bless-content__input {
  width: 460px;
}

.crm-bless-content__time {
  width: 200px;
}

.crm-bless-content__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 560px;
}

.crm-bless-content__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
</style>

<script setup lang="ts">
/**
 * 跟进记录新增 / 编辑弹窗
 *
 * 20261026-chenweihua：跟进记录是跨实体（线索 / 客户 / 商机 / 订单）的通用对象，
 * 所以表单只收「方式、内容、时间、计划」，业务对象由调用方带进来 ——
 * 让用户在一个下拉里同时选业务对象和对象 ID 反而更容易填错。
 */
import { reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { crmFollowupApi } from '@/service/api/crms';
import { CRM_BIZ_TYPE_LABEL, CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmBizType, CrmFollowType } from '@/types/api/crms';

interface Props {
  show: boolean;
  /** 业务对象类型：线索 / 客户 / 商机 / 订单 */
  bizType: CrmBizType;
  /** 业务对象 ID */
  bizId: string;
  /** 业务对象名称（展示用） */
  bizName?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);

const followTypeOptions = buildCrmOptions(CRM_FOLLOW_TYPE_LABEL);

const form = reactive({
  followType: 'phone' as CrmFollowType,
  followTime: Date.now() as number | null,
  content: '',
  nextFollowupTime: null as number | null,
  nextContent: ''
});

watch(
  () => props.show,
  show => {
    if (!show) return;
    form.followType = 'phone';
    form.followTime = Date.now();
    form.content = '';
    form.nextFollowupTime = null;
    form.nextContent = '';
  }
);

function onFollowTypeChange(value: string | null): void {
  form.followType = value as CrmFollowType;
}

async function handleSubmit(): Promise<void> {
  if (!props.bizId) {
    message.warning('缺少跟进对象');
    return;
  }
  if (!form.content.trim()) {
    message.warning('请填写跟进内容');
    return;
  }
  submitting.value = true;
  try {
    await crmFollowupApi.create({
      bizType: props.bizType,
      bizId: props.bizId,
      bizName: props.bizName ?? null,
      followType: form.followType,
      content: form.content.trim(),
      followTime: form.followTime
        ? dayjs(form.followTime).format('YYYY-MM-DD HH:mm:ss')
        : dayjs().format('YYYY-MM-DD HH:mm:ss'),
      nextFollowupTime: form.nextFollowupTime ? dayjs(form.nextFollowupTime).format('YYYY-MM-DD HH:mm:ss') : null,
      nextContent: form.nextContent.trim() || null,
      attachments: []
    });
    message.success('跟进记录已保存');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <NModal
    preset="card"
    :show="show"
    :mask-closable="false"
    style="width: 1080px; max-height: 85vh"
    title="写新跟进"
    @update:show="emit('update:show', $event)"
  >
    <NForm class="crm-form-grid" label-placement="left" :show-feedback="false">
      <NFormItem label="跟进对象">
        <NInput :value="`${CRM_BIZ_TYPE_LABEL[bizType]} · ${bizName || bizId}`" readonly />
      </NFormItem>
      <NFormItem label="跟进方式" required>
        <NSelect :value="form.followType" :options="followTypeOptions" @update:value="onFollowTypeChange" />
      </NFormItem>
      <NFormItem label="跟进时间">
        <NDatePicker
          :value="form.followTime"
          type="datetime"
          class="crm-field-full"
          @update:value="v => (form.followTime = v)"
        />
      </NFormItem>
      <NFormItem label="跟进内容" required>
        <NInput
          :value="form.content"
          type="textarea"
          :rows="4"
          placeholder="本次沟通的结论与客户反馈"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="下次跟进时间">
        <NDatePicker
          :value="form.nextFollowupTime"
          type="datetime"
          class="crm-field-full"
          @update:value="v => (form.nextFollowupTime = v)"
        />
      </NFormItem>
      <NFormItem label="下次跟进计划">
        <NInput
          :value="form.nextContent"
          placeholder="例如：下周上门演示报价方案"
          @update:value="v => (form.nextContent = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
/* 跟进时间这类要占满一行的输入框 */
.crm-field-full {
  width: 100%;
}
</style>

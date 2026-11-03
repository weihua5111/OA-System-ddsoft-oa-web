<script setup lang="ts">
/**
 * 客户详情 · 上传附件弹窗
 *
 * 20261029-chenweihua：原型的「上传附件」面板在客户详情里出现三次
 * （相关附件页签的添加、费用表单的上传附件、活动详情的上传附件），字段完全一样，
 * 所以抽成一个组件而不是各写一遍。
 *
 * <p>后端没有独立的附件表 —— 附件随跟进记录保存（attachments jsonb）。
 * 这里保留原型的控件与提示，并把「附件实际存在哪里」写清楚，
 * 而不是做一个点了没反应的假上传。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';

interface Props {
  show: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
}>();

const message = useMessage();
const remark = ref('');
const fileName = ref('');

/** 原型的字数提示 */
const remarkCount = computed(() => `${remark.value.length}/300`);

/** 允许的格式提示（原文照抄） */
const ACCEPT_HINT = '支持格式：.rar .zip .doc .docx .pdf ，单个文件不能超过20MB';

function handleFileChange(file: { file?: { name?: string } }): void {
  fileName.value = file.file?.name ?? '';
}

function handleSubmit(): void {
  message.warning('附件随跟进记录保存，请到「跟进记录」页签用「写跟进」上传附件');
  emit('update:show', false);
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    remark.value = '';
    fileName.value = '';
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 760px; max-height: 85vh"
    title="上传附件"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="90" size="small">
      <NFormItem label="选择附件：" required>
        <NUpload :default-upload="false" :max="1" @change="handleFileChange">
          <NButton size="small">选择附件</NButton>
        </NUpload>
        <NText depth="3" class="crm-upload__hint">{{ ACCEPT_HINT }}</NText>
        <NText v-if="fileName" depth="3" class="crm-upload__hint">已选：{{ fileName }}</NText>
      </NFormItem>
      <NFormItem label="备注信息：">
        <NInput
          :value="remark"
          type="textarea"
          :rows="3"
          maxlength="300"
          show-count
          placeholder="请输入备注信息"
          @update:value="v => (remark = v)"
        />
        <NText depth="3" class="crm-upload__hint">已输入{{ remarkCount }}</NText>
      </NFormItem>
    </NForm>
    <NAlert type="info" :bordered="false" size="small">
      后端没有独立的附件表，附件随跟进记录保存；请到「跟进记录」页签用「写跟进」上传附件。
    </NAlert>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-upload__hint {
  font-size: 12px;
}
</style>

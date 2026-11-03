<script setup lang="ts">
/**
 * 发布公告弹窗（结构级 1:1 对齐原型《系统公告》的「发布公告」动态面板）
 *
 * 20261030-chenweihua：原型的面板逐项是
 * 选择栏目：/ 接收人员：/ 公告标题：/ 公告详情：/ 文件上传：/ 其它设置：/ 提醒方式：，
 * 底部 发布 / 取消。
 *
 * <p>20261030-chenweihua：平台的通知公告表只有 noticeTitle / noticeType / noticeContent / status，
 * 「接收人员 / 附件 / 允许评论 / 允许下载附件 / 提醒方式」五项后端都没有列也没有入参 ——
 * 所以这五项**保留控件 + 如实写明**，不假装提交后能生效；
 * 标题 / 栏目 / 正文三项是真落库的。
 */
import { computed, reactive, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NText,
  NUpload
} from 'naive-ui';
import {
  CRM_NOTICE_ATTACHMENT_HINT,
  CRM_NOTICE_COLUMN_MAX_LENGTH,
  CRM_NOTICE_COLUMN_OPTIONS,
  CRM_NOTICE_NOTIFY_OPTIONS,
  CRM_NOTICE_RECEIVER_OPTIONS,
  CRM_NOTICE_TITLE_MAX_LENGTH
} from '../noticeTexts';

/** 提交载荷 */
export interface CrmNoticePublishPayload {
  /** 栏目名 */
  column: string;
  /** 接收人员范围：all 全体成员 / designated 指定人员 */
  receiverScope: string;
  /** 指定人员 id 列表 */
  receiverIds: string[];
  /** 公告标题 */
  title: string;
  /** 公告详情 */
  content: string;
  /** 允许评论 */
  allowComment: boolean;
  /** 允许下载附件 */
  allowDownload: boolean;
  /** 提醒方式 */
  notifyChannels: string[];
  /** 附件文件名（后端没有上传端点，只记文件名） */
  fileName: string;
}

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 提交中 */
  submitting?: boolean;
}

const props = withDefaults(defineProps<Props>(), { submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  submit: [payload: CrmNoticePublishPayload];
}>();

/** 表单态 */
const form = reactive({
  column: '内部分享',
  receiverScope: 'all',
  title: '',
  content: '',
  allowComment: false,
  allowDownload: false,
  notifyChannels: ['系统消息'] as string[],
  fileName: ''
});

/** 栏目下拉 */
const columnOptions = computed(() => CRM_NOTICE_COLUMN_OPTIONS.map(item => ({ label: item.label, value: item.value })));

/** 接收人员下拉 */
const receiverOptions = computed(() =>
  CRM_NOTICE_RECEIVER_OPTIONS.map(item => ({ label: item.label, value: item.value }))
);

/** 提醒方式的复选项 */
const notifyOptions = computed(() => CRM_NOTICE_NOTIFY_OPTIONS.map(item => ({ label: item, value: item })));

/** 附件名（后端没有上传端点，只记文件名） */
const pickedFile = computed(() => (form.fileName ? form.fileName : ''));

/**
 * 选附件。
 *
 * 20261030-chenweihua：附件没有后端端点，只记文件名，
 * 页面上写明「本轮仅记录文件名，未上传文件本体」。
 *
 * @param info 上传组件回传的文件信息
 */
function handleFileChange(info: { file: { name?: string } }): void {
  form.fileName = info.file?.name ?? '';
}

/** 提交 */
function handleSubmit(): void {
  emit('submit', {
    column: form.column,
    receiverScope: form.receiverScope,
    receiverIds: [],
    title: form.title,
    content: form.content,
    allowComment: form.allowComment,
    allowDownload: form.allowDownload,
    notifyChannels: [...form.notifyChannels],
    fileName: form.fileName
  });
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    form.column = '内部分享';
    form.receiverScope = 'all';
    form.title = '';
    form.content = '';
    form.allowComment = false;
    form.allowDownload = false;
    form.notifyChannels = ['系统消息'];
    form.fileName = '';
  }
);
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    title="发布公告"
    class="crm-notice-publish"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small" :show-feedback="false">
      <NFormItem label="选择栏目：">
        <NSelect
          :value="form.column"
          :options="columnOptions"
          placeholder="选择栏目"
          class="crm-notice-publish__field"
          @update:value="v => (form.column = v)"
        />
        <NText depth="3" class="crm-notice-publish__hint">不能超过{{ CRM_NOTICE_COLUMN_MAX_LENGTH }}个字</NText>
      </NFormItem>

      <NFormItem label="接收人员：">
        <NSelect
          :value="form.receiverScope"
          :options="receiverOptions"
          placeholder="接收人员"
          class="crm-notice-publish__field"
          @update:value="v => (form.receiverScope = v)"
        />
      </NFormItem>

      <NFormItem label="公告标题：">
        <NInput
          :value="form.title"
          placeholder="公告标题"
          :maxlength="CRM_NOTICE_TITLE_MAX_LENGTH"
          show-count
          class="crm-notice-publish__field"
          @update:value="v => (form.title = v)"
        />
        <NText depth="3" class="crm-notice-publish__hint">不能超过{{ CRM_NOTICE_TITLE_MAX_LENGTH }}个字</NText>
      </NFormItem>

      <NFormItem label="公告详情：">
        <NInput
          :value="form.content"
          type="textarea"
          :rows="6"
          placeholder="公告详情"
          class="crm-notice-publish__field"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>

      <NFormItem label="文件上传：">
        <NUpload :default-upload="false" :max="1" accept=".rar,.zip,.doc,.docx,.pdf" @change="handleFileChange">
          <NButton size="small">选择附件</NButton>
        </NUpload>
        <NText depth="3" class="crm-notice-publish__hint">{{ CRM_NOTICE_ATTACHMENT_HINT }}</NText>
        <NText v-if="pickedFile" depth="3" class="crm-notice-publish__picked">已选择：{{ pickedFile }}</NText>
      </NFormItem>

      <NFormItem label="其它设置：">
        <NSpace :size="16">
          <NCheckbox :checked="form.allowComment" @update:checked="v => (form.allowComment = v)">允许评论</NCheckbox>
          <NCheckbox :checked="form.allowDownload" @update:checked="v => (form.allowDownload = v)">
            允许下载附件
          </NCheckbox>
        </NSpace>
      </NFormItem>

      <NFormItem label="提醒方式：">
        <NCheckboxGroup :value="form.notifyChannels" @update:value="v => (form.notifyChannels = v.map(String))">
          <NSpace :size="16">
            <NCheckbox v-for="item in notifyOptions" :key="item.value" :value="item.value">{{ item.label }}</NCheckbox>
          </NSpace>
        </NCheckboxGroup>
      </NFormItem>
    </NForm>

    <NAlert type="info" :bordered="false" size="small" class="crm-notice-publish__gap">
      平台公告表只有标题、栏目（按通知类型映射）、详情三项字段；
      接收人员、附件、其它设置、提醒方式后端暂无列与入参（进度总表 BP 包）， 附件本轮仅记录文件名，未上传文件本体。
    </NAlert>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="props.submitting" @click="handleSubmit">发布</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-notice-publish__field {
  width: 100%;
}

.crm-notice-publish__hint {
  font-size: 12px;
  margin-top: 2px;
}

.crm-notice-publish__picked {
  font-size: 12px;
}

.crm-notice-publish__gap {
  margin-top: 12px;
}
</style>

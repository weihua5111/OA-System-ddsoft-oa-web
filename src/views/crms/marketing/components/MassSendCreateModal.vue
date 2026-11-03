<script setup lang="ts">
/**
 * 新建群发弹窗（原型《新建群发》= 群发短信 /《新建群发_1》= 群发邮件）
 *
 * 20261030-chenweihua：两张原型的版式一样 —— 左边是接收对象面板，
 * 右边是内容输入 + 发送时间 + 两个提交按钮 + 三段说明（使用说明 / 变量说明 / 内容说明），
 * 只有措辞随渠道变（短信内容 / 邮件标题、号码 / 邮箱），所以做成一个组件按 channel 取文案。
 *
 * <p>20261030-chenweihua：原型只有「提交审核」「保存群发」两个按钮，
 * 没有「任务名称」输入框，但后端群发任务的 taskName 是必填 ——
 * 任务名取内容前 20 个字（见 massSendTaskNameOf），不在原型没有的位置塞输入框。
 *
 * <p><b>20261102-chenweihua（BP-07）：「从模板库选择」不再跳页</b>，
 * 改成打开模板库选择面板（真数据、可新建），
 * 选中后把模板内容填进输入框并记下 templateId ——
 * 邮件群发任务只有一个 content 列（邮件标题），邮件正文在模板里，templateId 就是那条引用。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { CrmCustomer } from '@/types/api/crms';
import CrmTemplateSelectModal from '@/views/crms/marketing/template/components/CrmTemplateSelectModal.vue';
import type { TemplateRow } from '@/views/crms/marketing/template/template';
import MassSendTargetPanel from './MassSendTargetPanel.vue';
import type { MassSendChannel, MassSendCreateResult, MassSendSourceMode, MassSendTarget } from './massSendCreate';
import {
  MASS_SEND_CHANNEL_TEXT,
  MASS_SEND_CONTENT_NOTES,
  MASS_SEND_MAX_ADDRESS_COUNT,
  MASS_SEND_USAGE_NOTES,
  MASS_SEND_VARIABLE_NOTES,
  massSendTaskNameOf
} from './massSendCreate';

interface Props {
  /** 渠道：短信 / 邮件 */
  channel: MassSendChannel;
  /** 客户全集（条件筛选用） */
  customers: CrmCustomer[];
  /** 提交中 */
  submitting: boolean;
  /** 编辑时的原始任务（null = 新建） */
  task?: { content?: string | null; templateId?: string | null } | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [result: MassSendCreateResult];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 渠道文案 */
const channelText = computed(() => MASS_SEND_CHANNEL_TEXT[props.channel]);

/** 群发内容（短信正文 / 邮件标题） */
const content = ref('');

/** 选中的模板 id（BP-07） */
const templateId = ref<string | null>(null);

/** 模板库选择面板开关 */
const templateSelectShow = ref(false);

/** 接收对象来源方式 */
const sourceMode = ref<MassSendSourceMode>('business');

/** 已选接收对象 */
const targets = ref<MassSendTarget[]>([]);

/** 定时发送时间（后端暂无入参，只用来提示） */
const sendTime = ref<number | null>(null);

/** 「剩余可用短信条数：」（邮件原型没有这一行） */
const quotaText = computed(() => (props.channel === 'sms' ? '剩余可用短信条数：—' : ''));

/** 额度接口缺失提示 */
const QUOTA_TIP = '后端暂未提供短信额度接口（进度总表 BP-07）。';

/** 字数统计文案 */
const counterText = computed(() => {
  const label = channelText.value.contentLabel.replace('：', '');
  return `${label}不能多于${channelText.value.maxLength}个字，当前已输入${content.value.length}个字`;
});

/** 三段说明的标题 */
const NOTE_TITLES = ['使用说明：', '变量说明：', '内容说明：'];

/** 三段说明的条目 */
const noteGroups = computed(() => [
  MASS_SEND_USAGE_NOTES[props.channel],
  MASS_SEND_VARIABLE_NOTES,
  MASS_SEND_CONTENT_NOTES
]);

/** 收不到后端的来源档位 */
const UNSUPPORTED_MODES: MassSendSourceMode[] = ['manual', 'import', 'team'];

/** 当前档位后端能不能接住 */
const modeSupported = computed(() => !UNSUPPORTED_MODES.includes(sourceMode.value));

/** 不能提交时的原因 */
const blockReason = computed(() => {
  const text = content.value.trim();
  if (!text) return '请先填写群发内容';
  if (text.length > channelText.value.maxLength) {
    return `内容不能多于${channelText.value.maxLength}个字`;
  }
  if (!modeSupported.value) {
    return '这一档的接收清单后端还没有入参（进度总表 BP-07），请改用「根据业务添加」或「指定条件客户」';
  }
  if (!targets.value.length) return '请先添加接收对象';
  return '';
});

/** 能不能提交 */
const canSubmit = computed(() => !blockReason.value);

/** 打开时按原始任务回填 */
watch(
  () => [show.value, props.task] as const,
  ([visible]) => {
    if (!visible) return;
    content.value = props.task?.content ?? '';
    templateId.value = props.task?.templateId ?? null;
    sourceMode.value = 'business';
    targets.value = [];
    sendTime.value = null;
  }
);

/** 打开模板库选择面板 */
function handleTemplatePick(): void {
  templateSelectShow.value = true;
}

/** 使用选中的模板：填内容并记下模板 id */
function handleUseTemplate(row: TemplateRow): void {
  content.value = row.content;
  templateId.value = row.id;
  templateSelectShow.value = false;
  message.info('模板内容已填入');
}

/**
 * 提交。
 *
 * @param submitForAudit 是否推进到「待审核」
 */
function handleSubmit(submitForAudit: boolean): void {
  if (!canSubmit.value) {
    message.warning(blockReason.value);
    return;
  }
  const text = content.value.trim();
  const payload = {
    taskName: massSendTaskNameOf(text),
    content: text,
    templateId: templateId.value,
    targetType: targets.value[0]?.kind ?? 'customer',
    targetIds: targets.value.map(item => item.id),
    targetCount: targets.value.length
  };
  emit('submit', { payload, submitForAudit, sendTime: sendTime.value });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ maxHeight: '85vh' }"
    class="mass-send-create"
    :title="channelText.title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <div class="mass-send-create__layout">
      <MassSendTargetPanel
        :kind="props.channel === 'sms' ? 'phone' : 'email'"
        :source-mode="sourceMode"
        :targets="targets"
        :customers="props.customers"
        :max-count="MASS_SEND_MAX_ADDRESS_COUNT"
        @update:source-mode="v => (sourceMode = v)"
        @update:targets="v => (targets = v)"
      />

      <div class="mass-send-create__main">
        <div v-if="quotaText" class="mass-send-create__quota">
          <span>{{ quotaText }}</span>
          <NText depth="3">{{ QUOTA_TIP }}</NText>
        </div>

        <NInput
          :value="content"
          type="textarea"
          :rows="6"
          :placeholder="channelText.placeholder"
          :maxlength="channelText.maxLength"
          show-count
          @update:value="v => (content = v)"
        />

        <NButton text type="primary" class="mass-send-create__template" @click="handleTemplatePick">
          {{ channelText.templateLink }}
        </NButton>

        <NText depth="3" class="mass-send-create__counter">{{ counterText }}</NText>

        <div class="mass-send-create__actions">
          <NDatePicker
            :value="sendTime"
            type="datetime"
            clearable
            placeholder="发送时间"
            class="mass-send-create__date"
            @update:value="v => (sendTime = v)"
          />
          <NSpace :size="8">
            <NButton type="primary" :loading="props.submitting" :disabled="!canSubmit" @click="handleSubmit(true)">
              提交审核
            </NButton>
            <NButton type="primary" :loading="props.submitting" :disabled="!canSubmit" @click="handleSubmit(false)">
              保存群发
            </NButton>
          </NSpace>
        </div>

        <NAlert v-if="blockReason" type="warning" :bordered="false" size="small">
          {{ blockReason }}
        </NAlert>

        <div v-for="(group, groupIndex) in noteGroups" :key="NOTE_TITLES[groupIndex]" class="mass-send-create__notes">
          <div class="mass-send-create__notes-title">{{ NOTE_TITLES[groupIndex] }}</div>
          <div v-for="(note, noteIndex) in group" :key="note" class="mass-send-create__notes-item">
            {{ noteIndex + 1 }}、{{ note }}
          </div>
        </div>
      </div>
    </div>

    <!--
      20261102-chenweihua：模板库选择面板放在本弹窗内部 ——
      本仓 ESLint 开了 vue/no-multiple-template-root，弹窗外再挂一个根节点会直接报错；
      Naive UI 的弹窗会 teleport 到 body，嵌套弹窗的层级由组件自己管。
    -->
    <CrmTemplateSelectModal
      :show="templateSelectShow"
      :type="props.channel"
      @update:show="v => (templateSelectShow = v)"
      @use="handleUseTemplate"
    />
  </NModal>
</template>

<style scoped>
.mass-send-create {
  width: 1080px;
}

.mass-send-create__layout {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.mass-send-create__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mass-send-create__quota {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.mass-send-create__template {
  align-self: flex-start;
  padding-left: 0;
}

.mass-send-create__counter {
  font-size: 12px;
}

.mass-send-create__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.mass-send-create__date {
  width: 260px;
}

.mass-send-create__notes {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.9;
  opacity: 0.9;
}

.mass-send-create__notes-title {
  font-weight: 600;
}

.mass-send-create__notes-item {
  padding-left: 12px;
}
</style>

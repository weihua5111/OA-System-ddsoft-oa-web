<script setup lang="ts">
/**
 * 群发审核弹窗（原型《短信群发》《邮件群发》《群发审核》里的「审核处理」面板）
 *
 * 20261030-chenweihua：原型这一块是「通知人员 / 备注信息 / 处理方式（通过 · 否决）」，
 * 后端审核接口只收 pass 与 remark 两个字段，「通知人员」没有落库位置 ——
 * 控件按原型留着，并如实说明它暂时不生效。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 审核对象名称（弹窗标题用） */
  taskName?: string | null;
  /** 通知人员候选 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交审核：pass 为通过与否，remark 为审核意见 */
  submit: [payload: { pass: boolean; remark: string }];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 处理方式：通过 / 否决 */
const pass = ref(true);

/** 备注信息 */
const remark = ref('');

/** 通知人员 */
const notifyIds = ref<string[]>([]);

/** 弹窗标题 */
const title = computed(() => (props.taskName ? `群发审核「${props.taskName}」` : '群发审核'));

/** 备注字数上限（原型标注「已输入0/300」） */
const REMARK_MAX = 300;

/** 通知人员没有落库位置的说明 */
const NOTIFY_TIP = '后端审核接口只收「通过与否」与「备注」两个字段，通知人员暂不落库（进度总表 BP-07）。';

watch(
  () => show.value,
  value => {
    if (!value) return;
    pass.value = true;
    remark.value = '';
    notifyIds.value = [];
  }
);

function handleSubmit(): void {
  if (!pass.value && !remark.value.trim()) {
    message.warning('否决时必须填写备注信息');
    return;
  }
  emit('submit', { pass: pass.value, remark: remark.value.trim() });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '960px', maxHeight: '85vh' }"
    class="mass-send-review"
    :title="title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <div class="mass-send-review__section-title">审核处理</div>

    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem label="通知人员：">
        <NSelect
          :value="notifyIds"
          :options="props.userOptions"
          multiple
          filterable
          max-tag-count="responsive"
          placeholder="选择需要通知的人员"
          @update:value="v => (notifyIds = v)"
        />
      </NFormItem>

      <NFormItem label="备注信息：">
        <NInput
          :value="remark"
          type="textarea"
          :rows="3"
          :maxlength="REMARK_MAX"
          show-count
          placeholder="请输入备注信息"
          @update:value="v => (remark = v)"
        />
      </NFormItem>

      <NFormItem label="处理方式：">
        <NRadioGroup :value="pass" @update:value="v => (pass = v)">
          <NRadioButton :value="true">通过</NRadioButton>
          <NRadioButton :value="false">否决</NRadioButton>
        </NRadioGroup>
      </NFormItem>
    </NForm>

    <NText depth="3" class="mass-send-review__note">注：审批完成后，将自动通知到所选人员。</NText>
    <NAlert type="warning" :bordered="false" size="small">
      {{ NOTIFY_TIP }}
    </NAlert>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="props.submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mass-send-review {
  width: 960px;
}

.mass-send-review__section-title {
  font-weight: 600;
  margin-bottom: 12px;
}

.mass-send-review__note {
  display: block;
  margin-bottom: 8px;
}
</style>

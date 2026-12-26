<script setup lang="ts">
/**
 * 转交选择器组件
 * @description 从tr完整迁移100%功能
 * @author 2026-06-08
 */
import { computed, reactive, ref } from 'vue';
import { NButton, NCard, NForm, NFormItem, NInput, NModal, NSpace, NText, useDialog, useMessage } from 'naive-ui';
import { fetchAddTempSignUser } from '@/service/api/workflow';
import { $t } from '@/locales';
// 2026-06-08 从tr迁移：引入API

// visible 可选：支持父组件 v-model:visible 受控，也支持通过 defineExpose 的 show() 命令式打开
const props = withDefaults(defineProps<{ visible?: boolean }>(), { visible: false });

const emit = defineEmits<{
  'update:visible': [val: boolean];
  'select-user': [];
  'select-participants': [];
  confirm: [data: TransferFormData];
  cancel: [];
}>();

/** 命令式 show() 打开时的内部显隐；与受控 visible 取或 */
const innerVisible = ref(false);
const modalShow = computed(() => props.visible || innerVisible.value);

defineOptions({ name: 'TransferSelector' });

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const formData = reactive({
  instId: '',
  taskId: '',
  stepId: '',
  sponsorId: '',
  sponsorName: '',
  participantIds: [] as string[],
  participantNames: '',
  message: ''
});
type TransferFormData = typeof formData;

const tempSponsor = ref<{ id: string; name: string } | null>(null);
const tempParticipants = ref<{ id: string; name: string }[]>([]);

function show(instId: string, taskId: string, stepId: string, busName: string) {
  formData.instId = instId;
  formData.taskId = taskId;
  formData.stepId = stepId;
  formData.message = `您有一条待办业务："关于${busName}"的，请及时办理！`;
  formData.sponsorId = '';
  formData.sponsorName = '';
  formData.participantIds = [];
  formData.participantNames = '';
  tempSponsor.value = null;
  tempParticipants.value = [];
  innerVisible.value = true;
}

// 2026-06-08 从tr迁移：选择主办人（通过emit让父组件处理）
function selectSponsor() {
  emit('select-user');
}

// 2026-06-08 从tr迁移：选择经办人（通过emit让父组件处理）
function selectParticipants() {
  emit('select-participants');
}

function clearSponsor() {
  const oldSponsorId = formData.sponsorId;
  tempSponsor.value = null;
  formData.sponsorId = '';
  formData.sponsorName = '';

  // 2026-06-08 从tr迁移：如果经办人列表中有被清除的主办人，也一并清除
  if (formData.participantIds.length > 0) {
    formData.participantIds = formData.participantIds.filter(id => id !== oldSponsorId);
    formData.participantNames = formData.participantNames
      .replace(`${formData.sponsorName}、`, '')
      .replace(`、${formData.sponsorName}`, '')
      .replace(formData.sponsorName, '');
  }
}

function clearParticipants() {
  // 2026-06-08 从tr迁移：清空经办人，如果主办人存在则只保留主办人
  if (formData.sponsorId) {
    formData.participantIds = [formData.sponsorId];
    formData.participantNames = formData.sponsorName;
  } else {
    formData.participantIds = [];
    formData.participantNames = '';
  }
  tempParticipants.value = [];
}

// 2026-06-08 从tr迁移：设置选中的主办人（由父组件调用）
function setSelectedSponsor(user: { id?: string; name?: string }) {
  if (user) {
    tempSponsor.value = { id: user.id || '', name: user.name || '' };
    formData.sponsorId = user.id || '';
    formData.sponsorName = user.name || '';
  }
}

// 2026-06-08 从tr迁移：设置选中的经办人（由父组件调用）
function setSelectedParticipants(users: { id?: string; name?: string }[]) {
  if (users && users.length > 0) {
    tempParticipants.value = users.map(u => ({ id: u.id || '', name: u.name || '' }));
    formData.participantIds = users.map(u => u.id || '');
    formData.participantNames = users.map(u => u.name || '').join('、');
  }
}

// 2026-06-08 从tr迁移：确认转交
async function handleConfirm() {
  if (formData.participantIds.length === 0) {
    message.warning($t('workflow.transferSelector.selectWarning') || '请选择经办人');
    return;
  }

  // 2026-06-08 从tr迁移：确认转交流前弹出确认框
  dialog.warning({
    title: $t('common.tip') || '提示',
    content: $t('workflow.transferSelector.confirmTransfer') || '确定要进行转交吗？',
    positiveText: $t('common.confirm') || '确定',
    negativeText: $t('common.cancel') || '取消',
    async onPositiveClick() {
      loading.value = true;
      try {
        // 2026-06-08 从tr迁移：调用加签/临时经办人API
        await fetchAddTempSignUser({
          instId: formData.instId,
          stepId: formData.stepId,
          userId: formData.participantIds.join(',')
        });
        message.success($t('workflow.transferSelector.transferSuccess') || '转交成功');
        emit('confirm', { ...formData });
        innerVisible.value = false;
        emit('update:visible', false);
      } catch (error) {
        console.error('转交失败:', error);
        message.error($t('workflow.transferSelector.transferFailed') || '转交失败');
      } finally {
        loading.value = false;
      }
    }
  });
}

function handleCancel() {
  emit('cancel');
  innerVisible.value = false;
  emit('update:visible', false);
}

function handleClose(val: boolean) {
  innerVisible.value = val;
  emit('update:visible', val);
}

// 暴露方法给父组件调用
defineExpose({
  show,
  setSelectedSponsor,
  setSelectedParticipants
});
</script>

<template>
  <NModal
    :show="modalShow"
    preset="card"
    class="transfer-selector-modal"
    style="width: 600px"
    :title="$t('workflow.transferSelector.title') || '转交流程'"
    @update:show="handleClose"
  >
    <NForm label-placement="top">
      <!-- 主办人选择 -->
      <NFormItem :label="$t('workflow.transferSelector.sponsor') || '主办人'">
        <div class="user-section">
          <div class="current-user">
            <span class="label">{{ $t('workflow.transferSelector.sponsor') || '主办人' }}：</span>
            <NText>{{ formData.sponsorName || '-' }}</NText>
          </div>
          <NSpace>
            <!-- 2026-06-08 从tr迁移：选择主办人按钮 -->
            <NButton type="primary" size="small" @click="selectSponsor">
              {{ $t('workflow.transferSelector.selectSponsor') || '选择主办人' }}
            </NButton>
            <NButton size="small" @click="clearSponsor">
              {{ $t('workflow.transferSelector.clearSponsor') || '清空主办人' }}
            </NButton>
          </NSpace>
        </div>
      </NFormItem>

      <!-- 经办人选择 -->
      <NFormItem :label="$t('workflow.transferSelector.participant') || '经办人'">
        <div class="user-section">
          <div class="current-user">
            <span class="label">{{ $t('workflow.transferSelector.participant') || '经办人' }}：</span>
            <NText>{{ formData.participantNames || '-' }}</NText>
          </div>
          <NSpace>
            <!-- 2026-06-08 从tr迁移：选择经办人按钮（多选） -->
            <NButton type="primary" size="small" @click="selectParticipants">
              {{ $t('workflow.transferSelector.selectParticipant') || '选择经办人' }}
            </NButton>
            <NButton size="small" @click="clearParticipants">
              {{ $t('workflow.transferSelector.clearParticipant') || '清空经办人' }}
            </NButton>
          </NSpace>
        </div>
      </NFormItem>

      <!-- 消息通知 -->
      <NFormItem :label="$t('workflow.transferSelector.message') || '消息通知'">
        <NInput
          v-model:value="formData.message"
          type="textarea"
          :rows="4"
          :placeholder="$t('workflow.transferSelector.messagePlaceholder') || '请输入消息通知内容'"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="loading" @click="handleConfirm">
          {{ $t('common.confirm') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.user-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.current-user {
  display: flex;
  align-items: center;
  gap: 8px;
}

.label {
  font-weight: 500;
  min-width: 70px;
}
</style>

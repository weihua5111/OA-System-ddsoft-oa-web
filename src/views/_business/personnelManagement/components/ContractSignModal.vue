<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 合同签署组件
 * FlowEngine - 合同管理模块
 * 功能：电子签章、签名确认
 */
import { ref, computed } from 'vue';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

const currentDateTime = computed(() => new Date().toLocaleString(getLocale()));
import {
  NModal,
  NCard,
  NButton,
  NIcon,
  NSpace,
  NAlert,
  NSpin,
  useMessage,
  useDialog
} from 'naive-ui';
import {
  CheckmarkOutline,
  DocumentTextOutline,
  TimeOutline
} from '@vicons/ionicons5';;;
import SignatureUpload from './SignatureUpload.vue';

defineOptions({ name: 'ContractSignModal' });

const props = defineProps<{
  visible: boolean;
  contractId?: string;
  contractName?: string;
  contractTitle?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();
const dialog = useDialog();

// 签署状态
const signing = ref(false);
const signature = ref('');

// 是否已签名
const hasSigned = computed(() => !!signature.value);

// 签署确认
async function handleSign() {
  if (!signature.value) {
    message.warning('请先上传签名');
    return;
  }

  dialog.warning({
    title: '确认签署',
    content: `确认签署 "${props.contractTitle}" 合同？签署后将具有法律效力。`,
    positiveText: '确认签署',
    negativeText: '取消',
    onPositiveClick: async () => {
      await confirmSign();
    }
  });
}

// 确认签署
async function confirmSign() {
  signing.value = true;
  try {
    // 模拟API调用
    // await signContract(props.contractId, { signature: signature.value });
    message.success('签署成功');
    emit('success');
    handleClose();
  } catch (e) {
    message.error('签署失败');
  } finally {
    signing.value = false;
  }
}

// 签名变化
function handleSignatureChange(val: string) {
  signature.value = val;
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 取消签署
function handleCancel() {
  handleClose();
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="合同签署"
    style="width: 500px"
    :mask-closable="false"
    :bordered="false"
    @update:show="(val) => emit('update:visible', val)"
  >
    <NCard :bordered="false" class="sign-card">
      <!-- 合同信息 -->
      <div class="contract-info">
        <div class="info-item">
          <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
          <span class="label">合同名称：</span>
          <span class="value">{{ contractTitle || '-' }}</span>
        </div>
        <div class="info-item">
          <NIcon aria-hidden="true"><TimeOutline /></NIcon>
          <span class="label">签署时间：</span>
          <span class="value">{{ currentDateTime }}</span>
        </div>
      </div>

      <NAlert type="info" title="签署须知" class="sign-notice">
        <ul class="notice-list">
          <li>请确保您已阅读并理解合同全部内容</li>
          <li>电子签名具有与手写签名同等的法律效力</li>
          <li>签署后合同将自动生效</li>
          <li>如需查看合同内容，请先下载查看</li>
        </ul>
      </NAlert>

      <!-- 签名区域 -->
      <div class="signature-section">
        <div class="section-title">上传电子签名</div>
        <SignatureUpload
          :user-id="contractId || ''"
          :value="signature"
          :editable="true"
          @update:value="handleSignatureChange"
        />
      </div>
    </NCard>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton
          type="primary"
          :loading="signing"
          :disabled="!signature"
          @click="handleSign"
        >
          <template #icon>
            <NIcon aria-hidden="true"><CheckmarkOutline /></NIcon>
          </template>
          确认签署
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.sign-card {
  background: var(--hover-bg-color);
}

.contract-info {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 16px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
}

.info-item .label {
  color: #666;
}

.info-item .value {
  color: #333;
  font-weight: 500;
}

.sign-notice {
  margin-bottom: 16px;
}

.notice-list {
  margin: 8px 0 0 0;
  padding-left: 20px;
  color: #666;
}

.notice-list li {
  margin-bottom: 4px;
}

.signature-section {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 12px;
}
</style>

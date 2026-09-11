<script setup lang="ts">
/**
 * FlowEngine IM 用户二维码组件
 * 展示用户二维码（V2：/tool/qrcode/generate）
 */
import { ref, watch } from 'vue';
import { NImage, NModal, NSpin, useMessage } from 'naive-ui';
import { fetchUserQRCode } from '../../api';

interface Props {
  visible: boolean;
  userId: string;
  userName: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

const message = useMessage();
const qrCodeUrl = ref('');
const loading = ref(false);

async function loadQRCode() {
  if (!props.userId) return;
  loading.value = true;
  qrCodeUrl.value = '';
  try {
    const res: any = await fetchUserQRCode({ userId: props.userId });
    const data = res?.data ?? res;
    const url = data?.dataUrl || (data?.base64 ? `data:image/png;base64,${data.base64}` : '');
    if (!url) {
      message.error('获取二维码失败');
      return;
    }
    qrCodeUrl.value = url;
  } catch {
    message.error('获取二维码失败');
  } finally {
    loading.value = false;
  }
}

function handleClose() {
  emit('update:visible', false);
}

watch(
  () => props.visible,
  val => {
    if (val) void loadQRCode();
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="`${userName} 的二维码`"
    style="width: 320px"
    :mask-closable="true"
    @update:show="(val: boolean) => emit('update:visible', val)"
    @close="handleClose"
  >
    <div class="qrcode-container">
      <NSpin :show="loading">
        <div class="qrcode-wrapper">
          <NImage v-if="qrCodeUrl" :src="qrCodeUrl" width="200" height="200" object-fit="contain" />
          <div v-else class="qrcode-placeholder">
            <i class="i-carbon-qr-code text-4xl text-gray-300" />
          </div>
        </div>
      </NSpin>
      <p class="qrcode-tip">扫描二维码，添加 {{ userName }} 为好友</p>
    </div>
  </NModal>
</template>

<style scoped>
.qrcode-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 0;
}

.qrcode-wrapper {
  width: 200px;
  height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 8px;
  margin-bottom: 16px;
}

.qrcode-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.qrcode-tip {
  font-size: 13px;
  color: var(--text-3);
  text-align: center;
}
</style>

<script setup lang="ts">
/**
 * 用户二维码组件
 * FlowEngine - 个人档案模块
 * 功能：生成并预览用户二维码
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NSpace, NSpin, useMessage } from 'naive-ui';
import { DownloadOutline } from '@vicons/ionicons5';
import { fetchUserQrCode } from '@/service/api/modules/personal-files';
import { escapeHtml } from '@/utils/sanitizeHtml';

const props = defineProps<{
  visible: boolean;
  userId: string;
  userName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

defineOptions({ name: 'UserQRCode' });

const message = useMessage();
const loading = ref(false);
const qrCodeUrl = ref('');

// 加载二维码
async function loadQrCode() {
  if (!props.userId) return;

  loading.value = true;
  try {
    const { data: blob, error } = await fetchUserQrCode(props.userId);
    if (!error && blob) {
      qrCodeUrl.value = URL.createObjectURL(blob);
    }
  } catch (e) {
    console.error('加载二维码失败', e);
    message.error('加载二维码失败');
    qrCodeUrl.value = '';
  } finally {
    loading.value = false;
  }
}

// 监听visible变化
watch(
  () => props.visible,
  val => {
    if (val) {
      loadQrCode();
    }
  }
);

// 监听userId变化
watch(
  () => props.userId,
  () => {
    if (props.visible) {
      loadQrCode();
    }
  }
);

// 下载二维码
function handleDownload() {
  if (!qrCodeUrl.value) return;

  const link = document.createElement('a');
  link.href = qrCodeUrl.value;
  link.download = `用户二维码_${props.userName || props.userId}_${Date.now()}.png`;
  link.click();
  message.success('下载成功');
}

// 打印二维码
function handlePrint() {
  if (!qrCodeUrl.value) return;

  const printWindow = window.open('', '_blank');
  if (printWindow) {
    // 20261112-chenweihua：userName 可由用户自行修改，裸拼进打印页可用 </title><img onerror> 逃逸执行，统一转义后再拼接
    const displayName = escapeHtml(props.userName || props.userId);
    printWindow.document.write(`
      <html>
        <head>
          <title>用户二维码 - ${displayName}</title>
          <style>
            body {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              height: 100vh;
              margin: 0;
            }
            .qrcode {
              width: 300px;
              height: 300px;
            }
            .username {
              margin-top: 20px;
              font-size: 18px;
              font-weight: bold;
            }
          </style>
        </head>
        <body>
          <img class="qrcode" src="${qrCodeUrl.value}" alt="二维码" />
          <div class="username">${displayName}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }
}

// 关闭弹窗
function handleClose() {
  // 清理URL对象
  if (qrCodeUrl.value) {
    URL.revokeObjectURL(qrCodeUrl.value);
    qrCodeUrl.value = '';
  }
  emit('update:visible', false);
}

onMounted(() => {
  if (props.visible) {
    loadQrCode();
  }
});
</script>

<template>
  <NCard :bordered="false" style="width: 320px" :segmented="{ content: true, footer: true }" @close="handleClose">
    <template #header>
      <div class="header">
        <Icon icon="ion:-qr-code-outline" aria-hidden="true" />
        <span>个人二维码</span>
      </div>
    </template>

    <div class="content">
      <NSpin :show="loading">
        <div v-if="qrCodeUrl" class="qrcode-wrapper">
          <img :src="qrCodeUrl" alt="二维码" class="qrcode-img" />
        </div>
        <NEmpty v-else-if="!loading" description="暂无二维码" />
      </NSpin>

      <div v-if="userName" class="user-name">{{ userName }}</div>
    </div>

    <template #footer>
      <NSpace justify="center">
        <NButton size="small" :disabled="!qrCodeUrl" @click="handleDownload">
          <template #icon>
            <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
          </template>
          下载
        </NButton>
        <NButton size="small" :disabled="!qrCodeUrl" @click="handlePrint">
          <template #icon>
            <Icon icon="ion:-print-outline" aria-hidden="true" />
          </template>
          打印
        </NButton>
      </NSpace>
    </template>
  </NCard>
</template>

<style scoped>
.header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 500;
}

.content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 0;
}

.qrcode-wrapper {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.qrcode-img {
  width: 200px;
  height: 200px;
  display: block;
}

.user-name {
  margin-top: 16px;
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
}
</style>

<script setup lang="ts">
/**
 * FlowEngine IM 用户二维码组件
 * 20261227-chenweihua：二维码内容是不含敏感数据的深链，后端无 /tool/qrcode/generate，
 * 直接用项目已有 beautify-qrcode 本地渲染，不产生网络请求。
 */
import { computed, ref, watch } from 'vue';
import { encodeData, rendererRect } from 'beautify-qrcode';
import { NImage, NModal, useMessage } from 'naive-ui';
import { buildImUserQrContent } from '../../utils/im-deeplink';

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

const qrContent = computed(() => buildImUserQrContent(props.userId));

function renderQrCode() {
  const content = qrContent.value;
  if (!content) {
    message.error('用户 ID 缺失，无法生成二维码');
    return;
  }
  const svg = rendererRect(encodeData({ text: content, width: 200, height: 200, correctLevel: 0, isSpace: false }));
  qrCodeUrl.value = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}

watch(
  () => [props.visible, props.userId] as const,
  ([visible]) => {
    if (visible) renderQrCode();
  },
  { immediate: true }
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
  >
    <div class="qrcode-container">
      <div class="qrcode-wrapper">
        <NImage v-if="qrCodeUrl" :src="qrCodeUrl" width="200" height="200" object-fit="contain" />
      </div>
      <p class="qrcode-tip">扫一扫打开与 {{ userName }} 的会话</p>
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

.qrcode-tip {
  font-size: 13px;
  color: var(--text-3);
  text-align: center;
}
</style>

<script setup lang="ts">
/**
 * 分享弹窗主组件
 * 支持多种分享方式：微信、工作圈、QQ、空间、短信、生成分享图、分享链接
 */
import { defineOptions } from 'vue';
import { ref, computed } from 'vue';
import { NModal, NIcon, NButton, useMessage, useDialog, useNotification } from 'naive-ui';

import ShareChannel from './ShareChannel.vue';
import ShareLink from './ShareLink.vue';

defineOptions({ name: 'ShareModal' });

interface Props {
  show: boolean;
  link: string;
  title?: string;
}

const props = withDefaults(defineProps<Props>(), {
  title: ''
});

const emit = defineEmits<{
  'update:show': [value: boolean];
  share: [type: string];
}>();

const message = useMessage();
const notification = useNotification();

/** 分享渠道配置 */
const shareOptions = [
  { id: 'wechat', name: '分享到聊天', icon: '/images/specialSystem/wechat.svg', color: '#2FCE39' },
  { id: 'work', name: '工作圈', icon: '/images/specialSystem/work.svg', color: '#2FCE39' },
  { id: 'qq', name: '分享给同事', icon: '/images/specialSystem/qq.svg', color: '#29B6FA' },
  { id: 'kongjian', name: '分享到空间', icon: '/images/specialSystem/kongjian.svg', color: '#F5C33F' },
  { id: 'sms', name: '短信分享', icon: '/images/specialSystem/duanxin.svg', color: '#92DA2B' },
  { id: 'image', name: '生成分享图', icon: '/images/specialSystem/img.svg', color: '#FF6C3B' },
  { id: 'link', name: '分享链接', icon: '/images/specialSystem/link.svg', color: '#44CCD1' },
  { id: 'more', name: '更多', icon: '/images/specialSystem/more.svg', color: '#F3F3F2' }
];

/** 关闭弹窗 */
function closeModal() {
  emit('update:show', false);
}

/** 处理分享操作 */
async function handleShare(type: string) {
  emit('share', type);

  switch (type) {
    case 'wechat':
      notification.success({
        content: '正在唤起微信分享...',
        duration: 2000
      });
      break;
    case 'work':
      notification.success({
        content: '正在分享到工作圈...',
        duration: 2000
      });
      break;
    case 'qq':
      notification.success({
        content: '正在唤起QQ分享...',
        duration: 2000
      });
      break;
    case 'kongjian':
      notification.success({
        content: '正在分享到QQ空间...',
        duration: 2000
      });
      break;
    case 'sms':
      const smsContent = `${props.title} ${props.link}`;
      window.open(`sms:?body=${encodeURIComponent(smsContent)}`);
      break;
    case 'image':
      notification.info({
        content: '正在生成分享图...',
        duration: 2000
      });
      break;
    case 'link':
      try {
        await navigator.clipboard.writeText(props.link);
        message.success('链接已复制到剪贴板');
      } catch {
        message.warning('请手动复制链接');
      }
      break;
    case 'more':
      message.info('可复制链接发送给好友，或保存分享图到本地分享');
      break;
    default:
      break;
  }
}

/** 分享渠道点击 */
function onChannelClick(id: string) {
  handleShare(id);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="分享到"
    :style="{ width: '380px' }"
    :bordered="false"
    class="share-modal"
    @update:show="(val) => emit('update:show', val)"
  >
    <div class="share-box">
      <ShareChannel
        v-for="option in shareOptions"
        :key="option.id"
        :id="option.id"
        :name="option.name"
        :icon="option.icon"
        :color="option.color"
        @click="onChannelClick"
      />
    </div>

    <ShareLink :link="link" />

    <template #footer>
      <div class="modal-footer">
        <NButton size="small" @click="closeModal">关闭</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.share-modal :deep(.n-card-header) {
  padding-bottom: 12px;
}

.share-box {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  padding: 12px 6px;
  margin: 0 -6px;
}

.modal-footer {
  display: flex;
  justify-content: center;
}
</style>

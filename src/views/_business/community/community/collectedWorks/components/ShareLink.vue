<script setup lang="ts">
/**
 * 分享链接组件
 * 支持复制链接到剪贴板，分享到社交平台
 * @author chenweihua
 */
import { ref, computed, h } from 'vue';
import { NIcon, NDropdown } from 'naive-ui';


defineOptions({ name: 'ShareLink' });

interface Props {
  /** 作品ID */
  workId: string | number;
  /** 作品标题 */
  title?: string;
  /** 分享链接URL */
  url?: string;
  /** 按钮样式：button-按钮，icon-图标 */
  displayType?: 'button' | 'icon';
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  displayType: 'button'
});

const emit = defineEmits<{
  (e: 'copy-success'): void;
  (e: 'share', platform: string): void;
}>();

const copied = ref(false);

const shareUrl = computed(() => {
  if (props.url) return props.url;
  return `${window.location.origin}/community/collectedWorks/detail/${props.workId}`;
});

const shareTitle = computed(() => {
  return props.title || '分享作品';
});

async function copyLink() {
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    copied.value = true;
    emit('copy-success');
    window.$message.success('链接已复制到剪贴板');
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch {
    window.$message.error('复制失败，请手动复制');
  }
}

function shareToWechat() {
  emit('share', 'wechat');
  window.$message.info('请截图分享到微信');
}

function shareToWeibo() {
  const weiboUrl = encodeURIComponent(shareUrl.value);
  const weiboTitle = encodeURIComponent(shareTitle.value);
  window.open(
    `https://service.weibo.com/share/share.php?url=${weiboUrl}&title=${weiboTitle}`,
    '_blank'
  );
  emit('share', 'weibo');
}

function shareToQQ() {
  const qqUrl = encodeURIComponent(shareUrl.value);
  const qqTitle = encodeURIComponent(shareTitle.value);
  window.open(
    `https://connect.qq.com/widget/shareqq/iframe_index.html?url=${qqUrl}&title=${qqTitle}`,
    '_blank'
  );
  emit('share', 'qq');
}

function shareToQzone() {
  const qzoneUrl = encodeURIComponent(shareUrl.value);
  const qzoneTitle = encodeURIComponent(shareTitle.value);
  window.open(
    `https://sns.qzone.qq.com/cgi-bin/qzshare/cgi_qzshare_onekey?url=${qzoneUrl}&title=${qzoneTitle}`,
    '_blank'
  );
  emit('share', 'qzone');
}

function handleSelect(key: string) {
  switch (key) {
    case 'copy':
      copyLink();
      break;
    case 'wechat':
      shareToWechat();
      break;
    case 'weibo':
      shareToWeibo();
      break;
    case 'qq':
      shareToQQ();
      break;
    case 'qzone':
      shareToQzone();
      break;
  }
}

const dropdownOptions = computed(() => [
  { label: '复制链接', key: 'copy' },
  { type: 'divider', key: 'd1' as const },
  { label: '分享到微信', key: 'wechat' },
  { label: '分享到微博', key: 'weibo' },
  { label: '分享到QQ', key: 'qq' },
  { label: '分享到QQ空间', key: 'qzone' }
]);
</script>

<template>
  <div class="share-link">
    <!-- 按钮样式 -->
    <n-dropdown
      v-if="displayType === 'button'"
      trigger="click"
      placement="bottom-end"
      :options="dropdownOptions"
      @select="handleSelect"
    >
      <n-button>
        <template #icon>
          <icon-park-outline-share-one />
        </template>
        分享
      </n-button>
    </n-dropdown>

    <!-- 图标样式 -->
    <n-tooltip v-else trigger="hover">
      <template #trigger>
        <n-button text @click="copyLink">
          <template #icon>
            <icon-park-outline-share-one />
          </template>
        </n-button>
      </template>
      分享作品
    </n-tooltip>

    <!-- 复制成功提示（图标模式下） -->
    <n-tooltip v-if="displayType === 'icon' && copied" trigger="hover">
      <template #trigger>
        <span class="copied-indicator">
          <icon-park-outline-check-one />
        </span>
      </template>
      已复制
    </n-tooltip>
  </div>
</template>

<style scoped>
.share-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.copied-indicator {
  display: flex;
  align-items: center;
  color: var(--n-success-color);
  font-size: 16px;
}
</style>

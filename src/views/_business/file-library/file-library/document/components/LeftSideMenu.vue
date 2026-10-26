<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { NBadge, NDivider, NIcon, NMenu } from 'naive-ui';
import { fetchGetToMeShare } from '@/service/api/file';
import { useFileStore } from '@/store/modules/file';
import type { FileItem, LeftMenuKey } from '@/types/api/file';
import { $t } from '@/locales';

const props = defineProps<{
  commonUseList: FileItem[];
}>();

const emit = defineEmits<{
  (e: 'getIntoFolder', id: string | number): void;
  (e: 'viewFileClick'): void;
}>();

const fileStore = useFileStore();

// 状态
const activeKey = ref<string>('0');
const commonUseKey = ref<string | null>(null);
const barStatus = ref<'hidden' | 'overlay'>('hidden');
const hasUnRead = computed(() => fileStore.hasUnRead);

// 主菜单选项
const mainMenuOptions = computed(() => [
  {
    label: $t('fileLibrary.nav.allFiles'),
    key: '0',
    icon: () =>
      h(NIcon, null, {
        default: () =>
          h('img', {
            src: '/png/filesystem/fileicon_all_new.svg',
            alt: $t('fileLibrary.nav.allFiles'),
            class: 'menu-icon'
          })
      })
  },
  {
    label: $t('fileLibrary.nav.recent'),
    key: '5',
    icon: () =>
      h(NIcon, null, {
        default: () =>
          h('img', {
            src: '/png/filesystem/fileicon_time_new.svg',
            alt: $t('fileLibrary.nav.recent'),
            class: 'menu-icon'
          })
      })
  },
  {
    label: $t('fileLibrary.nav.myShares'),
    key: '2',
    icon: () =>
      h(NIcon, null, {
        default: () =>
          h('img', {
            src: '/png/filesystem/fileicon_share_new.svg',
            alt: $t('fileLibrary.nav.myShares'),
            class: 'menu-icon'
          })
      })
  },
  {
    label: $t('fileLibrary.nav.myFavorites'),
    key: '6',
    icon: () =>
      h(NIcon, null, {
        default: () =>
          h('img', {
            src: '/png/filesystem/fileicon_collect.svg',
            alt: $t('fileLibrary.nav.myFavorites'),
            class: 'menu-icon'
          })
      })
  },
  {
    label: () => {
      const children: ReturnType<typeof h>[] = [$t('fileLibrary.nav.sharedWithMe')];
      if (hasUnRead.value === '1') {
        children.push(h('span', { class: 'red-dot' }));
      }
      return h('div', { class: 'menu-item-with-dot' }, children);
    },
    key: '3',
    icon: () =>
      h(NIcon, null, {
        default: () =>
          h('img', {
            src: '/png/filesystem/fileicon_sm_new.svg',
            alt: $t('fileLibrary.nav.sharedWithMe'),
            class: 'menu-icon'
          })
      })
  },
  {
    label: $t('fileLibrary.nav.recycleBin'),
    key: '4',
    icon: () =>
      h(NIcon, null, {
        default: () =>
          h('img', {
            src: '/png/filesystem/fileicon_recycle_new.svg',
            alt: $t('fileLibrary.nav.recycleBin'),
            class: 'menu-icon'
          })
      })
  }
]);

// 常用文件选项
const commonUseOptions = computed(() => {
  return props.commonUseList.map(item => ({
    label: item.fileShowName,
    key: String(item.id),
    icon: () =>
      h(NIcon, null, {
        default: () =>
          h('img', {
            src: '/png/filesystem/wenjianjia.svg',
            alt: item.fileShowName,
            class: 'menu-icon'
          })
      })
  }));
});

// 菜单点击
function handleMenuClick(key: string) {
  const menuKey = Number.parseInt(key) as LeftMenuKey;

  // 检查是否是当前选中项
  if (menuKey === fileStore.leftMenuKey) {
    fileStore.setLeftReloadFlag(true);
  } else {
    fileStore.setLeftMenuKey(menuKey);
  }

  fileStore.setCurrentShowPath([]);
  emit('viewFileClick');
}

// 常用文件点击
function handleCommonUseClick(key: string) {
  // 按"全部文件"处理
  fileStore.setLeftMenuKey(0);
  commonUseKey.value = key;
  emit('getIntoFolder', key);
}

// 滚动条处理
function handleScrollShow() {
  barStatus.value = 'overlay';
}

function handleScrollHide() {
  barStatus.value = 'hidden';
}

// 获取分享给我的未读状态
async function checkUnreadStatus() {
  try {
    const res = await fetchGetToMeShare();
    if (res.code === 0 || res.code === '0') {
      fileStore.setHasUnRead(res.data?.hasUnRead || '');
    }
  } catch (error) {
    console.error('获取未读状态失败:', error);
  }
}

// 初始化
checkUnreadStatus();
</script>

<template>
  <div class="menu-wrapper" :style="{ overflow: barStatus }">
    <!-- 主导航菜单 -->
    <NMenu v-model:value="activeKey" :options="mainMenuOptions" :indent="18" @update:value="handleMenuClick" />

    <NDivider />

    <!-- 常用文件标题 -->
    <div class="common-use-title">{{ $t('fileLibrary.nav.common') }}</div>

    <!-- 常用文件列表 -->
    <NMenu v-model:value="commonUseKey" :options="commonUseOptions" :indent="18" @update:value="handleCommonUseClick" />

    <!-- 红点提示 -->
    <NBadge v-if="hasUnRead === '1'" value="" :max="99" class="unread-badge" />
  </div>
</template>

<style scoped>
.menu-wrapper {
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
}

.menu-wrapper::-webkit-scrollbar {
  width: 4px;
}

.menu-wrapper::-webkit-scrollbar-thumb {
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.2);
}

.menu-icon {
  height: 16px;
  width: 16px;
  margin-right: 8px;
  flex-shrink: 0;
  object-fit: contain;
}

.menu-item-with-dot {
  display: flex;
  align-items: center;
  gap: 6px;
}

.red-dot {
  width: 8px;
  height: 8px;
  background-color: #ff4d4f;
  border-radius: 50%;
  flex-shrink: 0;
}

.common-use-title {
  font-size: 12px;
  color: #999;
  padding-left: 24px;
  margin-bottom: 4px;
  margin-top: 8px;
}

.unread-badge {
  position: absolute;
  top: 8px;
  right: 8px;
}
</style>

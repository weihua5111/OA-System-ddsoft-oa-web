<script setup lang="tsx">
/**
 * 左侧菜单导航组件
 * 提供文件管理的快速导航功能
 */
import { computed, ref } from 'vue';
import { NBadge, NButton, NIcon, NLayoutSider, NMenu, NTooltip } from 'naive-ui';
import type { MenuOption } from 'naive-ui';
import { StarOutline } from '@vicons/ionicons5';

const props = withDefaults(defineProps<Props>(), {
  commonUseList: () => []
});

const emit = defineEmits<{
  (e: 'click'): void;
  (e: 'getIntoFolder', id: string | number): void;
  (e: 'menuChange', key: string): void;
}>();

defineOptions({
  name: 'LeftSideMenu'
});

interface Props {
  /** 常用文件列表 */
  commonUseList?: Array<{
    id: string | number;
    fileShowName: string;
    fileType: string;
  }>;
}

// 当前选中的菜单
const currentKey = ref('all-files');

// 是否有未读分享
const hasUnreadShare = ref(false);

// 菜单选项
const menuOptions = computed<MenuOption[]>(() => [
  {
    label: '全部文件',
    key: 'all-files',
    icon: () => (
      <NIcon size={18} aria-hidden="true">
        {currentKey.value === 'all-files' ? (
          <Icon icon="ion:-folder-open" aria-hidden="true" />
        ) : (
          <Icon icon="ion:-folder" aria-hidden="true" />
        )}
      </NIcon>
    )
  },
  {
    label: '我分享的',
    key: 'shared-by-me',
    icon: () => <Icon icon="ion:-share" aria-hidden="true" />
  },
  {
    label: () => (
      <div class="menu-label-with-badge">
        <span>分享给我</span>
        {hasUnreadShare.value && <NBadge dot processing />}
      </div>
    ),
    key: 'shared-to-me',
    icon: () => <Icon icon="ion:-share-outline" aria-hidden="true" />
  },
  {
    label: '回收站',
    key: 'recycle-bin',
    icon: () => <Icon icon="ion:-trash" aria-hidden="true" />
  },
  {
    type: 'divider',
    key: 'd1'
  },
  {
    label: '最近使用',
    key: 'recent-files',
    icon: () => <Icon icon="ion:-time" aria-hidden="true" />
  },
  {
    label: '我的收藏',
    key: 'favorite-files',
    icon: () => (
      <NIcon size={18} aria-hidden="true">
        {currentKey.value === 'favorite-files' ? (
          <Icon icon="ion:-star" aria-hidden="true" />
        ) : (
          <NIcon aria-hidden="true">
            <StarOutline />
          </NIcon>
        )}
      </NIcon>
    )
  },
  {
    type: 'divider',
    key: 'd2'
  },
  {
    label: '常用文件夹',
    key: 'common-use',
    icon: () => <Icon icon="ion:-documents" aria-hidden="true" />,
    children: props.commonUseList.slice(0, 5).map(file => ({
      label: file.fileShowName,
      key: `common-${file.id}`,
      icon: () => (
        <NIcon size={16} aria-hidden="true">
          {file.fileType === 'dir' ? (
            <Icon icon="ion:-folder" aria-hidden="true" />
          ) : (
            <Icon icon="ion:-document-lock-outline" aria-hidden="true" />
          )}
        </NIcon>
      )
    }))
  }
]);

// 处理菜单点击
function handleMenuUpdate(key: string) {
  currentKey.value = key;

  // 常用文件夹项
  if (key.startsWith('common-')) {
    const fileId = key.replace('common-', '');
    emit('getIntoFolder', fileId);
    return;
  }

  emit('menuChange', key);
}

// 处理点击事件
function handleClick() {
  emit('click');
}

// 获取菜单图标
function getMenuIcon(iconName: string) {
  switch (iconName) {
    case 'folder':
      return Folder;
    case 'folder-open':
      return FolderOpen;
    case 'share':
      return Share;
    case 'share-outline':
      return ShareOutline;
    case 'trash':
      return Trash;
    case 'time':
      return Time;
    case 'star':
      return Star;
    default:
      return Folder;
  }
}

// 暴露方法给父组件
defineExpose({
  setUnreadShare: (value: boolean) => {
    hasUnreadShare.value = value;
  }
});
</script>

<template>
  <div class="left-side-menu">
    <div class="menu-header">
      <span class="header-title">文件管理</span>
    </div>

    <NMenu
      v-model:value="currentKey"
      :options="menuOptions"
      :indent="20"
      :collapsed-icon-size="20"
      :collapsed-width="60"
      :collapsed="false"
      @update:value="handleMenuUpdate"
    />

    <div class="menu-footer">
      <NTooltip trigger="hover">
        <template #trigger>
          <NButton quaternary size="small" @click="handleClick">
            <template #icon>
              <Icon icon="ion:-documents" aria-hidden="true" />
            </template>
          </NButton>
        </template>
        刷新
      </NTooltip>
    </div>
  </div>
</template>

<style scoped lang="scss">
.left-side-menu {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;

  .menu-header {
    padding: 16px;
    border-bottom: 1px solid #f0f0f0;

    .header-title {
      font-size: 16px;
      font-weight: 600;
      color: #333;
    }
  }

  .menu-footer {
    margin-top: auto;
    padding: 12px;
    border-top: 1px solid #f0f0f0;
    display: flex;
    justify-content: center;
  }
}

.menu-label-with-badge {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>

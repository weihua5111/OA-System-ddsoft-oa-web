<script setup lang="tsx">
/**
 * 右键菜单组件
 * 提供文件的右键操作菜单
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDivider, NDropdown, NIcon, NPopover, NText } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import {
  CreateOutline,
  DocumentTextOutline,
  HeartOutline,
  LockClosedOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import type { FileItem } from '@/types/api/file';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  target: () => ({}) as FileItem,
  showLog: true,
  showAuthority: true,
  showRename: true,
  showDelete: true,
  showShare: true,
  showFavorite: true,
  showCommonUse: true,
  showEditAttribute: true
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'rename'): void;
  (e: 'delete'): void;
  (e: 'restore'): void;
  (e: 'clear'): void;
  (e: 'reupload'): void;
  (e: 'log'): void;
  (e: 'authority'): void;
  (e: 'share'): void;
  (e: 'favorite'): void;
  (e: 'commonUse'): void;
  (e: 'editAttribute'): void;
  (e: 'view'): void;
}>();

defineOptions({
  name: 'ContextMenu'
});

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 目标文件 */
  target: FileItem;
  /** 是否显示日志 */
  showLog?: boolean;
  /** 是否显示权限 */
  showAuthority?: boolean;
  /** 是否显示重命名 */
  showRename?: boolean;
  /** 是否显示删除 */
  showDelete?: boolean;
  /** 是否显示分享 */
  showShare?: boolean;
  /** 是否显示收藏 */
  showFavorite?: boolean;
  /** 是否显示常用 */
  showCommonUse?: boolean;
  /** 是否显示编辑属性 */
  showEditAttribute?: boolean;
}

const message = useMessage();

// 下拉菜单选项
const dropdownOptions = computed<DropdownOption[]>(() => {
  const options: DropdownOption[] = [];

  // 文件夹编辑属性
  if (props.showEditAttribute && props.target?.fileType === 'dir') {
    options.push({
      label: '编辑属性',
      key: 'edit-attribute',
      icon: () => (
        <NIcon aria-hidden="true">
          <DocumentTextOutline />
        </NIcon>
      )
    });
    options.push({ type: 'divider', key: 'd1' });
  }

  // 分享
  if (props.showShare) {
    options.push({
      label: '分享',
      key: 'share',
      icon: () => <Icon icon="ion:-share-outline" aria-hidden="true" />
    });
  }

  // 收藏
  if (props.showFavorite) {
    const isCollected = props.target?.collectType === 1;
    options.push({
      label: isCollected ? '取消收藏' : '收藏',
      key: 'favorite',
      icon: () => (
        <NIcon size={16} aria-hidden="true">
          {isCollected ? (
            <Icon icon="ion:-heart" aria-hidden="true" />
          ) : (
            <NIcon aria-hidden="true">
              <HeartOutline />
            </NIcon>
          )}
        </NIcon>
      )
    });
  }

  // 常用
  if (props.showCommonUse) {
    options.push({
      label: props.target?.commonUseType === 1 ? '取消常用' : '添加到常用',
      key: 'common-use',
      icon: () => (
        <NIcon aria-hidden="true">
          <TimeOutline />
        </NIcon>
      )
    });
  }

  options.push({ type: 'divider', key: 'd2' });

  // 权限管理
  if (props.showAuthority) {
    options.push({
      label: '权限管理',
      key: 'authority',
      icon: () => (
        <NIcon aria-hidden="true">
          <LockClosedOutline />
        </NIcon>
      )
    });
  }

  // 操作日志
  if (props.showLog) {
    options.push({
      label: '操作日志',
      key: 'log',
      icon: () => (
        <NIcon aria-hidden="true">
          <DocumentTextOutline />
        </NIcon>
      )
    });
  }

  options.push({ type: 'divider', key: 'd3' });

  // 重命名
  if (props.showRename) {
    options.push({
      label: '重命名',
      key: 'rename',
      icon: () => (
        <NIcon aria-hidden="true">
          <CreateOutline />
        </NIcon>
      )
    });
  }

  // 删除
  if (props.showDelete) {
    options.push({
      label: '删除',
      key: 'delete',
      icon: () => (
        <NIcon aria-hidden="true">
          <TrashOutline />
        </NIcon>
      )
    });
  }

  return options;
});

// 处理菜单选择
function handleSelect(key: string) {
  switch (key) {
    case 'rename':
      emit('rename');
      break;
    case 'delete':
      emit('delete');
      break;
    case 'restore':
      emit('restore');
      break;
    case 'clear':
      emit('clear');
      break;
    case 'reupload':
      emit('reupload');
      break;
    case 'log':
      emit('log');
      break;
    case 'authority':
      emit('authority');
      break;
    case 'share':
      emit('share');
      break;
    case 'favorite':
      emit('favorite');
      break;
    case 'common-use':
      emit('commonUse');
      break;
    case 'edit-attribute':
      emit('editAttribute');
      break;
    case 'view':
      emit('view');
      break;
  }

  emit('update:visible', false);
}

// 关闭菜单
function handleClickOutside() {
  emit('update:visible', false);
}

// 监听显示状态
watch(
  () => props.visible,
  val => {
    if (!val) {
      // 菜单关闭时的处理
    }
  }
);
</script>

<template>
  <NDropdown
    trigger="manual"
    :show="props.visible"
    :options="dropdownOptions"
    :x="0"
    :y="0"
    placement="bottom-start"
    @select="handleSelect"
    @clickoutside="handleClickOutside"
  />
</template>

<style scoped lang="scss">
.context-menu {
  min-width: 160px;
}
</style>

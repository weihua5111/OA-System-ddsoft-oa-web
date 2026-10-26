<script setup lang="ts">
/**
 * 右键菜单组件
 * 文件/文件夹的右键操作菜单
 */
import { computed, h, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDivider, NDropdown, NIcon, NSpace, useDialog, useMessage } from 'naive-ui';
import type { DropdownDividerOption, DropdownGroupOption, DropdownOption } from 'naive-ui';
import { openFilePreview } from '@/components/file-viewer';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  showDelete: true,
  showShare: true,
  showFavorite: true,
  showDownload: true
});

const emit = defineEmits<{
  (e: 'open', file: Record<string, any>): void;
  (e: 'rename', file: Record<string, any>): void;
  (e: 'delete', file: Record<string, any>): void;
  (e: 'share', file: Record<string, any>): void;
  (e: 'favorite', file: Record<string, any>): void;
  (e: 'download', file: Record<string, any>): void;
  (e: 'copy', file: Record<string, any>): void;
  (e: 'cut', file: Record<string, any>): void;
  (e: 'info', file: Record<string, any>): void;
  (e: 'copyFolderUrl', file: Record<string, any>): void;
  (e: 'trueView', file: Record<string, any>): void;
  (e: 'reupload'): void;
}>();

defineOptions({
  name: 'ContextMenu'
});

interface Props {
  /** 文件数据 */
  file: Record<string, any> | null;
  /** 是否显示删除选项 */
  showDelete?: boolean;
  /** 是否显示分享选项 */
  showShare?: boolean;
  /** 是否显示收藏选项 */
  showFavorite?: boolean;
  /** 是否显示下载选项 */
  showDownload?: boolean;
}

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 渲染图标
function renderIcon(iconComponent: any) {
  return h(NIcon, {}, () => h(iconComponent));
}

// 右键菜单选项
const menuOptions = computed<Array<DropdownOption | DropdownGroupOption | DropdownDividerOption>>(() => {
  if (!props.file) return [];

  const isFolder = props.file.fileType === 'dir';
  const isFavorite = props.file.inCollect === 1 || props.file.isCollected;

  const options: Array<DropdownOption | DropdownGroupOption | DropdownDividerOption> = [
    // 打开/进入
    {
      label: isFolder ? $t('fileLibrary.contextMenu.enterFolder') : $t('fileLibrary.contextMenu.openFile'),
      key: 'open',
      icon: () => renderIcon(Eye)
    }
  ];

  // 下载
  if (props.showDownload && !isFolder) {
    options.push({
      label: $t('common.download'),
      key: 'download',
      icon: () => renderIcon(Download)
    });
  }

  // 重命名
  options.push({
    label: $t('fileLibrary.contextMenu.rename'),
    key: 'rename',
    icon: () => renderIcon(Create)
  });

  // 收藏
  if (props.showFavorite) {
    options.push({
      label: isFavorite ? $t('fileLibrary.contextMenu.unfavorite') : $t('fileLibrary.contextMenu.favorite'),
      key: 'favorite',
      icon: () => renderIcon(isFavorite ? Star : StarOutline)
    });
  }

  // 分隔线
  options.push({ type: 'divider', key: 'd1' });

  // 【对齐旧tr 旧tr/src/components/File/DocumentPage/ContextMenu.vue:复制文件夹Url和trueView】
  // 复制文件夹Url - 仅文件夹显示
  if (isFolder) {
    options.push({
      label: $t('fileLibrary.contextMenu.copyFolderUrl'),
      key: 'copyFolderUrl',
      icon: () => renderIcon(Link)
    });
  }

  // 查看真实路径 - 仅文件夹显示
  if (isFolder) {
    options.push({
      label: $t('fileLibrary.contextMenu.viewRealPath'),
      key: 'trueView',
      icon: () => renderIcon(InfoCircle)
    });
  }

  // 复制/剪切
  options.push({
    label: $t('fileLibrary.contextMenu.copy'),
    key: 'copy',
    icon: () => renderIcon(Copy)
  });

  options.push({
    label: $t('fileLibrary.contextMenu.cut'),
    key: 'cut',
    icon: () => renderIcon(Scissors)
  });

  // 分享
  if (props.showShare) {
    options.push({ type: 'divider', key: 'd2' });
    options.push({
      label: $t('fileLibrary.contextMenu.shareToOthers'),
      key: 'share',
      icon: () => renderIcon(ShareAlt)
    });
  }

  // 【对齐旧tr 旧tr/src/components/File/DocumentPage/ContextMenu.vue:重新上传功能】
  // 重新上传 - 仅文件显示，不显示在文件夹上
  if (!isFolder) {
    options.push({
      label: $t('fileLibrary.contextMenu.reupload'),
      key: 'reupload',
      icon: () => renderIcon(CloudUpload)
    });
  }

  // 删除
  if (props.showDelete) {
    options.push({ type: 'divider', key: 'd3' });
    options.push({
      label: $t('common.delete'),
      key: 'delete',
      icon: () => renderIcon(Trash),
      props: { style: { color: '#d03050' } }
    });
  }

  // 文件信息
  options.push({ type: 'divider', key: 'd4' });
  options.push({
    label: $t('fileLibrary.contextMenu.property'),
    key: 'info',
    icon: () => renderIcon(InfoCircle)
  });

  return options;
});

// 处理菜单点击
function handleMenuSelect(key: string) {
  if (!props.file) return;

  switch (key) {
    case 'open':
      handleOpen();
      break;
    case 'download':
      emit('download', props.file);
      break;
    case 'rename':
      emit('rename', props.file);
      break;
    case 'favorite':
      emit('favorite', props.file);
      break;
    case 'copy':
      emit('copy', props.file);
      break;
    case 'cut':
      emit('cut', props.file);
      break;
    case 'share':
      emit('share', props.file);
      break;
    case 'delete':
      emit('delete', props.file);
      break;
    case 'info':
      emit('info', props.file);
      break;
    // 【对齐旧tr 旧tr/src/components/File/DocumentPage/ContextMenu.vue:复制文件夹Url和trueView】
    case 'copyFolderUrl':
      emit('copyFolderUrl', props.file);
      break;
    case 'trueView':
      emit('trueView', props.file);
      break;
    // 【对齐旧tr 旧tr/src/components/File/DocumentPage/ContextMenu.vue:重新上传功能】
    case 'reupload':
      emit('reupload');
      break;
  }
}

// 打开文件/进入文件夹
function handleOpen() {
  if (!props.file) return;

  if (props.file.fileType === 'dir') {
    // 进入文件夹
    router.push(`/file-library?fileId=${props.file.id}`);
  } else {
    // 打开预览
    openFilePreview({
      fileId: props.file.id,
      fileName: props.file.fileShowName || props.file.fileName || $t('fileLibrary.fileType.file'),
      fileHref: props.file.fileHref || props.file.fileUrl || '',
      fileSize: (props.file as any).fileSize ?? (props.file as any).size ?? null
    });
  }
}

// 显示右键菜单
function showContextMenu(e: MouseEvent) {
  e.preventDefault();
  e.stopPropagation();
  // TODO: 显示右键菜单
}

// 组件挂载
onMounted(() => {
  document.addEventListener('click', hideContextMenu);
});

// 组件卸载
onUnmounted(() => {
  document.removeEventListener('click', hideContextMenu);
});

// 隐藏右键菜单
function hideContextMenu() {
  // TODO: 隐藏右键菜单
}
</script>

<template>
  <div class="context-menu-wrapper" @contextmenu="showContextMenu">
    <slot />
  </div>
</template>

<style scoped lang="scss">
.context-menu-wrapper {
  width: 100%;
  height: 100%;
}
</style>

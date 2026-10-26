<script setup lang="ts">
/**
 * 文件管理侧栏导航。
 *
 * 按「入口 → 共享 → 快速访问 → 工具」分组，替代原先扁平的 7 项菜单：
 * 旧侧栏把空间入口（全部文件）与视图入口（最近/收藏/常用）平级罗列，
 * 用户无法区分「去哪里」和「按什么方式看」。
 *
 * 注意：空间维度（团队空间 / 部门空间 / 项目空间）需要后端提供空间列表接口，
 * 当前后端只暴露了个人文件树，因此这里不虚构空间入口，待接口就绪后接入。
 */
import { computed } from 'vue';
import { NBadge, NIcon } from 'naive-ui';
import {
  BookmarkOutline,
  FolderOpenOutline,
  SendOutline,
  ShareSocialOutline,
  ShieldCheckmarkOutline,
  StarOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { formatSize as formatBytes } from '@/utils/format-size';
import { $t } from '@/locales';

interface NavItem {
  key: string;
  label: string;
  icon: unknown;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

interface Props {
  activeKey: string;
  unreadCount?: number;
  itemCount?: number;
  totalSize?: number;
}

const props = withDefaults(defineProps<Props>(), {
  unreadCount: 0,
  itemCount: 0,
  totalSize: 0
});

const emit = defineEmits<{
  (e: 'select', key: string): void;
}>();

defineOptions({
  name: 'FileSideNav'
});

const groups = computed<NavGroup[]>(() => [
  // 20261026-陈伟华：快速访问（最近/收藏/常用）提到最前 —— 它是日常最高频入口，
  // 且左侧栏已去掉「文件管理」标题，首屏第一眼就该落在可用操作上
  {
    title: $t('filemanager.sideNav.group.quickAccess'),
    items: [
      { key: 'recent', label: $t('filemanager.sideNav.recent'), icon: TimeOutline },
      { key: 'favorite', label: $t('filemanager.sideNav.myFavorites'), icon: StarOutline },
      { key: 'common', label: $t('filemanager.sideNav.commonFiles'), icon: BookmarkOutline }
    ]
  },
  {
    title: $t('filemanager.sideNav.group.files'),
    items: [{ key: 'all', label: $t('filemanager.sideNav.allFiles'), icon: FolderOpenOutline }]
  },
  {
    title: $t('filemanager.sideNav.group.share'),
    items: [
      { key: 'share-my', label: $t('filemanager.sideNav.myShares'), icon: ShareSocialOutline },
      { key: 'share-to-me', label: $t('filemanager.sideNav.sharedWithMe'), icon: SendOutline }
    ]
  },
  {
    title: $t('filemanager.sideNav.group.tools'),
    items: [
      { key: 'recycle', label: $t('filemanager.sideNav.recycleBin'), icon: TrashOutline },
      { key: 'integrity', label: $t('filemanager.sideNav.integrityCheck'), icon: ShieldCheckmarkOutline }
    ]
  }
]);

function formatSize(bytes: number) {
  // 侧边栏汇总行沿用 1 位小数：空间有限，'1.5 GB' 比 '1.50 GB' 更紧凑
  return formatBytes(bytes, { decimals: 1 });
}

// 后端暂无容量接口，底部先展示当前视图的统计，避免给出无法核实的配额数字
const summary = computed(() =>
  $t('filemanager.sideNav.summary', { n: props.itemCount, size: formatSize(props.totalSize) })
);
</script>

<template>
  <nav class="file-sidenav">
    <div class="sidenav-body">
      <section v-for="group in groups" :key="group.title" class="sidenav-group">
        <h3 class="sidenav-group-title">{{ group.title }}</h3>
        <button
          v-for="item in group.items"
          :key="item.key"
          type="button"
          class="sidenav-item"
          :class="{ active: item.key === activeKey }"
          @click="emit('select', item.key)"
        >
          <NIcon class="sidenav-icon" :size="16">
            <component :is="item.icon" />
          </NIcon>
          <span class="sidenav-label">{{ item.label }}</span>
          <NBadge
            v-if="item.key === 'share-to-me' && unreadCount > 0"
            :value="unreadCount"
            :max="99"
            class="sidenav-badge"
          />
        </button>
      </section>
    </div>

    <footer class="sidenav-summary">
      <span>{{ summary }}</span>
    </footer>
  </nav>
</template>

<style scoped lang="scss">
.file-sidenav {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.sidenav-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-bottom: 8px;
}

.sidenav-group {
  & + & {
    margin-top: 12px;
  }
}

.sidenav-group-title {
  margin: 0 0 4px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 400;
  color: var(--fm-text-inherit-muted);
}

.sidenav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 12px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--fm-text-inherit-regular);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--fm-hover-bg);
  }

  &.active {
    background: var(--fm-active-bg);
    color: var(--fm-primary-inherit);
    font-weight: 500;
  }
}

.sidenav-icon {
  flex-shrink: 0;
}

.sidenav-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidenav-badge {
  flex-shrink: 0;
}

.sidenav-summary {
  flex-shrink: 0;
  padding: 8px 12px;
  font-size: 12px;
  color: var(--fm-text-inherit-muted);
  border-top: 1px solid var(--fm-line-1);
}
</style>

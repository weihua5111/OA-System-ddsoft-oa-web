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

const groups: NavGroup[] = [
  {
    title: '文件',
    items: [{ key: 'all', label: '全部文件', icon: FolderOpenOutline }]
  },
  {
    title: '共享',
    items: [
      { key: 'share-my', label: '我分享的', icon: ShareSocialOutline },
      { key: 'share-to-me', label: '分享给我', icon: SendOutline }
    ]
  },
  {
    title: '快速访问',
    items: [
      { key: 'recent', label: '最近使用', icon: TimeOutline },
      { key: 'favorite', label: '我的收藏', icon: StarOutline },
      { key: 'common', label: '常用文件', icon: BookmarkOutline }
    ]
  },
  {
    title: '工具',
    items: [
      { key: 'recycle', label: '回收站', icon: TrashOutline },
      { key: 'integrity', label: '完整性检查', icon: ShieldCheckmarkOutline }
    ]
  }
];

function formatSize(bytes: number) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

// 后端暂无容量接口，底部先展示当前视图的统计，避免给出无法核实的配额数字
const summary = computed(() => `${props.itemCount} 项 · ${formatSize(props.totalSize)}`);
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
  color: var(--n-text-color-3);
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
  color: var(--n-text-color-2);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--n-color-hover, rgb(243 243 245));
  }

  &.active {
    background: var(--n-color-active, rgb(237 242 252));
    color: var(--n-primary-color);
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
  color: var(--n-text-color-3);
  border-top: 1px solid var(--n-border-color, rgb(239 239 245));
}
</style>

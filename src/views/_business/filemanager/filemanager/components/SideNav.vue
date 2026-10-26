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
  PricetagOutline,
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
  /** 右侧计数（标签云条目用），空则回落到 counts 传参 */
  count?: number;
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
  /** 20261026：标签入口（对齐 mini-office 门户六入口）；key 前缀 tag: */
  tags?: { tag: string; cnt: number }[];
  /** 20261026-陈伟华：完整性检查会全库扫描/清理孤儿文件，属管理员工具，非 admin 不显示入口 */
  isAdmin?: boolean;
  /**
   * 20261026-陈伟华：各入口的数量（key 与 item.key 一致），渲染为「全部文件(43)」。
   * 由父级一次性从 /fe/file/query/sidebar-counts 拉取后透传，避免侧栏自己发请求。
   */
  counts?: Record<string, number>;
}

const props = withDefaults(defineProps<Props>(), {
  unreadCount: 0,
  itemCount: 0,
  totalSize: 0,
  tags: () => [],
  isAdmin: false,
  counts: () => ({})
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
  // 20261026：标签分组（参考 mini-office 门户的标签入口）。
  // 数据来自后端 /fe/file/office/mini/tags 聚合；无标签时整组不显示，不给空壳入口
  ...(props.tags.length > 0
    ? [
        {
          title: $t('filemanager.sideNav.group.tags'),
          items: props.tags.slice(0, 12).map(item => ({
            key: `tag:${item.tag}`,
            label: item.tag,
            icon: PricetagOutline,
            count: item.cnt
          }))
        }
      ]
    : []),
  {
    title: $t('filemanager.sideNav.group.tools'),
    items: [
      { key: 'recycle', label: $t('filemanager.sideNav.recycleBin'), icon: TrashOutline },
      // 20261026-陈伟华：完整性检查只对 admin 开放 —— 它会全库扫描并清理孤儿文件，
      // 普通用户误触的代价不可逆，入口直接不渲染比进去再拦更清晰
      ...(props.isAdmin
        ? [{ key: 'integrity', label: $t('filemanager.sideNav.integrityCheck'), icon: ShieldCheckmarkOutline }]
        : [])
    ] as NavItem[]
  }
]);

function formatSize(bytes: number) {
  // 侧边栏汇总行沿用 1 位小数：空间有限，'1.5 GB' 比 '1.50 GB' 更紧凑
  return formatBytes(bytes, { decimals: 1 });
}

/**
 * 20261026-陈伟华：把数量内联进名称（「全部文件(43)」）。
 * 数量为 0 时不显示括号 —— 「(0)」既占位又没有信息量；
 * 标签组的数量来自 tags 聚合（item.count），其余入口来自 counts 传参。
 */
function displayLabel(item: NavItem): string {
  const count = item.count ?? props.counts[item.key] ?? 0;
  return count > 0 ? `${item.label}(${count})` : item.label;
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
          <span class="sidenav-label">{{ displayLabel(item) }}</span>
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

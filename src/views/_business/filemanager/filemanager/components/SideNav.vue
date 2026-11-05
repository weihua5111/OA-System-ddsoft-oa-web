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
import { NBadge } from 'naive-ui';
import { formatSize as formatBytes } from '@/utils/format-size';
import { $t } from '@/locales';

interface NavItem {
  key: string;
  label: string;
  /** Fluent 24 网格的 path d 数据 */
  icon: string;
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

/**
 * 侧栏图标：Windows 11 Fluent System Icons（24-regular 线性族）。
 *
 * 原先混用 @vicons/ionicons5（Ionicons 线性族），与主区域的文件图标（Fluent 实心）
 * 不是同一套设计语言，粗细/圆角/朝向都对不齐。这里直接内联 Fluent 的 path 数据，
 * 好处是零额外依赖、离线可用，且 9 个入口同族同粗细，与 FileIcons 视觉统一。
 *
 * 全部按 24×24 网格绘制，fill=currentColor 继承列表项文字色（含选中态高亮）。
 */
const NAV_ICONS = {
  /** 最近文件 —— 时钟 */
  clock:
    'M3.5 12a8.5 8.5 0 1 1 17 0a8.5 8.5 0 0 1-17 0M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10s10-4.477 10-10S17.523 2 12 2m-.007 4.648a.75.75 0 0 0-1.493.102v6l.007.102a.75.75 0 0 0 .743.648h4l.102-.007A.75.75 0 0 0 15.25 12H12V6.75z',
  /** 收藏 —— 星标 */
  star: 'M10.788 3.102c.495-1.003 1.926-1.003 2.421 0l2.358 4.778l5.273.766c1.107.16 1.549 1.522.748 2.303l-3.816 3.719l.901 5.25c.19 1.104-.968 1.945-1.959 1.424l-4.716-2.48l-4.715 2.48c-.99.52-2.148-.32-1.96-1.423l.901-5.251l-3.815-3.72c-.801-.78-.359-2.141.748-2.302L8.43 7.88zm1.21.937L9.74 8.614a1.35 1.35 0 0 1-1.016.739l-5.05.734l3.654 3.562c.318.31.463.757.388 1.195l-.862 5.029l4.516-2.375a1.35 1.35 0 0 1 1.257 0l4.516 2.375l-.862-5.03a1.35 1.35 0 0 1 .388-1.194l3.654-3.562l-5.05-.734a1.35 1.35 0 0 1-1.016-.739z',
  /** 常用文件 —— 书签 */
  bookmark:
    'M6.19 21.855a.75.75 0 0 1-1.187-.61V6.25A3.25 3.25 0 0 1 8.253 3h7.498a3.25 3.25 0 0 1 3.25 3.25v14.996a.75.75 0 0 1-1.188.609l-5.81-4.181zM17.502 6.25a1.75 1.75 0 0 0-1.75-1.75H8.253a1.75 1.75 0 0 0-1.75 1.75v13.532l5.061-3.641a.75.75 0 0 1 .876 0l5.061 3.641z',
  /** 全部文件 —— 文件夹（与 FileIcons 的琥珀文件夹同轮廓） */
  folder:
    'M3.5 6.25V8h4.629a.75.75 0 0 0 .53-.22l1.53-1.53l-1.53-1.53a.75.75 0 0 0-.53-.22H5.25A1.75 1.75 0 0 0 3.5 6.25m-1.5 0A3.25 3.25 0 0 1 5.25 3h2.879a2.25 2.25 0 0 1 1.59.659L11.562 5.5h7.189A3.25 3.25 0 0 1 22 8.75v9A3.25 3.25 0 0 1 18.75 21H5.25A3.25 3.25 0 0 1 2 17.75zM3.5 9.5v8.25c0 .966.784 1.75 1.75 1.75h13.5a1.75 1.75 0 0 0 1.75-1.75v-9A1.75 1.75 0 0 0 18.75 7h-7.19L9.72 8.841a2.25 2.25 0 0 1-1.591.659z',
  /** 我的共享 —— 从框中向外分享 */
  share:
    'M10.25 3a.75.75 0 0 1 0 1.5h-3.5A2.25 2.25 0 0 0 4.5 6.75v10.5l.012.23A2.25 2.25 0 0 0 6.75 19.5h10.5a2.25 2.25 0 0 0 2.25-2.25v-2a.75.75 0 0 1 1.5 0v2A3.75 3.75 0 0 1 17.25 21H6.75a3.75 3.75 0 0 1-3.745-3.557L3 17.25V6.75A3.75 3.75 0 0 1 6.75 3zm4.687-.932a.75.75 0 0 1 .801.113l7 6a.75.75 0 0 1 .032 1.109l-7 6.75a.75.75 0 0 1-1.27-.54v-2.976c-1.014.064-1.97.273-2.94.769c-1.136.581-2.344 1.581-3.689 3.303l-.271.354a.75.75 0 0 1-1.35-.45c0-2.857.687-5.59 2.168-7.628c1.376-1.893 3.41-3.147 6.082-3.344V2.75l.008-.109a.75.75 0 0 1 .429-.573M16 6.25a.75.75 0 0 1-.75.75c-2.557 0-4.395 1.07-5.618 2.753c-.878 1.208-1.454 2.757-1.717 4.493c1-1.048 1.977-1.785 2.962-2.29C12.36 11.199 13.8 11 15.25 11a.75.75 0 0 1 .75.75v1.984l5.135-4.952L16 4.38z',
  /** 分享给我 —— 落入托盘（收件） */
  inbox:
    'M2 17.75A2.25 2.25 0 0 0 4.25 20h15.5A2.25 2.25 0 0 0 22 17.75V6.25A2.25 2.25 0 0 0 19.75 4H4.25A2.25 2.25 0 0 0 2 6.25zm2.25.75a.75.75 0 0 1-.75-.75V6.25a.75.75 0 0 1 .75-.75h15.5a.75.75 0 0 1 .75.75v11.5a.75.75 0 0 1-.75.75zM12 16.755a.75.75 0 0 0 .53-.22l3.255-3.255a.75.75 0 1 0-1.06-1.06l-1.975 1.974V7.747a.75.75 0 0 0-1.5 0v6.445L9.28 12.22a.75.75 0 1 0-1.06 1.06l3.25 3.255c.14.14.33.22.53.22',
  /** 标签 —— 吊牌 */
  tag: 'M19.75 2A2.25 2.25 0 0 1 22 4.25v5.462a3.25 3.25 0 0 1-.952 2.298l-8.5 8.503a3.255 3.255 0 0 1-4.597.001L3.489 16.06a3.25 3.25 0 0 1-.004-4.596l8.5-8.51a3.25 3.25 0 0 1 2.3-.953zm0 1.5h-5.466c-.464 0-.91.185-1.238.513l-8.512 8.523a1.75 1.75 0 0 0 .015 2.462l4.461 4.454a1.755 1.755 0 0 0 2.477 0l8.5-8.503a1.75 1.75 0 0 0 .513-1.237V4.25a.75.75 0 0 0-.75-.75M17 5.502a1.5 1.5 0 1 1 0 3a1.5 1.5 0 0 1 0-3',
  /** 回收站 —— 垃圾桶 */
  trash:
    'M10 5h4a2 2 0 1 0-4 0M8.5 5a3.5 3.5 0 1 1 7 0h5.75a.75.75 0 0 1 0 1.5h-1.32l-1.17 12.111A3.75 3.75 0 0 1 15.026 22H8.974a3.75 3.75 0 0 1-3.733-3.389L4.07 6.5H2.75a.75.75 0 0 1 0-1.5zm2 4.75a.75.75 0 0 0-1.5 0v7.5a.75.75 0 0 0 1.5 0zM14.25 9a.75.75 0 0 1 .75.75v7.5a.75.75 0 0 1-1.5 0v-7.5a.75.75 0 0 1 .75-.75m-7.516 9.467a2.25 2.25 0 0 0 2.24 2.033h6.052a2.25 2.25 0 0 0 2.24-2.033L18.424 6.5H5.576z',
  /** 完整性检查 —— 带勾的盾牌 */
  shield:
    'M16.757 9.303a.75.75 0 0 0-1.014-1.106l-5.47 5.015L8.28 11.22a.75.75 0 0 0-1.06 1.06l2.5 2.5a.75.75 0 0 0 1.037.023zM20.25 5c-2.663 0-5.258-.943-7.8-2.85a.75.75 0 0 0-.9 0C9.008 4.057 6.413 5 3.75 5a.75.75 0 0 0-.75.75V11c0 5.001 2.958 8.676 8.725 10.948a.75.75 0 0 0 .55 0C18.042 19.676 21 16 21 11V5.75a.75.75 0 0 0-.75-.75M4.5 6.478c2.577-.152 5.08-1.09 7.5-2.8c2.42 1.71 4.923 2.648 7.5 2.8V11c0 4.256-2.453 7.379-7.5 9.442C6.953 18.379 4.5 15.256 4.5 11z'
} as const;

const groups = computed<NavGroup[]>(() => [
  // 20261026-陈伟华：快速访问（最近/收藏/常用）提到最前 —— 它是日常最高频入口，
  // 且左侧栏已去掉「文件管理」标题，首屏第一眼就该落在可用操作上
  {
    title: $t('filemanager.sideNav.group.quickAccess'),
    items: [
      { key: 'recent', label: $t('filemanager.sideNav.recent'), icon: NAV_ICONS.clock },
      { key: 'favorite', label: $t('filemanager.sideNav.myFavorites'), icon: NAV_ICONS.star },
      { key: 'common', label: $t('filemanager.sideNav.commonFiles'), icon: NAV_ICONS.bookmark }
    ]
  },
  {
    title: $t('filemanager.sideNav.group.files'),
    items: [{ key: 'all', label: $t('filemanager.sideNav.allFiles'), icon: NAV_ICONS.folder }]
  },
  {
    title: $t('filemanager.sideNav.group.share'),
    items: [
      { key: 'share-my', label: $t('filemanager.sideNav.myShares'), icon: NAV_ICONS.share },
      { key: 'share-to-me', label: $t('filemanager.sideNav.sharedWithMe'), icon: NAV_ICONS.inbox }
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
            icon: NAV_ICONS.tag,
            count: item.cnt
          }))
        }
      ]
    : []),
  {
    title: $t('filemanager.sideNav.group.tools'),
    items: [
      { key: 'recycle', label: $t('filemanager.sideNav.recycleBin'), icon: NAV_ICONS.trash },
      // 20261026-陈伟华：完整性检查只对 admin 开放 —— 它会全库扫描并清理孤儿文件，
      // 普通用户误触的代价不可逆，入口直接不渲染比进去再拦更清晰
      ...(props.isAdmin
        ? [{ key: 'integrity', label: $t('filemanager.sideNav.integrityCheck'), icon: NAV_ICONS.shield }]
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
          <svg class="sidenav-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
            <path :d="item.icon" />
          </svg>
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
  display: block; // svg 默认 baseline 对齐会多出几像素，块级化后与文字垂直居中由父级 flex 决定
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

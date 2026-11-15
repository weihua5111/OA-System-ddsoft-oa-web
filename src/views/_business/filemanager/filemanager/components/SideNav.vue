<script setup lang="ts">
/**
 * 文件管理侧栏导航。
 *
 * 按「入口 → 共享 → 快速访问 → 工具」分组，替代原先扁平的 7 项菜单：
 * 旧侧栏把空间入口（全部文件）与视图入口（最近/收藏/常用）平级罗列，
 * 用户无法区分「去哪里」和「按什么方式看」。
 *
 * 共享 / 快速访问两组是并排 chip 入口条，单独渲染在底部统计行上方（见 entryGroups），
 * 不随「全部文件」目录树滚动。
 *
 * 注意：空间维度（团队空间 / 部门空间 / 项目空间）需要后端提供空间列表接口，
 * 当前后端只暴露了个人文件树，因此这里不虚构空间入口，待接口就绪后接入。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { type DropdownOption, NBadge, NButton, NDropdown, NIcon, NProgress } from 'naive-ui';
import { AddOutline, CloudUploadOutline } from '@vicons/ionicons5';
// 20261115-chenweihua：P1-03 存储配额容量条
import { fileMyQuota } from '@/service/api/filemanager';
import { formatSize as formatBytes } from '@/utils/format-size';
import type { FolderItem, FolderTreeFile } from '@/types/api/filemanager';
import { $t } from '@/locales';
import FileIcons from './FileIcons.vue';
import { normalizeFileIcon } from './fileIconType';

interface NavItem {
  key: string;
  label: string;
  /** Fluent 24 网格的 path d 数据 */
  icon: string;
  /** 右侧计数（标签云条目用），空则回落到 counts 传参 */
  count?: number;
  /** 20261111-chenweihua：即使 counts 里有数也不显示「(N)」，用于数量没有参考价值的小入口 */
  hideCount?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
  /** 20261111-chenweihua：入口少且名字短（快速访问 / 共享），并排一行展示，不占多行 */
  inline?: boolean;
  /**
   * 20261111-chenweihua：小标题与组内条目重复时不渲染。
   * 并排入口本身自解释（最近/收藏/常用）；「文件」压在「全部文件」行上面、
   * 「工具」压在「回收站 / 完整性检查」上面，都只是把同一件事再说一遍。
   * 标签组仍保留标题 —— 一串标签名不带标题会被误读成子目录。
   */
  hideTitle?: boolean;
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
  /**
   * 20261111-chenweihua：「全部文件」文件夹树的数据源。
   * 与 counts 同一口径 —— 由父级一次性从 /fe/file-manager/folders 拉取后透传，
   * 侧栏不自己发请求，避免切入口/翻页时重复打接口。
   */
  folders?: FolderItem[];
  /**
   * 20261114-chenweihua：目录树里的文件节点（扁平列表）。
   * 与 folders 同一权限口径、同一刷新周期，由父级一起透传；
   * 侧栏按 fileParentId 归组后把文件挂在对应目录下，展开即见，不再逐层请求。
   */
  files?: FolderTreeFile[];
  /**
   * 20261111-chenweihua：主区域当前所在目录 ID（只在「全部文件」视图下有值，null=根目录）。
   * 用于高亮树上当前项，并在主区域换目录时反向展开对应祖先。
   */
  activeFolderId?: number | null;
}

const props = withDefaults(defineProps<Props>(), {
  unreadCount: 0,
  itemCount: 0,
  totalSize: 0,
  tags: () => [],
  isAdmin: false,
  counts: () => ({}),
  folders: () => [],
  files: () => [],
  activeFolderId: null
});

const emit = defineEmits<{
  (e: 'select', key: string): void;
  /** 20261111-chenweihua：新建项（folder/docx/xlsx/pptx），按 key 交由父级分发 */
  (e: 'create', key: string): void;
  /** 20261111-chenweihua：上传项（file/folder） */
  (e: 'upload', key: string): void;
  /** 20261111-chenweihua：管理员的「扫描物理文件」语义不是上传，单独上报 */
  (e: 'scan-files'): void;
  /**
   * 20261111-chenweihua：点进树中某个目录。
   * 上抛的是「根 → 目标目录」完整链路，父级据此整条重建面包屑，
   * 不会出现「从三级目录跳到别的入口再回来、面包屑还留着旧路径」。
   */
  (e: 'open-folder', path: Array<{ id: number; name: string }>): void;
  /**
   * 20261114-chenweihua：点树上的文件节点。
   * 文件不参与展开折叠，点击直接交给父级走统一预览（与主列表单击同一入口）。
   */
  (e: 'open-file', file: FolderTreeFile): void;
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
  // 20261026-陈伟华：快速访问（最近/收藏/常用）是日常最高频入口。
  // 20261111-chenweihua：顺序仍排首位，但渲染位置改到底部入口条（见 entryGroups），
  // 因为它和「共享」都是并排 chip，放在滚动区顶部会把文件树整体下推。
  {
    title: $t('filemanager.sideNav.group.quickAccess'),
    // 20261111-chenweihua：三个高频入口压成一行 chip，标题与逐行堆叠一起去掉。
    // 「最近 / 常用」不显示计数（看数字没有决策价值），收藏保留 —— 它是唯一按「条数」感知的入口
    inline: true,
    hideTitle: true,
    items: [
      { key: 'recent', label: $t('filemanager.sideNav.shortRecent'), icon: NAV_ICONS.clock, hideCount: true },
      { key: 'favorite', label: $t('filemanager.sideNav.shortFavorite'), icon: NAV_ICONS.star },
      { key: 'common', label: $t('filemanager.sideNav.shortCommon'), icon: NAV_ICONS.bookmark, hideCount: true }
    ]
  },
  {
    title: $t('filemanager.sideNav.group.share'),
    // 20261111-chenweihua：两个共享入口同样并排一行；顺序按「别人给我的 → 我给出的」，
    // 与用户处理共享请求的先后习惯一致。
    // 与快速访问同理压成一行 chip，并紧跟其后 —— 两个入口条在底部统计行上方叠放
    inline: true,
    hideTitle: true,
    items: [
      { key: 'share-to-me', label: $t('filemanager.sideNav.shortSharedToMe'), icon: NAV_ICONS.inbox },
      { key: 'share-my', label: $t('filemanager.sideNav.shortMyShares'), icon: NAV_ICONS.share }
    ]
  },
  {
    title: $t('filemanager.sideNav.group.files'),
    // 20261111-chenweihua：组内第一行就是「全部文件」，上面再挂一个「文件」标题是重复
    hideTitle: true,
    items: [{ key: 'all', label: $t('filemanager.sideNav.allFiles'), icon: NAV_ICONS.folder }]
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
    // 20261111-chenweihua：组内只有「回收站 / 完整性检查」两个自解释入口，标题去掉
    hideTitle: true,
    items: [
      { key: 'recycle', label: $t('filemanager.sideNav.recycleBin'), icon: NAV_ICONS.trash },
      // 20261026-陈伟华：完整性检查只对 admin 开放 —— 它会全库扫描并清理孤儿文件，
      // 普通用户误触的代价不可逆，入口直接不渲染比进去再拦更清晰
      ...(props.isAdmin
        ? [
            { key: 'integrity', label: $t('filemanager.sideNav.integrityCheck'), icon: NAV_ICONS.shield },
            // 20261115-chenweihua：P2-12 管理控制台（存储总览/容量/异常告警），仅 admin
            { key: 'adminConsole', label: $t('filemanager.sideNav.adminConsole'), icon: NAV_ICONS.shield }
          ]
        : [])
    ] as NavItem[]
  }
]);

/**
 * 20261111-chenweihua：并排入口（快速访问 / 共享）不再挤在滚动区顶部，
 * 而是单独成条、固定渲染在底部统计行（.sidenav-summary）上方。
 *
 * 【为什么拆两份】文件树展开后 .sidenav-body 是唯一的滚动区，入口条留在里面
 * 就会被树推走、滚出视野；拆出来放在滚动区之外，无论树多长都始终可见。
 * 分组数据仍由同一个 groups 计算，只按 inline 标记过滤，不维护第二份配置。
 */
/** 滚动区里的分组：空间入口 + 标签 + 工具 */
const mainGroups = computed(() => groups.value.filter(group => !group.inline));
/** 底部入口条里的分组：快速访问 + 共享 */
const entryGroups = computed(() => groups.value.filter(group => group.inline));

/**
 * 20261111-chenweihua：「全部文件」= 文件系统根目录，下面按 Windows 资源管理器导航窗格
 * 的方式层层展开子目录。
 *
 * <p><b>为什么一次取全再本地构树，而不是「展开一层拉一层」</b>：
 * 子目录接口 /fe/file-manager/children 是分页的，一个目录下文件一多就会把子目录挤出首页，
 * 树会出现「明明有下一级却不显示」的缺枝；逐层请求还让每次展开都变成一次网络往返。
 * /fe/file-manager/folders 只返回当前用户可见的目录（本人创建 / 公开 / 显式授权，
 * 兼容旧数据的 dir 类型），是扁平列表且量级可控，一次拉完就能本地秒开所有层级。</p>
 *
 * <p><b>20261114-chenweihua：目录下也列文件</b>：
 * 文件节点来自 /fe/file-manager/tree-files（与 folders 同一权限口径的最小字段投影），
 * 与目录一起并行取回后按 fileParentId 本地归组。这样父目录展开即见子文件，
 * 目录标签上的「(N)」也能和实际渲染出的文件行严格一致；文件数统计因此不再依赖后端附带。</p>
 *
 * <p><b>能不能展开怎么判定</b>：不看 fileNum（后端统计口径不可靠），
 * 直接看本地索引里有没有以该目录为 fileParentId 的子目录或文件 —— 有下级才有箭头，零误判。</p>
 *
 * <p><b>性能</b>：构树只做一次 O(n) 归组（folderIndex / fileIndex 都带缓存），
 * 渲染时按展开状态深度优先拍平成可见行，DOM 行数只跟「展开出来的那些」有关，
 * 不随全库目录与文件总数线性增长。</p>
 */

/** 「全部文件」在父子索引里的虚拟键，不会与任何真实目录 ID 相撞 */
const ROOT_KEY = '__fm_root__';
/** 脏数据可能让父子关系成环，限制最大层数，避免递归把整页卡死 */
const MAX_DEPTH = 32;

interface FolderNavRow {
  /** 目录用 String(id)、文件用 file:String(id)，两者不会相撞，同时用作 v-for key */
  key: string;
  label: string;
  /**
   * 层级（根目录下的第一层为 1），决定缩进。
   * 渲染按 `12 + depth * 14` 取 padding-left：.sidenav-item 基础 padding-left 已是 12px，
   * 若写成 (depth - 1)，第一层子目录会和「全部文件」完全对齐，看不出层级。
   */
  depth: number;
  hasChildren: boolean;
  /**
   * 目录：该目录连同其所有子孙目录的文件总数（0 表示整棵子树没有任何文件）。
   * 文件行固定为 0（不展示计数）。
   */
  fileCount: number;
  /** 根 → 当前目录的链路；文件行没有链路（不可进入） */
  path: Array<{ id: number; name: string }>;
  /** 20261114-chenweihua：有值即为文件行，渲染文件图标并直接预览 */
  file?: FolderTreeFile;
}

/** 展开的目录键；默认展开根，首屏就能看到顶层目录，更深层按需展开 */
const expandedKeys = ref<string[]>([ROOT_KEY]);
const expandedSet = computed(() => new Set(expandedKeys.value));

/** 一次遍历建两张索引：children（父→子，按名排序）与 parents（子→父，用于反向展开祖先） */
const folderIndex = computed(() => {
  const children = new Map<string, FolderItem[]>();
  const parents = new Map<string, string>();
  (props.folders ?? []).forEach(folder => {
    if (folder.id === null || folder.id === undefined) return;
    // 运行态 ID 是字符串（后端全局把数字序列化成字符串），判根一律走字符串口径，
    // 兼容 null（新建在根下）与 0 / '0'（移动到根目录时前端传的 targetParentId 就是 0）
    const rawParent = folder.fileParentId;
    const isRoot = rawParent === null || rawParent === undefined || String(rawParent) === '0';
    const parentKey = isRoot ? ROOT_KEY : String(rawParent);
    const bucket = children.get(parentKey);
    if (bucket) bucket.push(folder);
    else children.set(parentKey, [folder]);
    parents.set(String(folder.id), parentKey);
  });
  // 与 Windows 导航窗格一致：同级按名称排序（后端按 file_floor + 时间排，不适合直接展示）
  children.forEach(list =>
    list.sort((a, b) => String(a.fileName ?? '').localeCompare(String(b.fileName ?? ''), 'zh-CN'))
  );
  return { children, parents };
});

/**
 * 20261114-chenweihua：文件节点按父目录归组，得到「目录键 → 文件列表」。
 *
 * <p>与 folderIndex 同口径把 fileParentId 归一成「根键 / 目录键」，
 * 因此根目录下的文件与目录下的文件都能落到正确层级；
 * 同级文件按名称排序，与目录的排序方式一致（资源管理器观感）。</p>
 *
 * <p>为什么由后端一次性下发全量文件、前端本地归组：展开任意目录都不再发请求，
 * 文件数变化时随 folders 同一次刷新整体替换，不会出现目录与文件两套时序。</p>
 */
const fileIndex = computed(() => {
  const map = new Map<string, FolderTreeFile[]>();
  (props.files ?? []).forEach(file => {
    if (file.id === null || file.id === undefined) return;
    const rawParent = file.fileParentId;
    const isRoot = rawParent === null || rawParent === undefined || String(rawParent) === '0';
    const parentKey = isRoot ? ROOT_KEY : String(rawParent);
    const bucket = map.get(parentKey);
    if (bucket) bucket.push(file);
    else map.set(parentKey, [file]);
  });
  map.forEach(list => list.sort((a, b) => String(a.fileName ?? '').localeCompare(String(b.fileName ?? ''), 'zh-CN')));
  return map;
});

/** 根下有任何可展开节点（子目录或文件）才给箭头，避免「全部文件」挂一个点了没反应的折叠符 */
const hasRootChildren = computed(() => folderIndex.value.children.has(ROOT_KEY) || fileIndex.value.has(ROOT_KEY));

/**
 * 每个目录的「递归文件数」：自身直属文件数 + 所有子孙目录的文件数。
 *
 * <p>20261114-chenweihua：直属文件数直接由 fileIndex 得出（同一份全量文件列表），
 * 不再依赖后端在目录接口里附带计数 —— 目录与文件本来就是一次并行拉取的两份扁平列表，
 * 本地统计与树上实际渲染出的文件行永远一致，不会出现「标着(3)却只展开出 2 个」。</p>
 *
 * <p>递归累加顺着 folderIndex 后序求和即可，每个目录只进入一次（结果缓存在 totals 里），
 * 整体 O(目录数)，不随层数变慢。环状脏数据由 guard 兜底，与 folderRows 的 MAX_DEPTH 同口径。</p>
 */
const subtreeFileCounts = computed(() => {
  const totals = new Map<string, number>();
  /** 直属文件数：只存 >0 的，省掉大量空目录的 Map 项 */
  const directCounts = new Map<string, number>();
  fileIndex.value.forEach((list, parentKey) => {
    if (list.length > 0) directCounts.set(parentKey, list.length);
  });
  const { children } = folderIndex.value;
  const sumOf = (key: string, guard: number): number => {
    const cached = totals.get(key);
    if (cached !== undefined) return cached;
    if (guard > MAX_DEPTH) return 0;
    let total = directCounts.get(key) ?? 0;
    (children.get(key) ?? []).forEach(child => {
      total += sumOf(String(child.id), guard + 1);
    });
    totals.set(key, total);
    return total;
  };
  // folderRows 只渲染「根可达」的目录，但这里对全量目录求一遍：
  // 父目录不可见时子目录挂在孤立父键下，仍能自成一棵子树，不依赖渲染路径
  (props.folders ?? []).forEach(folder => {
    if (folder.id === null || folder.id === undefined) return;
    sumOf(String(folder.id), 1);
  });
  return totals;
});

/** 深度优先拍平，只产出展开链上的可见行 */
const folderRows = computed<FolderNavRow[]>(() => {
  const rows: FolderNavRow[] = [];
  const walk = (parentKey: string, depth: number, path: Array<{ id: number; name: string }>) => {
    if (depth > MAX_DEPTH || !expandedSet.value.has(parentKey)) return;
    (folderIndex.value.children.get(parentKey) ?? []).forEach(folder => {
      const name = String(folder.fileName ?? '');
      const key = String(folder.id);
      const subList = folderIndex.value.children.get(key);
      const row: FolderNavRow = {
        key,
        label: name,
        depth,
        // 20261114-chenweihua：能展开 = 有子目录「或有文件」。
        // 只有文件没有子目录的目录同样要能折叠自己那一组文件，否则文件行会永远摊开。
        // 用可选链取长度：既不需要类型收窄，也不会被 pre-commit 的 eslint(no-implicit-coercion)
        // 把 !!subList 自动改写成 Boolean(subList) —— 后者不触发收窄，subList.length 会报 TS18048
        hasChildren: (subList?.length ?? 0) > 0 || (fileIndex.value.get(key)?.length ?? 0) > 0,
        fileCount: subtreeFileCounts.value.get(key) ?? 0,
        path: [...path, { id: folder.id, name }]
      };
      rows.push(row);
      // 展开时才继续往下拍平：子目录与直属文件都挂在当前目录下
      if (row.hasChildren) walk(key, depth + 1, row.path);
    });
    // 20261114-chenweihua：子目录全部展开完再列本级文件 ——
    // 与资源管理器「目录在前、文件在后」的排序一致，文件永远挂在所属目录的正下方。
    (fileIndex.value.get(parentKey) ?? []).forEach(file => {
      rows.push({
        key: `file:${file.id}`,
        label: String(file.fileName ?? ''),
        depth,
        hasChildren: false,
        fileCount: 0,
        path: [],
        file
      });
    });
  };
  walk(ROOT_KEY, 1, []);
  return rows;
});

const isExpanded = (key: string) => expandedSet.value.has(key);

function toggleExpand(key: string) {
  const idx = expandedKeys.value.indexOf(key);
  if (idx >= 0) expandedKeys.value.splice(idx, 1);
  else expandedKeys.value.push(key);
}

/** 箭头只管折叠/展开；叶子目录没有下一级，点它不该往展开集合里塞垃圾键 */
function toggleRowExpand(row: FolderNavRow) {
  if (row.hasChildren) toggleExpand(row.key);
}

/** 单击目录行 = 选中进入 + 展开下一级（Windows 导航窗格的单击语义） */
function openFolder(row: FolderNavRow) {
  emit('open-folder', row.path);
  if (row.hasChildren && !isExpanded(row.key)) toggleExpand(row.key);
}

/** 单击「全部文件」= 回到根目录，并把顶层目录展开 */
function selectRoot() {
  emit('select', 'all');
  if (hasRootChildren.value && !isExpanded(ROOT_KEY)) toggleExpand(ROOT_KEY);
}

/**
 * 把某个目录的所有祖先并入展开集合，让主区域当前所在目录在树上始终可见。
 * <p>只补祖先，不动同级，所以不会把用户手动折叠的其它分支又展开。</p>
 */
// 形参放开成 string：FolderItem.id 声明是 number，但后端把数字序列化成字符串，
// 运行态这里拿到的是字符串 ID，放开后调用点也不用再 as 一次
function expandAncestorsOf(id: number | string | null) {
  if (id === null || id === undefined || id === '') return;
  const { parents } = folderIndex.value;
  const toOpen: string[] = [];
  let cursor = parents.get(String(id));
  let guard = 0;
  while (cursor && guard++ < MAX_DEPTH) {
    if (!expandedKeys.value.includes(cursor)) toOpen.push(cursor);
    cursor = parents.get(cursor);
  }
  if (toOpen.length) expandedKeys.value = [...expandedKeys.value, ...toOpen];
}

// 主区域换目录（列表双击进入、面包屑回退、树上点开）时同步展开祖先。
// 必须连 folders 一起 watch：目录列表是随文件列表异步到达的，只盯 activeFolderId
// 会出现「先进了三级目录、目录数据后到、树上祖先还是折叠的」。
watch([() => props.activeFolderId, () => props.folders], () => expandAncestorsOf(props.activeFolderId));

/**
 * 20261111-chenweihua：上传下拉选项（随「新建 / 上传」从命令栏 CommandBar 迁来）。
 * 管理员的「扫描物理文件」并进同一个下拉 —— 低频且偏运维，不单独占一个按钮位。
 */
const uploadOptions = computed<DropdownOption[]>(() => {
  const options: DropdownOption[] = [
    { label: $t('filemanager.commandBar.uploadFile'), key: 'file' },
    { label: $t('filemanager.commandBar.uploadFolder'), key: 'folder' }
  ];
  if (props.isAdmin) {
    options.push({ type: 'divider', key: 'upload-divider' });
    options.push({ label: $t('filemanager.commandBar.scanPhysicalFiles'), key: 'scan-files' });
  }
  return options;
});

// 扫描项复用同一个下拉，但事件语义不同（不是上传），在此分流，父组件沿用原有监听
function handleUploadSelect(key: string) {
  if (key === 'scan-files') {
    emit('scan-files');
    return;
  }
  emit('upload', key);
}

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
  const count = item.hideCount ? 0 : (item.count ?? props.counts[item.key] ?? 0);
  return count > 0 ? `${item.label}(${count})` : item.label;
}

/**
 * 目录行名称：整棵子树（自身 + 所有子孙目录）有文件才追加「(N)」。
 * 与入口计数同一口径 —— 空目录写「(0)」既占位又没有信息量，直接不显示。
 * 文件行不带计数，直接返回文件名。
 */
function rowLabel(row: FolderNavRow): string {
  if (row.file) return row.label;
  return row.fileCount > 0 ? `${row.label}(${row.fileCount})` : row.label;
}

// 后端暂无容量接口，底部先展示当前视图的统计，避免给出无法核实的配额数字
const summary = computed(() =>
  $t('filemanager.sideNav.summary', { n: props.itemCount, size: formatSize(props.totalSize) })
);

// 20261115-chenweihua：P1-03 存储配额容量条。数据来自后端 fe/file-manager/quota（实时 SUM），
// 不虚构数字；接口失败时隐藏容量条，仅保留视图统计。
const quota = ref<{ used: number; limit: number; unlimited: boolean; percent: number } | null>(null);
const quotaText = computed(() => {
  if (!quota.value) return '';
  const used = formatSize(quota.value.used);
  return quota.value.unlimited
    ? $t('filemanager.sideNav.quotaUnlimited', { used })
    : $t('filemanager.sideNav.quotaUsed', { used, limit: formatSize(quota.value.limit) });
});
async function loadQuota() {
  try {
    const res = await fileMyQuota();
    quota.value = res.data ?? null;
  } catch {
    quota.value = null;
  }
}
onMounted(loadQuota);
</script>

<template>
  <nav class="file-sidenav">
    <!--
      20261111-chenweihua：「新建 / 上传」从主区域命令栏移到导航列表上方，
      常驻在导航之上后，切目录时主操作入口的位置不随命令栏内容变化。
      两个入口都是下拉触发器（新建→文件夹/文档类型，上传→文件/文件夹），
      各占半行并同为蓝色主按钮，等宽即等权重，不靠颜色区分主次。
    -->
    <div class="sidenav-actions">
      <NDropdown
        trigger="click"
        :options="[
          { label: $t('filemanager.commandBar.newFolder'), key: 'folder' },
          { label: $t('filemanager.commandBar.wordDoc'), key: 'docx' },
          { label: $t('filemanager.commandBar.excelSheet'), key: 'xlsx' },
          { label: $t('filemanager.commandBar.pptPresentation'), key: 'pptx' },
          { label: '新建导图', key: 'mindmap' }
        ]"
        @select="emit('create', $event)"
      >
        <NButton type="primary">
          <template #icon>
            <NIcon>
              <AddOutline />
            </NIcon>
          </template>
          {{ $t('filemanager.commandBar.create') }}
        </NButton>
      </NDropdown>

      <NDropdown trigger="click" :options="uploadOptions" @select="handleUploadSelect">
        <NButton type="primary">
          <template #icon>
            <NIcon>
              <CloudUploadOutline />
            </NIcon>
          </template>
          {{ $t('common.upload') }}
        </NButton>
      </NDropdown>
    </div>

    <div class="sidenav-body">
      <section v-for="group in mainGroups" :key="group.title" class="sidenav-group">
        <h3 v-if="!group.hideTitle" class="sidenav-group-title">{{ group.title }}</h3>
        <template v-for="item in group.items" :key="item.key">
          <!--
            20261111-chenweihua：「全部文件」就是文件系统根目录，下面按 Windows 资源管理器
            导航窗格的样子层层展开子目录；其余入口保持原来的单行按钮。
          -->
          <template v-if="item.key === 'all'">
            <button
              type="button"
              class="sidenav-item"
              :class="{ active: activeKey === 'all' && !activeFolderId }"
              @click="selectRoot"
            >
              <span
                class="sidenav-caret"
                :class="{ expanded: isExpanded(ROOT_KEY) }"
                @click.stop="toggleExpand(ROOT_KEY)"
              >
                <svg
                  v-if="hasRootChildren"
                  viewBox="0 0 16 16"
                  width="10"
                  height="10"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 3.5 10.5 8 6 12.5" />
                </svg>
              </span>
              <svg
                class="sidenav-icon"
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="currentColor"
                aria-hidden="true"
              >
                <path :d="item.icon" />
              </svg>
              <span class="sidenav-label">{{ displayLabel(item) }}</span>
            </button>

            <button
              v-for="row in folderRows"
              :key="row.key"
              type="button"
              class="sidenav-item"
              :class="{
                active: !row.file && activeKey === 'all' && String(activeFolderId ?? '') === row.key
              }"
              :style="{ paddingLeft: `${12 + row.depth * 14}px` }"
              :title="rowLabel(row)"
              @click="row.file ? emit('open-file', row.file) : openFolder(row)"
            >
              <!-- 文件行保留同宽空箭头槽：pointer-events 关闭后，点这块空白也会落到文件行本身 -->
              <span
                class="sidenav-caret"
                :class="{
                  expanded: !row.file && isExpanded(row.key),
                  'sidenav-caret--file': !!row.file
                }"
                @click.stop="toggleRowExpand(row)"
              >
                <svg
                  v-if="row.hasChildren"
                  viewBox="0 0 16 16"
                  width="10"
                  height="10"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 3.5 10.5 8 6 12.5" />
                </svg>
              </span>
              <!-- 20261114-chenweihua：文件沿用主列表的 FileIcons（按类型着色），与目录的线性图标区分开 -->
              <FileIcons
                v-if="row.file"
                class="sidenav-icon"
                :type="normalizeFileIcon(row.file.fileType || '')"
                :size="16"
              />
              <svg
                v-else
                class="sidenav-icon"
                viewBox="0 0 24 24"
                width="16"
                height="16"
                fill="currentColor"
                aria-hidden="true"
              >
                <path :d="NAV_ICONS.folder" />
              </svg>
              <span class="sidenav-label">{{ rowLabel(row) }}</span>
            </button>
          </template>

          <button
            v-else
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
        </template>
      </section>
    </div>

    <!--
      20261111-chenweihua：快速访问 / 共享两个并排入口条固定在这里 —— 紧贴底部统计行上方，
      不放进 .sidenav-body，避免文件树展开后把它们顶出可视区。
    -->
    <div class="sidenav-entries">
      <section v-for="group in entryGroups" :key="group.title" class="sidenav-group sidenav-group--inline">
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

    <!-- 20261115-chenweihua：P1-03 存储配额容量条（后端实时用量，不限制时仅显示已用） -->
    <div v-if="quota" class="sidenav-quota">
      <NProgress
        type="line"
        :percentage="quota.unlimited ? 0 : quota.percent"
        indicator-placement="inside"
        :processing="!quota.unlimited && quota.percent >= 90"
        :status="!quota.unlimited && quota.percent >= 90 ? 'warning' : 'default'"
      />
      <span class="sidenav-quota-text">{{ quotaText }}</span>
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

.sidenav-actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  // 20261111-chenweihua：左右内边距归零，让「新建/上传」两张按钮与下方目录树左右对齐
  padding: 0 0 12px;

  // 两张按钮等分一行（NButton 根元素带本组件 scope，可直接命中）；
  // min-width: 0 让窄屏下按省略号截断，而不是撑破 220px 侧栏。
  .n-button {
    flex: 1 1 0;
    min-width: 0;
  }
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

// 20261111-chenweihua：快速访问 / 共享两组收成并排 chip。
// 侧栏只有 220px，3 个入口要在一行内放全：图标缩到 14px、字号 12px、
// 左右内边距压到 4px，并让按钮等分宽度、内容居中；文案仍保留省略号兜底。
.sidenav-group--inline {
  display: flex;
  gap: 4px;
  // 20261111-chenweihua：入口条不再铺整条灰底 —— 通宽灰块会和下方目录树争层级，
  // 且选中/hover 高亮落在灰底里几乎看不出来。分区改由每个 chip 自己描边完成。
  background-color: transparent;

  .sidenav-item {
    position: relative; // 未读红点绝对定位，不挤占「分享我(N)」的文字宽度
    flex: 1 1 0;
    gap: 3px;
    justify-content: center;
    min-width: 0;
    padding: 6px 2px;
    font-size: 12px;
    // 浅灰描边取代原来的灰底分区；全局 reset 是 border-box，1px 边框不会撑宽 220px 侧栏
    border: 1px solid #f2f2f2;
  }

  .sidenav-icon {
    width: 14px;
    height: 14px;
  }

  .sidenav-label {
    // 覆盖普通行的 flex: 1，否则文字会吃掉剩余宽度、图标贴左、整体无法居中
    flex: 0 1 auto;
  }

  .sidenav-badge {
    position: absolute;
    top: -2px;
    right: -2px;
  }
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

// 20261111-chenweihua：目录树的展开箭头槽。
// 定宽 10px 且叶子目录也保留空槽，缩进层级不同也能保证文件夹图标在同一列上；
// 箭头本身只做折叠，点击用 .stop 阻断冒泡，否则点箭头会连带切目录。
.sidenav-caret {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 10px;
  color: var(--fm-text-inherit-muted);
  cursor: pointer;

  svg {
    display: block;
    transition: transform 0.15s ease;
  }

  &.expanded svg {
    transform: rotate(90deg);
  }

  // 20261114-chenweihua：文件行没有下一级，空箭头槽不接收点击 ——
  // 让这一小段空白也落到整行按钮上（直接预览），不在行首留死区。
  &.sidenav-caret--file {
    pointer-events: none;
  }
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

// 20261111-chenweihua：底部入口条与统计行同为固定区，不参与 .sidenav-body 滚动
.sidenav-entries {
  flex-shrink: 0;
  padding-bottom: 8px;
}

// 20261115-chenweihua：P1-03 存储配额容量条
.sidenav-quota {
  flex-shrink: 0;
  padding: 8px 12px 0;
}

.sidenav-quota-text {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--fm-text-inherit-muted);
}

.sidenav-summary {
  flex-shrink: 0;
  padding: 8px 12px;
  font-size: 12px;
  color: var(--fm-text-inherit-muted);
  border-top: 1px solid var(--fm-line-1);
}
</style>

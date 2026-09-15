<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import { useRoute } from 'vue-router';
// 导入 Textbox 用于设置布局属性对象页面
import type { FabricObject } from 'fabric';
import { Canvas, Textbox, util } from 'fabric';
import { WorkSpaceCommonType, WorkSpaceDrawType } from '@/views/design/configs/canvas';
// 导入确定对象所属类型以验证，可序列化包工具等
import '@/extension';
// 导入事件处理器
import { bindElementEvents, bindPageEvents } from '@/views/design/hooks/useEventExecutor';
// 导入菜单组件
import LeftMenu from '@/views/design/components/Preview/LeftMenu.vue';
import TopMenu from '@/views/design/components/Preview/TopMenu.vue';
import type { MenuItem } from '@/views/design/types/businessContainer';
import { defaultBanShiTongConfig, defaultMenuConfig } from '@/views/design/types/businessContainer';
// 20260109-新增：导入后台API
// 20260112-新增：添加 getDesignPage 用于高性能单页获取
import { getDesignData, getDesignPage } from '@/views/design/api/design';
// 20260109-新增：导入用户模板API
import { getUserTemplateDetail } from '@/views/design/api/userTemplate';
import { isBizSuccess } from '@/views/design/utils/apiResponse';
// 20260327-新增：导入工作区保证工具，确保在预览页面也工作区
import {
  ensureFabricObjectsHaveId,
  ensureWorkSpaceInTemplate,
  ensureWorkspaceFabricOnCanvasIfMissing
} from '@/views/design/utils/designWorkspace';
// 20260109-新增：使用iframe加载旧tr页面和深媒资源实现一体化
import IframeContainer from '@/views/design/components/IframeContainer.vue';

// 轮播相关类型与 Viewer
import type {
  AppConfig,
  ArticleListConfig,
  BanShiTongConfig,
  CarouselConfig,
  FolderConfig,
  LayoutContainerConfig,
  MenuConfig,
  SearchConfig
} from '@/views/design/types/businessContainer';
import CarouselViewer from '@/views/design/components/BusinessContainer/viewers/CarouselViewer.vue';
import AppViewer from '@/views/design/components/BusinessContainer/viewers/AppViewer.vue';
import FolderViewer from '@/views/design/components/BusinessContainer/viewers/FolderViewer.vue';
import LayoutContainerViewer from '@/views/design/components/BusinessContainer/viewers/LayoutContainerViewer.vue';
import BanShiTongViewer from '@/views/design/components/BusinessContainer/viewers/BanShiTongViewer.vue';
import ArticleViewer from '@/views/design/components/BusinessContainer/viewers/ArticleViewer.vue';
import SearchViewer from '@/views/design/components/BusinessContainer/viewers/SearchViewer.vue';

const route = useRoute();
let pageEventCleanup: (() => void) | undefined;
const canvasRef = ref<HTMLCanvasElement | null>(null);
const contentRef = ref<HTMLDivElement | null>(null);
let canvas: Canvas | null = null;

const PREVIEW_DATA_KEY = 'yft_preview_data';
const TEMPLATES_STORAGE_KEY = 'yft_templates_data';

// 弹窗窗口尺寸
const MODAL_SIZE = {
  SMALL: { width: 400, height: 300 },
  MEDIUM: { width: 600, height: 450 },
  LARGE: { width: 800, height: 600 },
  FULLSCREEN: { width: '100%', height: '100%' },
  DEFAULT: { width: 800, height: 600 },
  DEFAULT_STYLE: { width: '80%', height: '80%', maxWidth: '1200px', maxHeight: '800px' }
} as const;

interface CarouselImageData {
  id: string;
  url: string;
}

// 弹窗窗口尺寸配置
interface ModalSizeConfig {
  sizeMode: 'default' | 'custom';
  width: number;
  widthUnit: 'px' | '%';
  height: number;
  heightUnit: 'px' | '%';
}

// 标题栏配置接口（预览用 HTML 盾，与编辑器 bc-overlay-title-shield 对齐）
interface TitleBarConfig {
  enabled: boolean;
  height: number;
  titleText: string;
  titleBg: string;
  titleColor: string;
  titleFontSize: number;
  moreEnabled: boolean;
  moreText: string;
  moreTextColor: string;
  moreUrl: string;
  moreOpenMode: 'modal' | 'newWindow';
  modalSize: ModalSizeConfig;
}

// 业务容器覆盖层接口
interface BusinessContainerOverlay {
  id: string;
  contentType: string;
  url: string;
  iframeUrl?: string; // 菜单容器要显示的 iframe URL
  loading?: boolean; // iframe 加载状态
  placeholder: string;
  carouselImages: CarouselImageData[];
  carouselConfig?: CarouselConfig; // 完整轮播配置
  appConfig?: AppConfig; // 应用配置
  folderConfig?: FolderConfig; // 文件夹配置
  layoutContainerConfig?: LayoutContainerConfig;
  banShiTongConfig?: BanShiTongConfig;
  articleListConfig?: ArticleListConfig; // 文章列表配置
  searchConfig?: SearchConfig; // 搜索配置
  currentIndex: number;
  style: Record<string, string>;
  titleBar: TitleBarConfig;
  moreButtonStyle: Record<string, string>;
  menuConfig?: MenuConfig;
}

// 业务容器覆盖层列表
const businessContainers = ref<BusinessContainerOverlay[]>([]);

// 页面尺寸
const pageSize = ref<{ width: number; height: number } | null>(null);
const currentScale = ref(1);
// 工作区参数用于 CSS 边框
const workSpaceBorder = ref<{ stroke: string; strokeWidth: number } | null>(null);
const errorMsg = ref('');

// 弹窗状态
const modalVisible = ref(false);
const modalUrl = ref('');
const modalStyle = ref<Record<string, string>>({});

// 处理链接点击
const handleLinkClick = (linkData: any) => {
  if (!linkData || !linkData.url) {
    return;
  }

  let url = linkData.url;
  // 验证 URL 格式
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  if (linkData.openType === 'blank') {
    // 新窗口打开
    window.open(url, '_blank');
  } else {
    // 弹窗显示
    let width: string | number = MODAL_SIZE.LARGE.width;
    let height: string | number = MODAL_SIZE.LARGE.height;

    switch (linkData.windowSizeType) {
      case 'fullscreen':
        width = MODAL_SIZE.FULLSCREEN.width;
        height = MODAL_SIZE.FULLSCREEN.height;
        break;
      case 'small':
        width = MODAL_SIZE.SMALL.width;
        height = MODAL_SIZE.SMALL.height;
        break;
      case 'medium':
        width = MODAL_SIZE.MEDIUM.width;
        height = MODAL_SIZE.MEDIUM.height;
        break;
      case 'large':
        width = MODAL_SIZE.LARGE.width;
        height = MODAL_SIZE.LARGE.height;
        break;
      case 'custom':
        width = `${linkData.windowWidth || MODAL_SIZE.DEFAULT.width}${linkData.widthUnit || 'px'}`;
        height = `${linkData.windowHeight || MODAL_SIZE.DEFAULT.height}${linkData.heightUnit || 'px'}`;
        break;
    }

    modalUrl.value = url;
    modalStyle.value = {
      width,
      height,
      maxWidth: '95vw',
      maxHeight: '95vh'
    };
    modalVisible.value = true;
  }
};

// 处理更多按钮点击
const handleMoreClick = (container: BusinessContainerOverlay) => {
  const { moreUrl, moreOpenMode, modalSize } = container.titleBar;
  if (!moreUrl) return;

  // 验证 URL 格式
  let url = moreUrl;
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  if (moreOpenMode === 'newWindow') {
    window.open(url, '_blank');
  } else {
    // 弹窗显示
    openModal(url, modalSize);
  }
};

// 处理菜单点击
const handleMenuClick = (menu: MenuItem, menuConfig?: MenuConfig) => {
  if (!menu.url) return;

  // 20260109-新增：内网访问时，使用当前域名通过nginx代理：
  // 路径将由nginx转发旧tr
  let targetUrl = menu.url;

  // 如果相对路径（以什么开头，使用当前域名代理当前域公共路径参数）
  if (targetUrl.startsWith('/') && !targetUrl.startsWith('/api')) {
    const protocol = window.location.protocol;
    const host = window.location.host; // 含端口，如127.0.0.1:9000
    targetUrl = `${protocol}//${host}${targetUrl}`;
  }

  // 找到页参容器：优先精确匹配，如果不相符使用第一个元素查找
  let targetContainer = menuConfig?.contentContainerId
    ? businessContainers.value.find((c: any) => c.id === menuConfig.contentContainerId)
    : null;

  // 如果配置了但匹配失败使用第一个元素查找兼容更新版据：
  if (!targetContainer && menuConfig?.contentContainerId) {
    targetContainer = businessContainers.value.find((c: any) => c.contentType !== 'menu');
  }

  if (targetContainer) {
    targetContainer.loading = true;
    targetContainer.iframeUrl = targetUrl;
  }
};

// 菜单版据加载完成，自动加载第一个图区
const handleMenuLoaded = (menus: MenuItem[], menuConfig?: MenuConfig) => {
  if (!menus || menus.length === 0) return;

  // 找到第一个有URL菜单栏，可能是一个主菜单或子菜单
  const findFirstMenuWithUrl = (items: MenuItem[]): MenuItem | null => {
    for (const item of items) {
      if (item.url) return item;
      if (item.children && item.children.length > 0) {
        const found = findFirstMenuWithUrl(item.children);
        if (found) return found;
      }
    }
    return null;
  };

  const firstMenu = findFirstMenuWithUrl(menus);
  if (firstMenu && firstMenu.url) {
    console.log('[Preview] 自动加载第一个菜单项:', firstMenu.name, firstMenu.url);
    handleMenuClick(firstMenu, menuConfig);
  }
};

// 20260112-性能优化-自动加载第一个图区用于初始化
const autoLoadFirstMenuItem = () => {
  // 找到菜单类型工作区
  const menuContainer = businessContainers.value.find(c => c.contentType === 'menu' && c.menuConfig);
  if (!menuContainer || !menuContainer.menuConfig) return;

  // 如果菜单配置了自动加载，触发菜单加载
  // 注意实菜单加载LeftMenu/TopMenu 组件@menuLoaded 事件触发
  console.log('[Preview] 等待菜单组件加载完成...');
};

// 打开弹窗
const openModal = (url: string, sizeConfig?: ModalSizeConfig) => {
  modalUrl.value = url;

  // 根据配置设置尺寸
  if (sizeConfig && sizeConfig.sizeMode === 'custom') {
    modalStyle.value = {
      width: `${sizeConfig.width}${sizeConfig.widthUnit}`,
      height: `${sizeConfig.height}${sizeConfig.heightUnit}`
    };
  } else {
    // 默认尺寸
    modalStyle.value = { ...MODAL_SIZE.DEFAULT_STYLE };
  }

  modalVisible.value = true;
};

// 关闭弹窗
const closeModal = () => {
  modalVisible.value = false;
  modalUrl.value = '';
};

// 20260112-性能优化-获取业务容器创建依赖函数
const createBusinessContainerOverlay = (
  obj: FabricObject,
  containerData: any,
  containerId: string,
  canvasInstance: Canvas
): BusinessContainerOverlay | null => {
  const businessConfig = containerData.businessConfig;
  if (!businessConfig) return null;

  const contentType = businessConfig.contentType || 'page';
  let url = '';
  let placeholder = '';
  let carouselImages: CarouselImageData[] = [];
  let carouselConfigFinal: CarouselConfig | undefined;

  // 根据页参类型获取数据
  switch (contentType) {
    case 'page': {
      const pageConfig = businessConfig.pageConfig?.primary;
      if (pageConfig?.url) {
        url = pageConfig.url;
        if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      }
      break;
    }
    case 'carousel': {
      const carouselConfigData = businessConfig.carouselConfig;
      if (carouselConfigData?.images?.length > 0) {
        carouselImages = carouselConfigData.images
          .map((img: any) => ({ id: img.id, url: img.url }))
          .filter((img: CarouselImageData) => img.url);
        carouselConfigFinal = carouselConfigData;
      }
      if (carouselImages.length === 0) placeholder = '请选择配置项';
      break;
    }
    case 'folder': {
      if (!businessConfig.folderConfig) placeholder = '请选择文件夹';
      break;
    }
    case 'layoutContainer': {
      if (!businessConfig.layoutContainerConfig?.menuId) placeholder = '请绑定菜单来源';
      break;
    }
    case 'banShiTong': {
      break;
    }
    case 'articleList': {
      if (!businessConfig.articleListConfig) placeholder = '请选择文章列表';
      break;
    }
  }

  // 2026-09-14 chenweihua：与编辑器一致，qrDecompose 完整矩阵，避免除 scale 错切露底
  const width = Math.abs(obj.width || 0);
  const height = Math.abs(obj.height || 0);
  const vpt = canvasInstance.viewportTransform || [1, 0, 0, 1, 0, 0];
  const fullM = util.multiplyTransformMatrices(vpt as any, (obj as any).calcTransformMatrix());
  const d = util.qrDecompose(fullM);
  const skewPart = d.skewX ? ` skewX(${d.skewX}deg)` : '';
  const transformStr =
    `translate(${d.translateX}px, ${d.translateY}px) rotate(${d.angle}deg) ` +
    `scale(${d.scaleX}, ${d.scaleY})${skewPart} translate(-50%, -50%)`;

  // 2026-09-15 chenweihua：标题改 HTML 盾后 canvas 不再画标题；预览必须同步出盾，否则有标题配置也空白
  const titleConfig = containerData.titleConfig;
  const titleEnabled = Boolean(titleConfig?.enabled);
  const titleHeight = titleEnabled
    ? titleConfig.height?.mode === 'default'
      ? 41
      : Number(titleConfig.height?.value) || 41
    : 0;
  const moreConfig = titleConfig?.more;
  const bg = titleConfig?.background;
  let titleBg = '#ffffff';
  if (bg?.mode === 'hidden') titleBg = 'transparent';
  else if (bg?.mode === 'custom' && bg?.type === 'color') titleBg = bg.color || '#ffffff';
  const textStyle = titleConfig?.titleText || {};
  const titleColor = textStyle.mode === 'hidden' ? 'transparent' : textStyle.color || '#333333';
  const titleFontSize = Number(textStyle.fontSize) || 14;
  const titleText = String(titleConfig?.title || '我是标题');
  const moreEnabled = Boolean(moreConfig?.enabled);
  const moreTextMode = moreConfig?.text?.mode || 'default';
  const moreText = moreTextMode === 'hidden' ? '' : moreConfig?.text?.content || '更多';
  const moreTextColor = moreConfig?.text?.color || '#333333';

  return {
    id: containerId,
    contentType,
    url,
    placeholder,
    carouselImages,
    carouselConfig: carouselConfigFinal,
    appConfig: contentType === 'app' && businessConfig.appConfig ? { ...businessConfig.appConfig } : undefined,
    folderConfig:
      contentType === 'folder' && businessConfig.folderConfig ? { ...businessConfig.folderConfig } : undefined,
    layoutContainerConfig:
      contentType === 'layoutContainer' && businessConfig.layoutContainerConfig
        ? { ...businessConfig.layoutContainerConfig }
        : undefined,
    banShiTongConfig:
      contentType === 'banShiTong'
        ? {
            ...defaultBanShiTongConfig,
            ...(businessConfig.banShiTongConfig || {}),
            heroBackground: {
              ...defaultBanShiTongConfig.heroBackground,
              ...(businessConfig.banShiTongConfig?.heroBackground || {}),
              customColors: {
                ...defaultBanShiTongConfig.heroBackground.customColors,
                ...(businessConfig.banShiTongConfig?.heroBackground?.customColors || {})
              }
            },
            themeCategory: {
              ...defaultBanShiTongConfig.themeCategory,
              ...(businessConfig.banShiTongConfig?.themeCategory || {}),
              appIds: Array.isArray(businessConfig.banShiTongConfig?.themeCategory?.appIds)
                ? [...businessConfig.banShiTongConfig.themeCategory.appIds]
                : [...defaultBanShiTongConfig.themeCategory.appIds]
            },
            hotMatters: {
              ...defaultBanShiTongConfig.hotMatters,
              ...(businessConfig.banShiTongConfig?.hotMatters || {}),
              appIds: Array.isArray(businessConfig.banShiTongConfig?.hotMatters?.appIds)
                ? [...businessConfig.banShiTongConfig.hotMatters.appIds]
                : [...defaultBanShiTongConfig.hotMatters.appIds]
            },
            integrated: {
              ...defaultBanShiTongConfig.integrated,
              ...(businessConfig.banShiTongConfig?.integrated || {}),
              appIds: Array.isArray(businessConfig.banShiTongConfig?.integrated?.appIds)
                ? [...businessConfig.banShiTongConfig.integrated.appIds]
                : [...defaultBanShiTongConfig.integrated.appIds]
            },
            hotAppIds: Array.isArray(businessConfig.banShiTongConfig?.hotAppIds)
              ? [...businessConfig.banShiTongConfig.hotAppIds]
              : [...defaultBanShiTongConfig.hotAppIds],
            hotMattersMoreText:
              businessConfig.banShiTongConfig?.hotMattersMoreText ?? defaultBanShiTongConfig.hotMattersMoreText,
            hotMattersMoreColor:
              businessConfig.banShiTongConfig?.hotMattersMoreColor || defaultBanShiTongConfig.hotMattersMoreColor,
            hotMattersMoreUrl:
              businessConfig.banShiTongConfig?.hotMattersMoreUrl ?? defaultBanShiTongConfig.hotMattersMoreUrl,
            contentBackground:
              businessConfig.banShiTongConfig?.contentBackground || defaultBanShiTongConfig.contentBackground,
            showFooter:
              typeof businessConfig.banShiTongConfig?.showFooter === 'boolean'
                ? businessConfig.banShiTongConfig.showFooter
                : defaultBanShiTongConfig.showFooter,
            sloganColor: businessConfig.banShiTongConfig?.sloganColor || defaultBanShiTongConfig.sloganColor,
            introColor: businessConfig.banShiTongConfig?.introColor || defaultBanShiTongConfig.introColor,
            searchPlaceholder:
              businessConfig.banShiTongConfig?.searchPlaceholder || defaultBanShiTongConfig.searchPlaceholder,
            searchInputColor:
              businessConfig.banShiTongConfig?.searchInputColor || defaultBanShiTongConfig.searchInputColor,
            searchPlaceholderColor:
              businessConfig.banShiTongConfig?.searchPlaceholderColor || defaultBanShiTongConfig.searchPlaceholderColor,
            hotTagsLabel: businessConfig.banShiTongConfig?.hotTagsLabel ?? defaultBanShiTongConfig.hotTagsLabel,
            hotTagsLabelColor:
              businessConfig.banShiTongConfig?.hotTagsLabelColor || defaultBanShiTongConfig.hotTagsLabelColor,
            hotTagColor: businessConfig.banShiTongConfig?.hotTagColor || defaultBanShiTongConfig.hotTagColor,
            progressQueryLabelColor:
              businessConfig.banShiTongConfig?.progressQueryLabelColor ||
              defaultBanShiTongConfig.progressQueryLabelColor,
            progressQueryPlaceholderColor:
              businessConfig.banShiTongConfig?.progressQueryPlaceholderColor ||
              defaultBanShiTongConfig.progressQueryPlaceholderColor,
            footer: {
              ...defaultBanShiTongConfig.footer,
              ...(businessConfig.banShiTongConfig?.footer || {}),
              quickLinks:
                Array.isArray(businessConfig.banShiTongConfig?.footer?.quickLinks) &&
                businessConfig.banShiTongConfig.footer.quickLinks.length
                  ? businessConfig.banShiTongConfig.footer.quickLinks.map(l => ({ ...l }))
                  : defaultBanShiTongConfig.footer.quickLinks.map(l => ({ ...l })),
              supportLinks:
                Array.isArray(businessConfig.banShiTongConfig?.footer?.supportLinks) &&
                businessConfig.banShiTongConfig.footer.supportLinks.length
                  ? businessConfig.banShiTongConfig.footer.supportLinks.map(l => ({ ...l }))
                  : defaultBanShiTongConfig.footer.supportLinks.map(l => ({ ...l }))
            },
            dynamicStats:
              Array.isArray(businessConfig.banShiTongConfig?.dynamicStats) &&
              businessConfig.banShiTongConfig.dynamicStats.length
                ? businessConfig.banShiTongConfig.dynamicStats.map(s => ({ ...s }))
                : defaultBanShiTongConfig.dynamicStats.map(s => ({ ...s }))
          }
        : undefined,
    articleListConfig:
      contentType === 'articleList' && businessConfig.articleListConfig
        ? { ...businessConfig.articleListConfig }
        : undefined,
    searchConfig:
      contentType === 'search' && businessConfig.searchConfig ? { ...businessConfig.searchConfig } : undefined,
    menuConfig: contentType === 'menu' && businessConfig.menuConfig ? { ...businessConfig.menuConfig } : undefined,
    currentIndex: 0,
    style: {
      position: 'absolute',
      left: '0px',
      top: '0px',
      width: `${width}px`,
      height: `${height}px`,
      transformOrigin: '0 0',
      transform: transformStr,
      pointerEvents: 'auto'
    },
    titleBar: {
      enabled: titleEnabled,
      height: titleHeight,
      titleText,
      titleBg,
      titleColor,
      titleFontSize,
      moreEnabled,
      moreText,
      moreTextColor,
      moreUrl: moreConfig?.url || '',
      moreOpenMode: moreConfig?.openMode || 'modal',
      modalSize: moreConfig?.modalSize || {
        sizeMode: 'default',
        width: 800,
        widthUnit: 'px',
        height: 600,
        heightUnit: 'px'
      }
    },
    // 更多热区落在标题盾右侧（标题在内容上方）
    moreButtonStyle: {
      position: 'absolute',
      right: '8px',
      top: titleEnabled ? `${-titleHeight}px` : '5px',
      height: titleEnabled ? `${titleHeight}px` : '30px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingRight: '4px',
      boxSizing: 'border-box',
      color: moreTextColor,
      fontSize: '12px',
      zIndex: '4'
    }
  };
};

// 20260318-新增：外层容器缩放后画布尺寸占位：画布高度等于画布高度确保预览页横向滚动
const canvasScaledOuterStyle = computed(() => {
  if (!pageSize.value) return {};
  const w = pageSize.value.width * currentScale.value;
  const h = pageSize.value.height * currentScale.value;
  return {
    width: `${w}px`,
    height: `${h}px`,
    overflow: 'hidden'
  };
});

// 20260318-新增：画布容器方式autoScale 用页面顶部作缩放源，画布留在顶部留空
const canvasWrapperStyle = computed(() => {
  if (!pageSize.value) return {};

  const style: Record<string, string> = {
    width: `${pageSize.value.width}px`,
    height: `${pageSize.value.height}px`,
    transform: `scale(${currentScale.value})`,
    transformOrigin: 'top center'
  };
  // 使画布尺寸配置舵剧示边框
  if (workSpaceBorder.value && workSpaceBorder.value.strokeWidth > 0) {
    style.border = `${workSpaceBorder.value.strokeWidth}px solid ${workSpaceBorder.value.stroke}`;
    style.boxSizing = 'content-box';
  }
  return style;
});

const initCanvas = async () => {
  await nextTick();

  if (!canvasRef.value || !contentRef.value) return;

  // 20260109-新增：优先从后端获取数据
  let templateData: any = null;

  // 20260321-新增：页面本地快照存储在 Preview中优先从 sessionStorage 读取而非编辑器联用不改变原有ID 预览汇总：
  const snapshotKey = route.query.snapshotKey as string;
  if (snapshotKey) {
    try {
      const raw = sessionStorage.getItem(snapshotKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        templateData = parsed.templateData;
        if (templateData && parsed.display === 'autoScale') {
          templateData.previewDisplayMode = 'autoScale';
        }
        sessionStorage.removeItem(snapshotKey);
      }
    } catch (e) {
      console.error('[Preview] 快照预览解析失败:', e);
    }
  }

  // 从 URL 获取参数（优先 path /design/preview/:id，其次 ?id=）
  const previewId = ((route.params.id as string) || (route.query.id as string) || '').trim();
  const templateId = route.query.templateId as string; // 用户模板ID
  // URL 参数优先；无 path/query id 时再走快照
  const displayParam = (route.query.display as string) === 'autoScale' ? 'autoScale' : 'original';
  console.log('[Preview] 预览页面ID:', previewId, '用户模板ID:', templateId, '显示方式:', displayParam);

  // 20260112-性能优化：Map 缓存模板，避免重复递归查找
  const templateCache = new Map<string, any>();

  // 20260112-性能优化-缓存模板索引
  const buildTemplateIndex = (list: any[]) => {
    for (const item of list) {
      if (item.id) templateCache.set(item.id, item);
      if (item.children) buildTemplateIndex(item.children);
    }
  };

  // 20260321-新增：已从快照得到数据跳过网络加载
  if (templateData) {
    console.log('[Preview] 使用本地快照预览');
  }
  // 20260109-新增：优先处理用户模板，通过templateId从后端获取
  else if (templateId) {
    try {
      console.log('[Preview] 从后端获取用户模板...');
      const response = await getUserTemplateDetail(templateId);
      if (isBizSuccess(response) && response.data) {
        const fullTemplate = response.data;
        templateData = fullTemplate.data ? JSON.parse(fullTemplate.data) : null;
        // 优先采用 URL 中的 display

        if (templateData) templateData.previewDisplayMode = displayParam;
        console.log('[Preview] 用户模板加载成功:', fullTemplate.name);
      }
    } catch (e) {
      console.error('[Preview] 获取用户模板失败:', e);
    }
  }

  // 如果没有用户模板尝试从设计模板数据获取
  if (!templateData && previewId) {
    try {
      // 20260112-性能优化-优先使用 getDesignPage 存稿获取页面
      // 20260316-更正request 返回已有response.data即 { code, data, success, message }‘直接用 pageResponse.success / pageResponse.data
      console.log('[Preview] 尝试存稿获取页面...');
      const pageResponse = await getDesignPage(previewId);

      // 20260327-新增：依 RuoYi 规范：成功以code/success 为准仅code=200 视为失败
      if (pageResponse && isBizSuccess(pageResponse) && pageResponse.data) {
        const page = pageResponse.data;
        console.log('[Preview] 页面创建成功:', page.name || page.id);

        // 解析 objects堝后台返回已有JSON 字符串
        let objects = [];
        if (page.objects) {
          objects = typeof page.objects === 'string' ? JSON.parse(page.objects) : page.objects;
        }

        templateData = {
          version: '6.0.0-beta12',
          objects,
          background: 'rgba(255,255,255,0)',
          width: page.width || 800,
          height: page.height || 600,
          pageEvents: page.pageEvents || [],
          // 优先采用 URL 中的 display

          previewDisplayMode: displayParam
        };
      } else {
        // 如果页面创建失败，为获得所有页面
        console.log('[Preview] 页面创建失败，为获得所有页面?...');
        const response = await getDesignData();
        // request 返回为任务；RuoYi 规范之一code=200 + data 对象堢只 JSON 字符串
        if (response && isBizSuccess(response) && response.data != null && response.data !== '') {
          let templates: any[] = [];
          const raw = response.data as any;
          try {
            if (typeof raw === 'string') {
              const parsed = JSON.parse(raw);
              templates = Array.isArray(parsed) ? parsed : parsed.templates || [];
            } else if (typeof raw === 'object') {
              templates = Array.isArray(raw) ? raw : raw.templates || [];
            }
          } catch (parseErr) {
            console.error('[Preview] getDesignData 解析失败:', parseErr);
          }
          console.log('[Preview] 从后端加载成功，共', templates.length, '一页');

          // 20260112-性能优化-使用 Map 索引递归查找
          buildTemplateIndex(templates);

          // 如果指定ID从索引中获取
          let targetTemplate = previewId ? templateCache.get(previewId) : null;
          if (!targetTemplate && templates.length > 0) {
            targetTemplate = templates[0];
          }

          if (targetTemplate) {
            templateData = {
              version: '6.0.0-beta12',
              objects: targetTemplate.objects || [],
              background: 'rgba(255,255,255,0)',
              width: targetTemplate.width || 800,
              height: targetTemplate.height || 600,
              pageEvents: targetTemplate.pageEvents || [],
              // 优先采用 URL 中的 display

              previewDisplayMode: displayParam
            };
            console.log('[Preview] 使用页面:', targetTemplate.name || targetTemplate.id);
          }
        } else {
          console.warn('[Preview] 后端未返回数据');
        }
      }
    } catch (e) {
      console.error('[Preview] 从后端加载失败:', e);
    }
  }

  if (!templateData) {
    // 没有版据显示空页面
    return;
  }

  // 20260112-性能优化-添加性能计时
  const perfStart = performance.now();

  try {
    // 获取模板尺寸必须使用 id === WorkSpaceDrawType 工作区而非 objects[0]
    // 如要素如Textbox 等，width 即为文框编辑器宽度
    let templateWidth = templateData.width || 800;
    let templateHeight = templateData.height || 600;

    const objectsRaw = templateData.objects as any[] | undefined;
    const workSpaceObj = objectsRaw?.find(o => o && o.id === WorkSpaceDrawType);
    if (workSpaceObj) {
      const w = Number(workSpaceObj.width);
      const h = Number(workSpaceObj.height);
      if (w > 0) templateWidth = w;
      if (h > 0) templateHeight = h;

      // 保存边框属性用于 CSS 渲染和点位移与Canvas 上的 stroke
      if (workSpaceObj.strokeWidth && workSpaceObj.stroke) {
        workSpaceBorder.value = {
          stroke: workSpaceObj.stroke,
          strokeWidth: workSpaceObj.strokeWidth
        };
        workSpaceObj.strokeWidth = 0;
        workSpaceObj.stroke = '';
      }
    }

    // 使用模板尺寸；画布由 CSS 缩放，无需预留过大空间
    pageSize.value = { width: templateWidth, height: templateHeight };

    // 20260318-新增：预览尺寸超出最大宽度自动适应显示；优先轮询URL参数display从编辑器打开时即传入展示模式
    const queryDisplay = route.query.display as string;
    const dataDisplay = (templateData as any).previewDisplayMode;
    const displayMode =
      queryDisplay === 'autoScale' ? 'autoScale' : dataDisplay === 'autoScale' ? 'autoScale' : 'original';
    if (displayMode === 'original') {
      currentScale.value = 1;
    } else {
      const contentEl = contentRef.value;
      if (contentEl) {
        const padding = 40;
        const availableWidth = contentEl.clientWidth - padding * 2;
        const availableHeight = contentEl.clientHeight - padding * 2;
        const scaleX = availableWidth / templateWidth;
        const scaleY = availableHeight / templateHeight;
        const calculatedScale = Math.min(scaleX, scaleY, 1);
        currentScale.value = Math.max(calculatedScale, 0.1);
        console.log(`[Preview] 缩放比例: ${(currentScale.value * 100).toFixed(1)}%`);
      }
    }

    // 20260106-新增：设置 Textbox 默认属性出处保证页面内容与编辑器一致
    Object.assign(Textbox.ownDefaults, { breakWords: true });

    // 20260112-性能优化-创建悔序不需要村父的燯能
    canvas = new Canvas(canvasRef.value, {
      width: templateWidth,
      height: templateHeight,
      selection: false,
      renderOnAddRemove: false, // 归还添加时存不渲染
      hoverCursor: 'default',
      defaultCursor: 'default',
      skipTargetFind: false, // 需要事亼响应
      // 20260318-新增：开启Retina 缩放确保在高分屏下渲染清晰一致；避免因缩放导致画布尺寸变大
      enableRetinaScaling: true,
      imageSmoothingEnabled: true,
      // 20260112-性能优化-禁用村父不需要的燯能
      preserveObjectStacking: true, // 保持对象层叠顺序
      stopContextMenu: true, // 禁用抽菜单
      fireRightClick: false, // 不触发右键事件
      fireMiddleClick: false, // 不触发中键事件
      controlsAboveOverlay: false // 不在元素上方
    });

    console.log(`[Preview] Canvas 创建完成耗时: ${(performance.now() - perfStart).toFixed(2)}ms`);

    // 设置背景
    if (templateData.background) {
      canvas.backgroundColor = templateData.background;
    }

    // 归还加载对象
    if (templateData.objects && templateData.objects.length > 0) {
      const enlivenStart = performance.now();

      // 20260112-性能优化-预先筛选过泸不损失需要在 Canvas 中快速氢类的
      // 业务容器齐内容由 HTML 覆盖层覆擕，Canvas 不需要覆盖其边框烘托/背景
      const objectsToRender = templateData.objects;

      // 等待 Web 字体加载后再渲染还原字符，未加载字符可能导致无法正确显示
      try {
        if (typeof document !== 'undefined' && document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        /* ignore */
      }

      // 第一层防护：诲竷一enlivenObjects前确保不重萱id对象要倩
      ensureWorkSpaceInTemplate(templateData as any, 'Preview.initCanvas', { repairAllMissingIds: true });

      const objects = (await util.enlivenObjects(objectsToRender)) as FabricObject[];
      console.log(
        `[Preview] enlivenObjects 完成耗时: ${(performance.now() - enlivenStart).toFixed(2)}ms，对象数量: ${objects.length}`
      );

      // 创建原始数据索引
      const originalDataList = templateData.objects as any[];

      // 移回工作区位
      let workSpaceLeft = 0;
      let workSpaceTop = 0;
      let workSpaceIndex = -1;

      // 20260112-性能优化-并且多经验为此时，同时处理ID相关属性置状态位线
      console.log('[Preview] 打开筛选，对象数量:', objects.length);

      // 第一嶏：惧到工作区并生成ID
      for (let i = 0; i < objects.length && i < originalDataList.length; i++) {
        const originalData = originalDataList[i];
        const obj = objects[i];

        if (originalData?.id) {
          obj.set('id', originalData.id);
          if (originalData.id === WorkSpaceDrawType) {
            workSpaceIndex = i;
            workSpaceLeft = obj.left || 0;
            workSpaceTop = obj.top || 0;
          }
        }
        if (originalData?.name) {
          obj.set('name', originalData.name);
        }
      }

      // 20260112-性能优化-归还处理对象属性和位置恰套原点呾的多经历缩
      const containerOverlays: BusinessContainerOverlay[] = [];
      let businessContainerIndex = 0;

      for (let idx = 0; idx < objects.length; idx++) {
        const obj = objects[idx];
        const originalData = originalDataList[idx];
        const isWorkSpaceElement = WorkSpaceCommonType.includes(obj.id as string);
        const hasEvents = originalData?.events && originalData.events.length > 0;
        const linkData = originalData?.linkData || (obj as any).linkData;

        // 归还设置属性
        obj.set({
          selectable: false,
          evented: !isWorkSpaceElement || (linkData && linkData.url),
          hasControls: false,
          hasBorders: false,
          hoverCursor: hasEvents || (linkData && linkData.url) ? 'pointer' : 'default'
        });

        // 调整位置
        if (obj.id === WorkSpaceDrawType) {
          obj.set({ left: 0, top: 0 });
        } else {
          obj.set({
            left: (obj.left || 0) - workSpaceLeft,
            top: (obj.top || 0) - workSpaceTop
          });
        }

        // 处理业务容器
        if (originalData.type === 'BusinessContainer' || originalData.type === 'businesscontainer') {
          businessContainerIndex++;
          const containerData = originalData.businessContainerData;
          const containerId = `bc_index_${businessContainerIndex}`;

          if (containerData?.businessConfig) {
            const overlay = createBusinessContainerOverlay(obj, containerData, containerId, canvas!);
            if (overlay) containerOverlays.push(overlay);
          }
        }
      }

      // 归还添加对象
      canvas!.add(...objects);

      // 20260327-新增：预览页面也需要确保有工作区对象太小objects 中 WorkSpaceDrawType缺失
      if (objects.length > 0) {
        ensureWorkspaceFabricOnCanvasIfMissing(canvas!, templateData as any, 'Preview.initCanvas');
        // 第一层防护：enlivenObjects前确保不重复id对象要求
        ensureFabricObjectsHaveId(canvas!, templateData as any, 'Preview.initCanvas');
      }

      // 20260112-性能优化-使用 requestAnimationFrame 延迟绑定事件岄伩嶉樆濉烘覆
      requestAnimationFrame(() => {
        for (let idx = 0; idx < objects.length; idx++) {
          const obj = objects[idx];
          const originalData = originalDataList[idx];

          if (obj.id !== WorkSpaceDrawType) {
            // 绑定要素事件
            const elementEvents = originalData?.events || (obj as any).events;
            if (elementEvents && elementEvents.length > 0) {
              bindElementEvents(obj, elementEvents, canvas);
            }

            // 处理链接点击
            const linkData = originalData?.linkData || (obj as any).linkData;
            if (linkData && linkData.url) {
              const clickHandler = (opt: any) => {
                if (opt.target && opt.target.id === obj.id) {
                  handleLinkClick(linkData);
                }
              };
              canvas!.on('mouse:up', clickHandler);
            }
          }
        }
      });

      // 存柊业务容器覆盖层
      businessContainers.value = containerOverlays;

      // 重新煋诲竷
      canvas!.requestRenderAll();

      console.log(`[Preview] 渲染完成，成功耗时: ${(performance.now() - perfStart).toFixed(2)}ms`);

      // 自动加载第一个菜单项内容
      setTimeout(() => {
        autoLoadFirstMenuItem();
      }, 100);
    }

    // 绑定页面事件
    const pageEvents = templateData.pageEvents;
    if (pageEvents && pageEvents.length > 0) {
      pageEventCleanup = bindPageEvents(pageEvents, canvas);
    }

    // 重新煋
    canvas.requestRenderAll();
  } catch (error) {
    console.error('Failed to load preview:', error);
    // 加载失败显示空页面
  }
};

onMounted(async () => {
  // 20260317-新增：性能优化：在 Preview 组件中优先使fabric 渲染
  await import('@/extension/index');

  initCanvas();
});

onUnmounted(() => {
  // 清理页面事件
  if (pageEventCleanup) {
    pageEventCleanup();
    pageEventCleanup = undefined;
  }

  if (canvas) {
    canvas.dispose();
    canvas = null;
  }
});
</script>

<template>
  <div class="preview-page">
    <div ref="contentRef" class="preview-content">
      <!-- 20260318-新增：外层缩放后画布尺寸占位确保预览页横向滚动 -->
      <div class="canvas-scaled-outer" :style="canvasScaledOuterStyle">
        <div class="canvas-wrapper" :style="canvasWrapperStyle">
          <canvas ref="canvasRef"></canvas>
          <!-- 业务容器页参对象 -->
          <div
            v-for="container in businessContainers"
            :key="container.id"
            class="business-container-overlay"
            :class="{
              'menu-container': container.contentType === 'menu',
              'has-title-bar': container.titleBar.enabled && container.titleBar.height > 0
            }"
            :style="container.style"
          >
            <!-- 2026-09-15 chenweihua：与编辑器标题盾一致，canvas 零绘制后预览也必须 HTML 出标题 -->
            <div
              v-if="container.titleBar.enabled && container.titleBar.height > 0"
              class="bc-preview-title-shield"
              :style="{
                height: `${container.titleBar.height}px`,
                top: `${-container.titleBar.height}px`,
                background: container.titleBar.titleBg || '#ffffff',
                color: container.titleBar.titleColor || '#333333',
                fontSize: `${container.titleBar.titleFontSize || 14}px`
              }"
            >
              <span class="bc-preview-title-text">{{ container.titleBar.titleText || '我是标题' }}</span>
              <span
                v-if="container.titleBar.moreEnabled && container.titleBar.moreText"
                class="bc-preview-title-more"
                :style="{ color: container.titleBar.moreTextColor || '#333333' }"
              >
                {{ container.titleBar.moreText }}
              </span>
            </div>

            <!-- 菜单容器层级显示（高） -->
            <!-- 使用 iframe 加载旧tr页面和深媒资源实现Cookie/localStorage -->
            <IframeContainer
              v-if="container.iframeUrl"
              :url="container.iframeUrl"
              :width="container.style.width"
              :height="container.style.height"
            />

            <!-- 页面类型：使用IframeContainer -->
            <IframeContainer
              v-else-if="container.contentType === 'page' && container.url"
              :url="container.url"
              :width="container.style.width"
              :height="container.style.height"
            />

            <!-- 轮播图类型：使用 CarouselViewer 组件 -->
            <CarouselViewer
              v-else-if="container.contentType === 'carousel' && container.carouselConfig"
              :config="container.carouselConfig"
              :width="parseFloat(container.style.width)"
              :height="parseFloat(container.style.height)"
            />

            <!-- 应用类型：和编辑一起使用的工作区 -->
            <AppViewer
              v-else-if="container.contentType === 'app' && container.appConfig"
              :config="container.appConfig"
              :width="parseFloat(container.style.width)"
              :height="parseFloat(container.style.height)"
            />

            <!-- 文件夹类型：使用 FolderViewer 组件 -->
            <FolderViewer
              v-else-if="container.contentType === 'folder' && container.folderConfig"
              :config="container.folderConfig"
              :width="parseFloat(container.style.width)"
              :height="parseFloat(container.style.height)"
            />

            <!-- 20260914-chenweihua-布局容器 -->
            <LayoutContainerViewer
              v-else-if="container.contentType === 'layoutContainer' && container.layoutContainerConfig"
              :config="container.layoutContainerConfig"
              :width="parseFloat(container.style.width)"
              :height="parseFloat(container.style.height)"
              :interactive="true"
            />

            <!-- 20260915-chenweihua-办事通：预览可完整点击 -->
            <BanShiTongViewer
              v-else-if="container.contentType === 'banShiTong'"
              :config="container.banShiTongConfig || defaultBanShiTongConfig"
              :width="parseFloat(container.style.width)"
              :height="parseFloat(container.style.height)"
              :interactive="true"
            />

            <!-- 文章列表类型：使用ArticleViewer 组件 -->
            <ArticleViewer
              v-else-if="container.contentType === 'articleList' && container.articleListConfig"
              :config="container.articleListConfig"
              :width="parseFloat(container.style.width)"
              :height="parseFloat(container.style.height)"
            />

            <!-- 搜索类型：使用SearchViewer 组件 -->
            <SearchViewer
              v-else-if="container.contentType === 'search' && container.searchConfig"
              :config="container.searchConfig"
              :width="parseFloat(container.style.width)"
              :height="parseFloat(container.style.height)"
            />

            <!-- 菜单类型：中或在左侧或顶部菜单 -->
            <LeftMenu
              v-else-if="container.contentType === 'menu' && container.menuConfig?.layout === 'left'"
              :config="container.menuConfig"
              @menuClick="menu => handleMenuClick(menu, container.menuConfig)"
              @menuLoaded="menus => handleMenuLoaded(menus, container.menuConfig)"
            />
            <TopMenu
              v-else-if="container.contentType === 'menu' && container.menuConfig?.layout === 'top'"
              :config="container.menuConfig"
              @menuClick="menu => handleMenuClick(menu, container.menuConfig)"
              @menuLoaded="menus => handleMenuLoaded(menus, container.menuConfig)"
            />

            <!-- 其他类型未实现：中标签占位文字显示 -->
            <div v-else-if="container.placeholder" class="business-container-placeholder">
              {{ container.placeholder }}
            </div>
            <!-- 没有页参存在不渲染一些东西使Canvas上的BusinessContainer景叉显示出来 -->

            <!-- 标题栏更多按钮点击区域 -->
            <div
              v-if="container.titleBar.enabled && container.titleBar.moreEnabled && container.titleBar.moreUrl"
              class="more-button-overlay"
              :style="container.moreButtonStyle"
              role="button"
              tabindex="0"
              @click.stop="handleMoreClick(container)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            ></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 弹窗显示 -->
    <div
      v-if="modalVisible"
      class="modal-overlay"
      role="button"
      tabindex="0"
      @click="closeModal"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <div class="modal-content" :style="modalStyle" @click.stop>
        <div class="modal-header">
          <span
            class="modal-close"
            role="button"
            tabindex="0"
            @click="closeModal"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            关
          </span>
        </div>
        <iframe :src="modalUrl" class="modal-iframe"></iframe>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.preview-page {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: #ffffff;
  overflow: auto;
}

// 20260318-新增：画布留在底部与三行空；min-height:100% 必须保持否则contentRef.clientHeight 为0 经常导致autoScale 计算出小于0.1的比例
.preview-content {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  min-width: 100%;
  min-height: 100%;
  padding: 0;
  box-sizing: border-box;
}

.canvas-scaled-outer {
  margin: 0 auto;
  flex-shrink: 0;
}

.canvas-wrapper {
  display: block;
  margin: 0 auto;
  background: #fff;
  line-height: 0;
  position: relative;
  text-align: left;

  canvas {
    display: block;
  }
}

// 业务容器覆盖层
.business-container-overlay {
  position: absolute;
  overflow: visible; // 标题盾伸出内容区上方，不能裁切
  background: transparent;
  border: none;
  outline: none;
  box-shadow: none;
  pointer-events: auto;
  // 20260914-chenweihua-打断 canvas-wrapper 的 line-height:0，否则嵌入页标题/正文会叠字
  line-height: normal;
  font-size: 14px;

  &.menu-container {
    z-index: 1000;
  }
}

// 2026-09-15 chenweihua：预览标题盾，样式对齐编辑器 bc-overlay-title-shield
.bc-preview-title-shield {
  position: absolute;
  left: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  box-sizing: border-box;
  z-index: 3;
  border: none;
  outline: none;
  box-shadow: none;
  pointer-events: none;
}

.bc-preview-title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.2;
  flex: 1;
  min-width: 0;
}

.bc-preview-title-more {
  flex-shrink: 0;
  margin-left: 12px;
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
}

.iframe-wrapper {
  width: 100%;
  height: 100%;
  position: relative;
}

.iframe-loading {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.9);
  z-index: 1;
  gap: 8px;
  color: #666;
  font-size: 14px;
}

.loading-spinner {
  width: 24px;
  height: 24px;
  border: 2px solid #e0e0e0;
  border-top-color: #409eff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.business-container-iframe {
  width: 100%;
  height: 100%;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
}

.business-container-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #5a6a7a;
  font-size: 13px;
  // 2026-09-14 chenweihua：无内容占位可见底色；无描边，避免标题下出现蓝线
  background: #e8f3ff;
  border: none;
  box-sizing: border-box;
}

.business-container-iframe {
  width: 100%;
  height: 100%;
  border: none;
}

// 菜单组件容器
:deep(.left-menu),
:deep(.top-menu) {
  width: 100% !important;
  height: 100% !important;
  min-height: 100% !important;
}

// 20260109-新增：保证 Viewer 组件与编辑器中一致
:deep(.carousel-viewer),
:deep(.app-viewer),
:deep(.folder-viewer),
:deep(.article-viewer),
:deep(.search-viewer) {
  width: 100% !important;
  height: 100% !important;
}

// "更多"按钮覆盖层
.more-button-overlay {
  width: 60px;
  height: 30px;
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

// 轮播组件
.business-container-carousel {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;

  .carousel-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .carousel-indicators {
    position: absolute;
    bottom: 10px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 6px;

    .indicator {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.5);
      cursor: pointer;
      transition: background 0.3s;

      &.active {
        background: #fff;
      }
    }
  }
}

.error-msg {
  color: #f56c6c;
  font-size: 16px;
  padding: 20px;
  text-align: center;
}

// 弹窗显示
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.modal-content {
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

.modal-header {
  display: flex;
  justify-content: flex-end;
  padding: 8px 12px;
  background: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
}

.modal-close {
  font-size: 24px;
  cursor: pointer;
  color: #666;
  line-height: 1;

  &:hover {
    color: #333;
  }
}

.modal-iframe {
  flex: 1;
  width: 100%;
  border: none;
}

/* 预览页面应用风格 */
.preview-app-grid-style2 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px 12px;
  padding: 4px;
}

.preview-app-card {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  background: #fff;
  padding: 12px;
  border-radius: 8px;
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.12);
  cursor: pointer;
}

.preview-app-icon {
  width: 44px;
  height: 44px;
  min-width: 44px;
  border-radius: 50%;
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.preview-app-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-app-info {
  flex: 1;
  min-width: 0;
}

.preview-app-name {
  font-size: 13px;
  color: #333;
  font-weight: 500;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-app-desc {
  font-size: 11px;
  color: #999;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

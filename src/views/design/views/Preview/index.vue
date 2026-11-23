<script lang="ts">
// 2026-09-16 chenweihua：显式注册标题盾，避免 HMR 解析失败
</script>

<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import BcTitleShield from '@/views/design/components/BusinessContainer/BcTitleShield.vue';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { bindElementEvents, bindPageEvents, executeEventActions } from '@/views/design/hooks/useEventExecutor';
import {
  filterDecorativePreviewObjects,
  pageNeedsFabricForBcChrome,
  prepareFabricBottomObjectsInOrder,
  prepareWorkspaceObjectForEnliven,
  resolvePageLayoutFromObjects,
  workspaceHasVisibleStroke,
  workspaceNeedsFabricFill
} from '@/views/design/preview-runtime/buildOverlayFromData';
import { type PreviewSceneNode, buildPreviewSceneNodes } from '@/views/design/preview-runtime/buildPreviewScene';
import DomPrimitiveItem from '@/views/design/preview-runtime/DomPrimitiveItem.vue';
// 导入菜单组件（BusinessOverlayBody 内部使用；此处保留类型相关）
import type { MenuItem } from '@/views/design/types/businessContainer';
import { defaultMenuConfig } from '@/views/design/types/businessContainer';
// 20260109-新增：导入后台API
// 20260112-新增：添加 getDesignPage 用于高性能单页获取
import { getDesignData, getDesignPage } from '@/views/design/api/design';
// 20260109-新增：导入用户模板API
import { getUserTemplateDetail } from '@/views/design/api/userTemplate';
import { isBizSuccess } from '@/views/design/utils/apiResponse';
// 20260109-新增：使用iframe加载旧tr页面和深媒资源实现一体化
import IframeContainer from '@/views/design/components/IframeContainer.vue';
import BusinessOverlayBody from '@/views/design/components/BusinessContainer/BusinessOverlayBody.vue';
import { toBusinessOverlayBodyDto } from '@/views/design/preview-runtime/toBusinessOverlayBodyDto';
import { clearPreviewHandoff, readPreviewHandoff } from '@/views/design/utils/previewSnapshotHandoff';
import {
  designPageRecordToTemplateData,
  readFreshSavedPreviewCache,
  readSavedPreviewCache,
  resolveWorkspaceBackground,
  writeSavedPreviewCache
} from '@/views/design/utils/designPageToTemplateData';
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
defineOptions({
  components: { BcTitleShield }
});

const route = useRoute();
let pageEventCleanup: (() => void) | undefined;
const contentRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
let canvas: any = null;
/** 2026-09-15 chenweihua：纯 BC 时含 DOM；有装饰时仅 BC Overlay（装饰走 Fabric） */
const previewNodes = ref<PreviewSceneNode[]>([]);
/** true = 装饰层 Fabric（与编辑器同构） */
const fabricPreviewEnabled = ref(false);
/** dom=纯业务容器；parity=装饰 Fabric + BC DOM */
const previewRenderMode = ref<'dom' | 'parity'>('dom');
/** 菜单自动加载定时器，卸载时清理 */
let menuAutoLoadTimer: ReturnType<typeof setTimeout> | null = null;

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
  iconSrc?: string;
  moreEnabled: boolean;
  moreText: string;
  moreTextColor: string;
  moreFontSize?: number;
  moreIconSrc?: string;
  moreUrl: string;
  moreOpenMode: 'modal' | 'newWindow';
  modalSize: ModalSizeConfig;
  shieldStyle?: Record<string, string>;
}

// 业务容器覆盖层接口
interface BusinessContainerOverlay {
  id: string;
  contentType: string;
  /** 完整 businessConfig，供 Body DTO 对齐编辑器 */
  businessConfig?: any;
  titleConfig?: any;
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

// 业务容器：从场景节点派生（菜单改 iframeUrl 仍改同一 overlay 引用）
const businessContainers = computed(() =>
  previewNodes.value
    .filter((n): n is PreviewSceneNode & { kind: 'bc' } => n.kind === 'bc')
    .map(n => n.overlay as BusinessContainerOverlay)
);

// 页面尺寸
const pageSize = ref<{ width: number; height: number } | null>(null);
const currentScale = ref(1);
const errorMsg = ref('');
/** 2026-09-15 chenweihua：DOM 路径也要铺页面背景，与编辑器一致 */
const pageBackground = ref<string>('transparent');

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

/**
 * 2026-09-16 chenweihua：BC Overlay 在 Fabric 之上，事件须绑 DOM；与装饰 bindElementEvents 行为对齐
 */
const handleBcOverlayDomEvent = (overlay: any, eventType: string, _e?: Event) => {
  const events = overlay?.events;
  if (Array.isArray(events)) {
    for (const ev of events) {
      if (ev?.eventType === eventType && Array.isArray(ev.actions)) {
        void executeEventActions(ev.actions, canvas, { currentElementId: overlay.id });
      }
    }
  }
  if (eventType === 'click' && overlay?.linkData?.url) {
    handleLinkClick(overlay.linkData);
  }
};

/** 2026-09-16 chenweihua：执行 BC 上 mounted 类事件（DOM 无 Fabric 载入钩子） */
const runBcMountedEvents = (nodes: PreviewSceneNode[]) => {
  for (const n of nodes) {
    if (n.kind !== 'bc') continue;
    const events = n.overlay?.events;
    if (!Array.isArray(events)) continue;
    for (const ev of events) {
      if (ev?.eventType === 'mounted' && Array.isArray(ev.actions)) {
        void executeEventActions(ev.actions, canvas, { currentElementId: n.overlay.id });
      }
    }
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
};

/** 2026-09-15 chenweihua：延迟自动加载菜单，卸载时清 timer */
const scheduleAutoLoadFirstMenu = () => {
  if (menuAutoLoadTimer) clearTimeout(menuAutoLoadTimer);
  menuAutoLoadTimer = setTimeout(() => {
    menuAutoLoadTimer = null;
    autoLoadFirstMenuItem();
  }, 100);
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

// 2026-09-15 chenweihua：BC Overlay 统一走 buildOverlaysFromTemplateObjects，消灭 Fabric/DOM 双构建器

/** 2026-09-15 chenweihua：Preview → Body 的 DTO 适配 */
const toBodyOverlay = (container: BusinessContainerOverlay) =>
  toBusinessOverlayBodyDto(container as any, {
    businessConfig: container.businessConfig,
    titleConfig: container.titleConfig
  });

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
    transformOrigin: 'top center',
    background: pageBackground.value || 'transparent'
  };
  // 2026-09-16 chenweihua：工作区描边改由 Fabric 绘制，禁止 CSS border（会比编辑器粗一圈）
  return style;
});

const initCanvas = async () => {
  await nextTick();

  // 先只要内容区；是否挂 canvas 等拿到 JSON 再定（纯 BC 走 DOM，有装饰才挂 Fabric）
  if (!contentRef.value) return;

  // 20260109-新增：优先从后端获取数据
  let templateData: any = null;

  // 2026-09-15 chenweihua：可选本地交接（版本预览等）；缺失不报错，按 URL id 拉永久存稿
  const snapshotKey = route.query.snapshotKey as string;
  if (snapshotKey) {
    try {
      const parsed = readPreviewHandoff(snapshotKey);
      clearPreviewHandoff(snapshotKey);
      if (parsed?.templateData) {
        templateData = parsed.templateData;
        if (parsed.display === 'autoScale') {
          templateData.previewDisplayMode = 'autoScale';
        }
      }
    } catch (e) {
      console.warn('[Preview] 本地交接解析失败，将按页面 id 加载存稿:', e);
    }
  }

  // 从 URL 获取参数（优先 path /design/preview/:id，其次 ?id=）
  const previewId = ((route.params.id as string) || (route.query.id as string) || '').trim();
  const templateId = route.query.templateId as string; // 用户模板ID
  // URL 参数优先；无 path/query id 时再走快照
  const displayParam = (route.query.display as string) === 'autoScale' ? 'autoScale' : 'original';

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
  // 20260109-新增：优先处理用户模板，通过templateId从后端获取
  if (!templateData && templateId) {
    try {
      const response = await getUserTemplateDetail(templateId);
      if (isBizSuccess(response) && response.data) {
        const fullTemplate = response.data;
        templateData = fullTemplate.data ? JSON.parse(fullTemplate.data) : null;
        // 优先采用 URL 中的 display

        if (templateData) templateData.previewDisplayMode = displayParam;
      }
    } catch (e) {
      console.error('[Preview] 获取用户模板失败:', e);
    }
  }

  // 如果没有用户模板尝试从设计模板数据获取
  if (!templateData && previewId) {
    try {
      // 刚点预览写入的新鲜缓存优先（90s 内）；过期则用库表，避免旧缓存盖最新稿
      const freshCache = readFreshSavedPreviewCache(previewId);
      const cached = freshCache || readSavedPreviewCache(previewId);
      const pageResponse = await getDesignPage(previewId);

      if (pageResponse && isBizSuccess(pageResponse) && pageResponse.data) {
        const page = pageResponse.data;
        const fromServer = designPageRecordToTemplateData(page, displayParam);
        if (freshCache?.objects?.length) {
          templateData = {
            ...freshCache,
            previewDisplayMode: displayParam === 'autoScale' ? 'autoScale' : freshCache.previewDisplayMode
          };
        } else {
          templateData = fromServer;
          writeSavedPreviewCache(previewId, templateData);
        }
      } else if (cached?.objects?.length) {
        console.warn('[Preview] 存稿接口失败，使用本机缓存');
        templateData = {
          ...cached,
          previewDisplayMode: displayParam === 'autoScale' ? 'autoScale' : cached.previewDisplayMode
        };
      } else {
        const response = await getDesignData();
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
          buildTemplateIndex(templates);
          let targetTemplate = previewId ? templateCache.get(previewId) : null;
          if (!targetTemplate && templates.length > 0) {
            targetTemplate = templates[0];
          }
          if (targetTemplate) {
            templateData = designPageRecordToTemplateData(targetTemplate, displayParam);
            writeSavedPreviewCache(String(targetTemplate.id || previewId), templateData);
          }
        } else {
          console.warn('[Preview] 后端未返回数据');
        }
      }
    } catch (e) {
      console.error('[Preview] 从后端加载失败:', e);
      const cached = readSavedPreviewCache(previewId);
      if (cached) templateData = cached;
    }
  }

  if (!templateData) {
    // 没有版据显示空页面
    return;
  }

  try {
    // 2026-09-15 chenweihua：页尺寸/工作区原点统一解析（DOM / Fabric 共用）
    const layout = resolvePageLayoutFromObjects(
      templateData.objects,
      templateData.width || 800,
      templateData.height || 600
    );
    const templateWidth = layout.templateWidth;
    const templateHeight = layout.templateHeight;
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
      }
    }

    // 2026-09-15 chenweihua：与编辑器同构——有装饰则 Fabric 画形状/图/组，BC 内容仍 DOM Overlay
    // 仅纯业务容器页走全程 DOM（无形状时）
    pageBackground.value = resolveWorkspaceBackground(
      templateData.objects,
      templateData.background && templateData.background !== 'rgba(255,255,255,0)'
        ? String(templateData.background)
        : '#ffffff'
    );

    const scene = buildPreviewSceneNodes(templateData.objects);
    const decorativeRaw = filterDecorativePreviewObjects(templateData.objects);
    const objectsRaw = templateData.objects as any[] | undefined;
    const workSpaceObj = objectsRaw?.find(o => o && o.id === WorkSpaceDrawType);
    // 2026-09-16 chenweihua：工作区描边 / 非纯色底 / BC 描边阴影 / 装饰 任一需要则走 Fabric 同构
    const needFabricForStroke = workspaceHasVisibleStroke(workSpaceObj);
    const needFabricForFill = workspaceNeedsFabricFill(workSpaceObj);
    const needFabricForBcChrome = pageNeedsFabricForBcChrome(objectsRaw);
    const bcOnly = decorativeRaw.length === 0 && !needFabricForStroke && !needFabricForFill && !needFabricForBcChrome;

    if (bcOnly) {
      fabricPreviewEnabled.value = false;
      previewRenderMode.value = 'dom';
      previewNodes.value = scene.nodes;
      const pageEvents = templateData.pageEvents;
      if (pageEvents && pageEvents.length > 0) {
        pageEventCleanup = bindPageEvents(pageEvents, null);
      }
      scheduleAutoLoadFirstMenu();
      runBcMountedEvents(previewNodes.value);
      return;
    }

    // —— 编辑器同构：工作区+装饰+BC描边阴影走 Fabric；BC 内容挂 DOM Overlay ——
    previewRenderMode.value = 'parity';
    fabricPreviewEnabled.value = true;
    previewNodes.value = scene.nodes.filter(n => n.kind === 'bc');

    await nextTick();
    if (!canvasRef.value) {
      console.error('[Preview] Fabric canvas 未挂载；回退 BC DOM');
      previewNodes.value = scene.nodes.filter(n => n.kind === 'bc');
      scheduleAutoLoadFirstMenu();
      return;
    }

    await import('@/extension/index');
    const fabricMod = await import('fabric');
    const { Canvas, Textbox, util } = fabricMod as any;
    Object.assign(Textbox.ownDefaults, { breakWords: true });

    // 画布外扩半描边，避免 Fabric 居中描边外侧被裁掉（编辑器大画布能看见完整描边）
    const strokePad = needFabricForStroke ? Math.max(0, Math.ceil(Number(workSpaceObj.strokeWidth) / 2)) : 0;
    const canvasW = templateWidth + strokePad * 2;
    const canvasH = templateHeight + strokePad * 2;
    if (strokePad > 0) {
      pageSize.value = { width: canvasW, height: canvasH };
    }

    canvas = new Canvas(canvasRef.value, {
      width: canvasW,
      height: canvasH,
      selection: false,
      renderOnAddRemove: false,
      hoverCursor: 'default',
      defaultCursor: 'default',
      skipTargetFind: false,
      enableRetinaScaling: true,
      imageSmoothingEnabled: true,
      preserveObjectStacking: true,
      stopContextMenu: true,
      fireRightClick: false,
      fireMiddleClick: false,
      controlsAboveOverlay: false
    });

    // 工作区 Rect 已画填充时 canvas 底透明，避免与编辑器双层叠色偏差
    const wsPrepared = prepareWorkspaceObjectForEnliven(workSpaceObj);
    canvas.backgroundColor = wsPrepared ? 'transparent' : pageBackground.value;

    try {
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        await document.fonts.ready;
      }
    } catch {
      /* ignore */
    }

    // 工作区相对 (pad,pad)；装饰/BC 描边按 objects 序准备
    if (wsPrepared) {
      wsPrepared.left = strokePad;
      wsPrepared.top = strokePad;
    }
    const preparedStack = prepareFabricBottomObjectsInOrder(objectsRaw, layout.workSpaceLeft, layout.workSpaceTop).map(
      (o: any) => ({
        ...o,
        left: (Number(o.left) || 0) + strokePad,
        top: (Number(o.top) || 0) + strokePad
      })
    );
    const prepared = wsPrepared ? [wsPrepared, ...preparedStack] : preparedStack;
    const objects = (await util.enlivenObjects(prepared)) as any[];

    for (let idx = 0; idx < objects.length; idx++) {
      const obj = objects[idx];
      const originalData = prepared[idx];
      if (originalData?.id) obj.set('id', originalData.id);
      if (originalData?.name) obj.set('name', originalData.name);
      const isWorkspace = originalData?.id === WorkSpaceDrawType;
      const hasEvents = !isWorkspace && originalData?.events && originalData.events.length > 0;
      const linkData = isWorkspace ? null : originalData?.linkData || (obj as any).linkData;
      obj.set({
        selectable: false,
        evented: Boolean(hasEvents || (linkData && linkData.url)),
        hasControls: false,
        hasBorders: false,
        hoverCursor: hasEvents || (linkData && linkData.url) ? 'pointer' : 'default'
      });
    }

    if (objects.length > 0) {
      canvas.add(...objects);
      const wsFabric = objects.find((o: any) => o.id === WorkSpaceDrawType);
      if (wsFabric && typeof canvas.sendObjectToBack === 'function') {
        canvas.sendObjectToBack(wsFabric);
      }
    }

    // BC Overlay 几何相对工作区；画布加了 strokePad 时同步平移
    if (strokePad > 0) {
      for (const node of previewNodes.value) {
        if (node.kind !== 'bc' || !node.overlay?.style) continue;
        const st = node.overlay.style as Record<string, string>;
        const left = Number.parseFloat(String(st.left || '0')) || 0;
        const top = Number.parseFloat(String(st.top || '0')) || 0;
        st.left = `${left + strokePad}px`;
        st.top = `${top + strokePad}px`;
      }
    }

    requestAnimationFrame(() => {
      for (let idx = 0; idx < objects.length; idx++) {
        const obj = objects[idx];
        const originalData = prepared[idx];
        if (originalData?.id === WorkSpaceDrawType) continue;
        const elementEvents = originalData?.events || (obj as any).events;
        if (elementEvents && elementEvents.length > 0) {
          bindElementEvents(obj, elementEvents, canvas);
        }
        const linkData = originalData?.linkData || (obj as any).linkData;
        if (linkData && linkData.url) {
          canvas!.on('mouse:up', (opt: any) => {
            if (opt.target && opt.target.id === obj.id) handleLinkClick(linkData);
          });
        }
      }
    });

    canvas.requestRenderAll();
    scheduleAutoLoadFirstMenu();
    runBcMountedEvents(previewNodes.value);

    const pageEvents = templateData.pageEvents;
    if (pageEvents && pageEvents.length > 0) {
      pageEventCleanup = bindPageEvents(pageEvents, canvas);
    }
  } catch (error) {
    console.error('Failed to load preview:', error);
  }
};

onMounted(() => {
  // 2026-09-15 chenweihua：纯 BC 全程 DOM；有装饰则 Fabric 同构
  initCanvas();
});

onUnmounted(() => {
  if (menuAutoLoadTimer) {
    clearTimeout(menuAutoLoadTimer);
    menuAutoLoadTimer = null;
  }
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
          <!-- 有装饰：底层 Fabric 与编辑器同像素；上层仅 BC Overlay -->
          <canvas v-if="fabricPreviewEnabled" ref="canvasRef" class="preview-fabric-fallback"></canvas>
          <!-- 纯 BC 时可含 DomPrimitive；parity 模式 previewNodes 仅 bc -->
          <template v-for="node in previewNodes" :key="node.key">
            <DomPrimitiveItem v-if="node.kind === 'prim'" :item="node.item" />

            <div
              v-else-if="node.kind === 'bc'"
              class="business-container-overlay"
              :class="{
                'menu-container': node.overlay.contentType === 'menu',
                'has-title-bar': node.overlay.titleBar?.enabled && node.overlay.titleBar?.height > 0
              }"
              :style="node.overlay.style"
              @click="handleBcOverlayDomEvent(node.overlay, 'click', $event)"
              @dblclick="handleBcOverlayDomEvent(node.overlay, 'dblclick', $event)"
              @mouseenter="handleBcOverlayDomEvent(node.overlay, 'mouseenter', $event)"
              @mouseleave="handleBcOverlayDomEvent(node.overlay, 'mouseleave', $event)"
              @mousedown="handleBcOverlayDomEvent(node.overlay, 'mousedown', $event)"
              @mouseup="handleBcOverlayDomEvent(node.overlay, 'mouseup', $event)"
              @contextmenu.prevent="handleBcOverlayDomEvent(node.overlay, 'contextmenu', $event)"
            >
              <BcTitleShield
                v-if="node.overlay.titleBar"
                :meta="{
                  ...node.overlay.titleBar,
                  titleHeight: node.overlay.titleBar.height
                }"
              />

              <IframeContainer
                v-if="node.overlay.iframeUrl"
                :url="node.overlay.iframeUrl"
                :width="node.overlay.style.width"
                :height="node.overlay.style.height"
              />
              <IframeContainer
                v-else-if="node.overlay.contentType === 'page' && node.overlay.url"
                :url="node.overlay.url"
                :width="node.overlay.style.width"
                :height="node.overlay.style.height"
              />
              <BusinessOverlayBody
                v-else
                :overlay="toBodyOverlay(node.overlay as any)"
                :interactive="true"
                :show-editor-mask="false"
                @menu-click="menu => handleMenuClick(menu, node.overlay.menuConfig)"
                @menu-loaded="menus => handleMenuLoaded(menus, node.overlay.menuConfig)"
              />

              <div
                v-if="
                  node.overlay.titleBar?.enabled && node.overlay.titleBar?.moreEnabled && node.overlay.titleBar?.moreUrl
                "
                class="more-button-overlay"
                :style="node.overlay.moreButtonStyle"
                role="button"
                tabindex="0"
                @click.stop="handleMoreClick(node.overlay as any)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              ></div>
            </div>
          </template>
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
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <div class="modal-content" :style="modalStyle" @click.stop>
        <div class="modal-header">
          <span
            class="modal-close"
            role="button"
            tabindex="0"
            @click="closeModal"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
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

  // 2026-09-15 chenweihua：装饰 Fabric 层在 BC Overlay 之下
  .preview-fabric-fallback {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 0;
    pointer-events: auto;
  }
}

// 业务容器覆盖层（z-index 由 scene 注入，压过底层 Fabric）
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

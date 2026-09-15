/**
 * 2026-09-15 chenweihua：从页面 JSON 直接构建业务容器 Overlay（不启 Fabric Canvas）
 * 硬约束：与编辑器可编辑内容 100% 对齐；几何走 computeOverlayStyle
 */
import { WorkSpaceCommonType, WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { defaultBanShiTongConfig } from '@/views/design/types/businessContainer';
import { FULL_BUSINESS_CONFIG_TYPES } from './contentTypeSets';
import { computeOverlayStyle, getTitleShieldMeta } from './computeOverlayStyle';

function safeClone<T>(value: T): T {
  if (value == null) return value;
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch {
    return value;
  }
}

function isBusinessContainerType(type: unknown, name?: unknown): boolean {
  const t = String(type || '').toLowerCase();
  if (t === 'businesscontainer') return true;
  const n = String(name || '');
  return n === 'BusinessContainer';
}

function borderRadiusCss(borderRadius: any): string | undefined {
  if (!borderRadius || typeof borderRadius !== 'object') return undefined;
  const br = borderRadius as {
    topLeft?: number;
    topRight?: number;
    bottomLeft?: number;
    bottomRight?: number;
  };
  return `${br.topLeft ?? 0}px ${br.topRight ?? 0}px ${br.bottomRight ?? 0}px ${br.bottomLeft ?? 0}px`;
}

/** 办事通配置深合并（与现网 Preview.createBusinessContainerOverlay 对齐） */
function mergeBanShiTongConfig(raw: any) {
  const src = raw || {};
  return {
    ...defaultBanShiTongConfig,
    ...src,
    heroBackground: {
      ...defaultBanShiTongConfig.heroBackground,
      ...(src.heroBackground || {}),
      customColors: {
        ...defaultBanShiTongConfig.heroBackground.customColors,
        ...(src.heroBackground?.customColors || {})
      }
    },
    themeCategory: {
      ...defaultBanShiTongConfig.themeCategory,
      ...(src.themeCategory || {}),
      appIds: Array.isArray(src.themeCategory?.appIds)
        ? [...src.themeCategory.appIds]
        : [...defaultBanShiTongConfig.themeCategory.appIds]
    },
    hotMatters: {
      ...defaultBanShiTongConfig.hotMatters,
      ...(src.hotMatters || {}),
      appIds: Array.isArray(src.hotMatters?.appIds)
        ? [...src.hotMatters.appIds]
        : [...defaultBanShiTongConfig.hotMatters.appIds]
    },
    integrated: {
      ...defaultBanShiTongConfig.integrated,
      ...(src.integrated || {}),
      appIds: Array.isArray(src.integrated?.appIds)
        ? [...src.integrated.appIds]
        : [...defaultBanShiTongConfig.integrated.appIds]
    },
    hotAppIds: Array.isArray(src.hotAppIds) ? [...src.hotAppIds] : [...defaultBanShiTongConfig.hotAppIds],
    hotMattersMoreText: src.hotMattersMoreText ?? defaultBanShiTongConfig.hotMattersMoreText,
    hotMattersMoreColor: src.hotMattersMoreColor || defaultBanShiTongConfig.hotMattersMoreColor,
    hotMattersMoreUrl: src.hotMattersMoreUrl ?? defaultBanShiTongConfig.hotMattersMoreUrl,
    contentBackground: src.contentBackground || defaultBanShiTongConfig.contentBackground,
    showFooter: typeof src.showFooter === 'boolean' ? src.showFooter : defaultBanShiTongConfig.showFooter,
    sloganColor: src.sloganColor || defaultBanShiTongConfig.sloganColor,
    introColor: src.introColor || defaultBanShiTongConfig.introColor,
    searchPlaceholder: src.searchPlaceholder || defaultBanShiTongConfig.searchPlaceholder,
    searchInputColor: src.searchInputColor || defaultBanShiTongConfig.searchInputColor,
    searchPlaceholderColor: src.searchPlaceholderColor || defaultBanShiTongConfig.searchPlaceholderColor,
    hotTagsLabel: src.hotTagsLabel ?? defaultBanShiTongConfig.hotTagsLabel,
    hotTagsLabelColor: src.hotTagsLabelColor || defaultBanShiTongConfig.hotTagsLabelColor,
    hotTagColor: src.hotTagColor || defaultBanShiTongConfig.hotTagColor,
    progressQueryLabelColor: src.progressQueryLabelColor || defaultBanShiTongConfig.progressQueryLabelColor,
    progressQueryPlaceholderColor:
      src.progressQueryPlaceholderColor || defaultBanShiTongConfig.progressQueryPlaceholderColor,
    footer: {
      ...defaultBanShiTongConfig.footer,
      ...(src.footer || {}),
      quickLinks:
        Array.isArray(src.footer?.quickLinks) && src.footer.quickLinks.length
          ? src.footer.quickLinks.map((l: any) => ({ ...l }))
          : defaultBanShiTongConfig.footer.quickLinks.map(l => ({ ...l })),
      supportLinks:
        Array.isArray(src.footer?.supportLinks) && src.footer.supportLinks.length
          ? src.footer.supportLinks.map((l: any) => ({ ...l }))
          : defaultBanShiTongConfig.footer.supportLinks.map(l => ({ ...l }))
    },
    dynamicStats:
      Array.isArray(src.dynamicStats) && src.dynamicStats.length
        ? src.dynamicStats.map((s: any) => ({ ...s }))
        : defaultBanShiTongConfig.dynamicStats.map(s => ({ ...s }))
  };
}

/**
 * 单条序列化 BusinessContainer → Preview overlay DTO
 * visible===false 的跳过（与编辑器 updateOverlays 一致）
 */
export function buildOneOverlayFromSerialized(
  rawObj: any,
  containerId: string,
  workSpaceLeft: number,
  workSpaceTop: number
): Record<string, any> | null {
  if (!rawObj || rawObj.visible === false) return null;
  if (!isBusinessContainerType(rawObj.type, rawObj.name)) return null;

  const containerData = rawObj.businessContainerData;
  const businessConfig = containerData?.businessConfig;
  if (!businessConfig) return null;

  const contentType = businessConfig.contentType || 'page';
  let url = '';
  let placeholder = '';
  let carouselImages: { id: any; url: string }[] = [];
  let carouselConfigFinal: any;
  let appConfig: any;
  let folderConfig: any;
  let layoutContainerConfig: any;
  let banShiTongConfig: any;
  let articleListConfig: any;
  let searchConfig: any;
  let menuConfig: any;

  switch (contentType) {
    case 'page': {
      const pageConfig = businessConfig.pageConfig?.primary;
      if (pageConfig?.url) {
        url = pageConfig.url;
        if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      } else {
        placeholder = '未配置 URL';
      }
      break;
    }
    case 'carousel': {
      const carouselConfigData = businessConfig.carouselConfig;
      if (carouselConfigData?.images?.length > 0) {
        carouselImages = carouselConfigData.images
          .map((img: any) => ({ id: img.id, url: img.url }))
          .filter((img: any) => img.url);
        carouselConfigFinal = safeClone(carouselConfigData);
      }
      if (carouselImages.length === 0) placeholder = '请配置轮播图';
      break;
    }
    case 'menu': {
      if (businessConfig.menuConfig) menuConfig = safeClone(businessConfig.menuConfig);
      else placeholder = '请配置菜单';
      break;
    }
    case 'app': {
      if (businessConfig.appConfig?.customApps?.length > 0) {
        appConfig = safeClone(businessConfig.appConfig);
      } else placeholder = '请配置应用';
      break;
    }
    case 'folder': {
      const fc = businessConfig.folderConfig;
      if (fc && (fc.localFolders?.length > 0 || fc.folderIds?.length > 0)) {
        folderConfig = safeClone(fc);
      } else placeholder = '请配置文件夹';
      break;
    }
    case 'layoutContainer': {
      layoutContainerConfig = safeClone(businessConfig.layoutContainerConfig || {});
      if (!businessConfig.layoutContainerConfig?.menuId) placeholder = '请绑定菜单来源';
      break;
    }
    case 'banShiTong': {
      banShiTongConfig = mergeBanShiTongConfig(businessConfig.banShiTongConfig);
      break;
    }
    case 'articleList': {
      articleListConfig = safeClone(businessConfig.articleListConfig || {});
      break;
    }
    case 'search': {
      if (businessConfig.searchConfig) searchConfig = safeClone(businessConfig.searchConfig);
      else placeholder = '请配置搜索';
      break;
    }
    default:
      break;
  }

  const titleMeta = getTitleShieldMeta(containerData?.titleConfig);
  const style = computeOverlayStyle(rawObj, {
    workSpaceLeft,
    workSpaceTop,
    borderRadius: borderRadiusCss(containerData?.borderRadius),
    pointerEvents: 'auto'
  });

  return {
    id: containerId,
    contentType,
    businessConfig: safeClone(businessConfig),
    titleConfig: safeClone(containerData?.titleConfig),
    url,
    placeholder,
    carouselImages,
    carouselConfig: carouselConfigFinal,
    appConfig,
    folderConfig,
    layoutContainerConfig,
    banShiTongConfig,
    articleListConfig,
    searchConfig,
    menuConfig,
    // 首页面板等：整包 businessConfig 留给 toBusinessOverlayBodyDto
    config: FULL_BUSINESS_CONFIG_TYPES.has(contentType) ? safeClone(businessConfig) : undefined,
    currentIndex: 0,
    style,
    titleBar: {
      enabled: titleMeta.titleHeight > 0,
      height: titleMeta.titleHeight,
      titleText: titleMeta.titleText,
      titleBg: titleMeta.titleBg,
      titleColor: titleMeta.titleColor,
      titleFontSize: titleMeta.titleFontSize,
      moreEnabled: titleMeta.moreEnabled,
      moreText: titleMeta.moreText,
      moreTextColor: titleMeta.moreTextColor,
      moreUrl: titleMeta.moreUrl,
      moreOpenMode: titleMeta.moreOpenMode,
      modalSize: titleMeta.modalSize
    },
    moreButtonStyle: {
      position: 'absolute',
      right: '8px',
      top: titleMeta.titleHeight > 0 ? `${-titleMeta.titleHeight}px` : '5px',
      height: titleMeta.titleHeight > 0 ? `${titleMeta.titleHeight}px` : '30px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-end',
      paddingRight: '4px',
      boxSizing: 'border-box',
      color: titleMeta.moreTextColor,
      fontSize: '12px',
      zIndex: '4'
    }
  };
}

export type PageLayoutFromObjects = {
  templateWidth: number;
  templateHeight: number;
  workSpaceLeft: number;
  workSpaceTop: number;
  workSpaceBorder: { stroke: string; strokeWidth: number } | null;
};

/**
 * 从 objects 解析页宽高与工作区原点（不依赖 Canvas）
 */
export function resolvePageLayoutFromObjects(
  objects: any[] | undefined,
  fallbackWidth = 800,
  fallbackHeight = 600
): PageLayoutFromObjects {
  let templateWidth = fallbackWidth;
  let templateHeight = fallbackHeight;
  let workSpaceLeft = 0;
  let workSpaceTop = 0;
  let workSpaceBorder: PageLayoutFromObjects['workSpaceBorder'] = null;

  const list = Array.isArray(objects) ? objects : [];
  const workSpaceObj = list.find(o => o && o.id === WorkSpaceDrawType);
  if (workSpaceObj) {
    const w = Number(workSpaceObj.width);
    const h = Number(workSpaceObj.height);
    if (w > 0) templateWidth = w;
    if (h > 0) templateHeight = h;
    workSpaceLeft = Number(workSpaceObj.left) || 0;
    workSpaceTop = Number(workSpaceObj.top) || 0;
    if (workSpaceObj.strokeWidth && workSpaceObj.stroke) {
      workSpaceBorder = {
        stroke: workSpaceObj.stroke,
        strokeWidth: workSpaceObj.strokeWidth
      };
    }
  }

  return { templateWidth, templateHeight, workSpaceLeft, workSpaceTop, workSpaceBorder };
}

/**
 * 过滤页面 JSON 中全部 BusinessContainer → Overlay 列表
 */
export function buildOverlaysFromTemplateObjects(objects: any[] | undefined): Record<string, any>[] {
  const list = Array.isArray(objects) ? objects : [];
  const { workSpaceLeft, workSpaceTop } = resolvePageLayoutFromObjects(list);
  const overlays: Record<string, any>[] = [];
  let index = 0;

  for (const raw of list) {
    if (!isBusinessContainerType(raw?.type, raw?.name)) continue;
    index++;
    const overlay = buildOneOverlayFromSerialized(raw, `bc_index_${index}`, workSpaceLeft, workSpaceTop);
    if (overlay) overlays.push(overlay);
  }

  return overlays;
}

/**
 * 2026-09-15 chenweihua：页内是否存在「非业务容器」的可见对象
 * 意图：文字/图/形状/线/条码/二维码/组等只能靠 Fabric 画；有则需局部 Canvas
 */
export function pageNeedsFabricPreview(objects: any[] | undefined): boolean {
  return filterDecorativePreviewObjects(objects).length > 0;
}

/**
 * 2026-09-15 chenweihua：筛出预览 Canvas 只需的装饰对象（排除工作区 + BC）
 * 性能：混合页只 enliven 这些，BC 仍走 DOM Overlay
 */
export function filterDecorativePreviewObjects(objects: any[] | undefined): any[] {
  if (!Array.isArray(objects) || objects.length === 0) return [];
  const out: any[] = [];
  for (const o of objects) {
    if (!o || o.visible === false) continue;
    if (o.id && WorkSpaceCommonType.includes(o.id)) continue;
    if (isBusinessContainerType(o.type, o.name)) continue;
    out.push(o);
  }
  return out;
}

/**
 * 装饰对象入 Canvas 前：深拷贝并减掉工作区原点，避免再挂 WorkSpace 占位
 */
export function prepareDecorativeObjectsForEnliven(
  decorativeObjects: any[],
  workSpaceLeft: number,
  workSpaceTop: number
): any[] {
  return decorativeObjects.map(raw => {
    const clone = safeClone(raw) || {};
    clone.left = (Number(clone.left) || 0) - workSpaceLeft;
    clone.top = (Number(clone.top) || 0) - workSpaceTop;
    return clone;
  });
}

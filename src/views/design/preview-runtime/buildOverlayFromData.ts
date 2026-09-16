/**
 * 2026-09-15 chenweihua：从页面 JSON 直接构建业务容器 Overlay（不启 Fabric Canvas）
 * 硬约束：与编辑器可编辑内容 100% 对齐；几何走 computeOverlayStyle
 */
import { WorkSpaceCommonType, WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { defaultBanShiTongConfig } from '@/views/design/types/businessContainer';
import { isPersistedGridLine } from '@/views/design/utils/gridLineFilter';
import { FULL_BUSINESS_CONFIG_TYPES } from './contentTypeSets';
import { type AffineMatrix, localAffineMatrix, multiplyAffine } from './computePrimitiveStyle';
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

function isGroupType(raw: any): boolean {
  const t = String(raw?.type || '').toLowerCase();
  return t === 'group' || t === 'activeselection';
}

const IDENTITY: AffineMatrix = [1, 0, 0, 1, 0, 0];

/** 可见描边（与编辑器 Fabric 居中描边同判定） */
export function objectHasVisibleStroke(obj: any | undefined): boolean {
  if (!obj) return false;
  const sw = Number(obj.strokeWidth);
  const stroke = obj.stroke;
  return Number.isFinite(sw) && sw > 0 && Boolean(stroke) && stroke !== 'transparent';
}

/** 可见阴影 */
export function objectHasVisibleShadow(obj: any | undefined): boolean {
  if (!obj?.shadow) return false;
  const s = obj.shadow;
  if (typeof s === 'string') return s.length > 0 && s !== 'null';
  if (typeof s === 'object') {
    const blur = Number(s.blur) || 0;
    const ox = Number(s.offsetX) || 0;
    const oy = Number(s.offsetY) || 0;
    return Boolean(s.color) && (blur > 0 || ox !== 0 || oy !== 0);
  }
  return false;
}

/**
 * 2026-09-16 chenweihua：BC 描边/阴影在编辑器由 Fabric Rect 画，预览须同构入 Canvas
 */
export function businessContainerNeedsFabricChrome(obj: any | undefined): boolean {
  if (!obj || !isBusinessContainerType(obj.type, obj.name)) return false;
  if (obj.visible === false) return false;
  return objectHasVisibleStroke(obj) || objectHasVisibleShadow(obj);
}

/** 任意 BC（含组内）需要 Fabric 描边/阴影层 */
export function pageNeedsFabricForBcChrome(objects: any[] | undefined): boolean {
  if (!Array.isArray(objects)) return false;
  const walk = (list: any[]): boolean => {
    for (const o of list) {
      if (!o || o.visible === false) continue;
      if (businessContainerNeedsFabricChrome(o)) return true;
      if (isGroupType(o) && Array.isArray(o.objects) && walk(o.objects)) return true;
    }
    return false;
  };
  return walk(objects);
}

/**
 * 组内 BC：世界矩阵 → CSS（与编辑器 calcTransformMatrix + translate(-50%,-50%) 对齐前的矩阵路径）
 * localAffineMatrix 已含 origin 偏移，不再二次 translate(-50%)
 */
function styleFromWorldMatrix(
  raw: any,
  world: AffineMatrix,
  workSpaceLeft: number,
  workSpaceTop: number,
  borderRadius?: string
): Record<string, string> {
  const width = Math.abs(Number(raw.width) || 0);
  const height = Math.abs(Number(raw.height) || 0);
  const [a, b, c, d, e, f] = world;
  const style: Record<string, string> = {
    position: 'absolute',
    left: '0px',
    top: '0px',
    width: `${width}px`,
    height: `${height}px`,
    transformOrigin: '0 0',
    transform: `matrix(${a}, ${b}, ${c}, ${d}, ${e - workSpaceLeft}, ${f - workSpaceTop})`,
    pointerEvents: 'auto'
  };
  if (borderRadius) {
    style.borderRadius = borderRadius;
    style.overflow = 'visible';
  }
  // 2026-09-16 chenweihua：编辑器 Overlay 不跟 Fabric opacity，内容透明度与编辑一致
  return style;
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
 * worldMatrix：组内 BC 传入合成世界矩阵；顶层不传
 */
export function buildOneOverlayFromSerialized(
  rawObj: any,
  containerId: string,
  workSpaceLeft: number,
  workSpaceTop: number,
  worldMatrix?: AffineMatrix | null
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
  const brCss = borderRadiusCss(containerData?.borderRadius);
  // 2026-09-16 chenweihua：组内用世界矩阵；顶层用 center-origin。Overlay 不跟 opacity（与编辑器 HTML 层一致）
  let style: Record<string, string>;
  if (worldMatrix) {
    style = styleFromWorldMatrix(rawObj, worldMatrix, workSpaceLeft, workSpaceTop, brCss);
  } else {
    style = computeOverlayStyle(rawObj, {
      workSpaceLeft,
      workSpaceTop,
      borderRadius: brCss,
      pointerEvents: 'auto'
    });
    delete style.opacity;
  }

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
      iconSrc: titleMeta.iconSrc,
      moreEnabled: titleMeta.moreEnabled,
      moreText: titleMeta.moreText,
      moreTextColor: titleMeta.moreTextColor,
      moreFontSize: titleMeta.moreFontSize,
      moreIconSrc: titleMeta.moreIconSrc,
      moreUrl: titleMeta.moreUrl,
      moreOpenMode: titleMeta.moreOpenMode,
      modalSize: titleMeta.modalSize,
      shieldStyle: titleMeta.shieldStyle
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
    },
    // 2026-09-16 chenweihua：透传元素事件/链接，供预览 Overlay DOM 绑定（Fabric chrome 在 Overlay 下收不到点击）
    events: Array.isArray(rawObj.events) ? safeClone(rawObj.events) : undefined,
    linkData: rawObj.linkData ? safeClone(rawObj.linkData) : undefined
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
 * 2026-09-16 chenweihua：收集序列化树中全部 BC（含 Group 内），几何与编辑器 collectBusinessContainers 对齐
 */
function collectSerializedBusinessContainers(
  list: any[],
  workSpaceLeft: number,
  workSpaceTop: number,
  parentWorld: AffineMatrix,
  overlays: Record<string, any>[],
  indexRef: { n: number }
) {
  for (const raw of list) {
    if (!raw || raw.visible === false) continue;
    if (raw.id && WorkSpaceCommonType.includes(raw.id)) continue;

    const selfLocal = localAffineMatrix(raw);
    const world = multiplyAffine(parentWorld, selfLocal);

    if (isBusinessContainerType(raw.type, raw.name)) {
      indexRef.n++;
      // 顶层 parent=I 时走 center-origin；组内传世界矩阵
      const matrixArg = parentWorld === IDENTITY ? null : world;
      const overlay = buildOneOverlayFromSerialized(
        raw,
        `bc_index_${indexRef.n}`,
        workSpaceLeft,
        workSpaceTop,
        matrixArg
      );
      if (overlay) overlays.push(overlay);
      continue;
    }

    if (isGroupType(raw) && Array.isArray(raw.objects)) {
      collectSerializedBusinessContainers(raw.objects, workSpaceLeft, workSpaceTop, world, overlays, indexRef);
    }
  }
}

/**
 * 过滤页面 JSON 中全部 BusinessContainer → Overlay 列表（含组内）
 */
export function buildOverlaysFromTemplateObjects(objects: any[] | undefined): Record<string, any>[] {
  const list = Array.isArray(objects) ? objects : [];
  const { workSpaceLeft, workSpaceTop } = resolvePageLayoutFromObjects(list);
  const overlays: Record<string, any>[] = [];
  collectSerializedBusinessContainers(list, workSpaceLeft, workSpaceTop, IDENTITY, overlays, { n: 0 });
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
    // 2026-09-16 chenweihua：参考线仅编辑辅助，预览不展示
    if (String(o.type || '').toLowerCase() === 'referenceline') continue;
    // 误入库网格 Line 不进预览
    if (isPersistedGridLine(o)) continue;
    if (isBusinessContainerType(o.type, o.name)) continue;
    out.push(o);
  }
  return out;
}

/**
 * 2026-09-16 chenweihua：工作区入预览 Fabric（保留 stroke），相对画布原点为 (0,0)
 * 不再用 CSS border，与编辑器 Fabric 描边同像素模型
 */
export function prepareWorkspaceObjectForEnliven(workSpaceObj: any | undefined): any | null {
  if (!workSpaceObj || workSpaceObj.visible === false) return null;
  const clone = safeClone(workSpaceObj) || {};
  clone.id = WorkSpaceDrawType;
  clone.left = 0;
  clone.top = 0;
  clone.selectable = false;
  clone.evented = false;
  clone.hasControls = false;
  clone.hasBorders = false;
  return clone;
}

/** 工作区是否有可见描边（纯 BC 页也要走 Fabric，避免 CSS border 变粗） */
export function workspaceHasVisibleStroke(workSpaceObj: any | undefined): boolean {
  if (!workSpaceObj) return false;
  const sw = Number(workSpaceObj.strokeWidth);
  const stroke = workSpaceObj.stroke;
  return Number.isFinite(sw) && sw > 0 && Boolean(stroke) && stroke !== 'transparent';
}

/**
 * 2026-09-16 chenweihua：工作区 fill 为 Gradient/Pattern 等对象时，CSS 字符串底无法还原，必须 Fabric
 */
export function workspaceNeedsFabricFill(workSpaceObj: any | undefined): boolean {
  if (!workSpaceObj) return false;
  const fill = workSpaceObj.fill;
  if (fill == null || fill === '') return false;
  if (typeof fill === 'string') return false;
  return typeof fill === 'object';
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

/**
 * 2026-09-16 chenweihua：按 objects 原始顺序准备 Fabric 底层（装饰 + 需描边/阴影的顶层 BC）
 * 组内 BC 随 Group enliven，不单独拆出；顶层 BC 透明底只画描边/阴影
 */
export function prepareFabricBottomObjectsInOrder(
  objects: any[] | undefined,
  workSpaceLeft: number,
  workSpaceTop: number
): any[] {
  if (!Array.isArray(objects) || objects.length === 0) return [];
  const out: any[] = [];
  for (const raw of objects) {
    if (!raw || raw.visible === false) continue;
    if (raw.id && WorkSpaceCommonType.includes(raw.id)) continue;
    if (String(raw.type || '').toLowerCase() === 'referenceline') continue;
    if (isPersistedGridLine(raw)) continue;

    if (isBusinessContainerType(raw.type, raw.name)) {
      // 无描边无阴影的顶层 BC 不必进 Fabric（内容只靠 Overlay）
      if (!businessContainerNeedsFabricChrome(raw)) continue;
      const clone = safeClone(raw) || {};
      clone.left = (Number(clone.left) || 0) - workSpaceLeft;
      clone.top = (Number(clone.top) || 0) - workSpaceTop;
      clone.fill = 'rgba(0,0,0,0)';
      clone.selectable = false;
      clone.evented = false;
      clone.hasControls = false;
      clone.hasBorders = false;
      out.push(clone);
      continue;
    }

    const clone = safeClone(raw) || {};
    clone.left = (Number(clone.left) || 0) - workSpaceLeft;
    clone.top = (Number(clone.top) || 0) - workSpaceTop;
    out.push(clone);
  }
  return out;
}

/**
 * 2026-09-15 chenweihua：把 Preview 容器 DTO 转成与编辑器 ContainerOverlay 同形，供 BusinessOverlayBody 使用
 * 硬约束：可编辑有什么，预览就必须能渲染什么
 */
import { defaultBanShiTongConfig } from '@/views/design/types/businessContainer';
import { FULL_BUSINESS_CONFIG_TYPES } from './contentTypeSets';

function safeClone<T>(value: T): T {
  if (value == null) return value;
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch {
    return value;
  }
}

/**
 * 从业务容器原始 data + 已有 preview overlay 字段，拼出 Body 所需 DTO
 */
export function toBusinessOverlayBodyDto(
  previewOverlay: Record<string, any>,
  containerData?: any
): Record<string, any> {
  const businessConfig = containerData?.businessConfig || previewOverlay.businessConfig || {};
  const contentType = previewOverlay.contentType || businessConfig.contentType || 'page';
  const titleConfig = safeClone(containerData?.titleConfig ?? previewOverlay.titleConfig);

  let config: any = previewOverlay.config;
  if (config == null) {
    if (contentType === 'carousel') config = previewOverlay.carouselConfig;
    else if (contentType === 'menu') config = previewOverlay.menuConfig;
    else if (contentType === 'app') config = previewOverlay.appConfig;
    else if (contentType === 'folder') config = previewOverlay.folderConfig;
    else if (contentType === 'layoutContainer') config = previewOverlay.layoutContainerConfig;
    else if (contentType === 'banShiTong') {
      config = previewOverlay.banShiTongConfig || defaultBanShiTongConfig;
    } else if (contentType === 'articleList') config = previewOverlay.articleListConfig;
    else if (contentType === 'search') config = previewOverlay.searchConfig;
    else if (FULL_BUSINESS_CONFIG_TYPES.has(contentType)) {
      config = safeClone(businessConfig);
    }
  }

  const titleBar = previewOverlay.titleBar || {};
  const titleHeight = previewOverlay.titleHeight ?? (titleBar.enabled && titleBar.height > 0 ? titleBar.height : 0);

  return {
    ...previewOverlay,
    type: contentType,
    config: config ?? null,
    titleConfig,
    titleHeight,
    titleBg: previewOverlay.titleBg ?? titleBar.titleBg,
    titleColor: previewOverlay.titleColor ?? titleBar.titleColor,
    titleFontSize: previewOverlay.titleFontSize ?? titleBar.titleFontSize,
    titleText: previewOverlay.titleText ?? titleBar.titleText,
    menuConfig: contentType === 'menu' ? previewOverlay.menuConfig || config : previewOverlay.menuConfig || null,
    appConfig: contentType === 'app' ? previewOverlay.appConfig || config : previewOverlay.appConfig || null,
    folderConfig:
      contentType === 'folder' ? previewOverlay.folderConfig || config : previewOverlay.folderConfig || null,
    layoutContainerConfig:
      contentType === 'layoutContainer'
        ? previewOverlay.layoutContainerConfig || config
        : previewOverlay.layoutContainerConfig || null,
    banShiTongConfig:
      contentType === 'banShiTong'
        ? previewOverlay.banShiTongConfig || config || defaultBanShiTongConfig
        : previewOverlay.banShiTongConfig || null,
    articleListConfig:
      contentType === 'articleList'
        ? previewOverlay.articleListConfig || config
        : previewOverlay.articleListConfig || null,
    searchConfig:
      contentType === 'search' ? previewOverlay.searchConfig || config : previewOverlay.searchConfig || null,
    serviceHallConfig: contentType === 'serviceHall' || contentType === 'procurement' ? config : null,
    emptyBg: previewOverlay.emptyBg || '#E8F3FF',
    url: previewOverlay.url || '',
    placeholder: previewOverlay.placeholder || '',
    style: previewOverlay.style
  };
}

/**
 * 2026-09-15 chenweihua：业务容器 Overlay 的 CSS 几何（编辑器 / Preview 共用）
 * 意图：不依赖 Fabric 包，从序列化 JSON 算出与 center-origin 对象一致的 transform
 * （BusinessContainer 默认 originX/Y=center；left/top 为中心点）
 */
export type OverlayGeometryInput = {
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  scaleX?: number;
  scaleY?: number;
  angle?: number;
  skewX?: number;
  skewY?: number;
  flipX?: boolean;
  flipY?: boolean;
  originX?: string;
  originY?: string;
  opacity?: number;
};

export type OverlayStyleOptions = {
  /** 工作区原点偏移（Preview 会把 WorkSpace 挪到 0,0） */
  workSpaceLeft?: number;
  workSpaceTop?: number;
  /** 圆角 CSS，可选 */
  borderRadius?: string;
  /** 预览可点；编辑器 Overlay 一般为 none */
  pointerEvents?: 'auto' | 'none';
};

/**
 * 生成 Overlay style。与现网 Preview qrDecompose 路径对齐：
 * translate(中心) → rotate → scale(含 flip) → skewX → translate(-50%,-50%)
 */
export function computeOverlayStyle(
  obj: OverlayGeometryInput,
  options: OverlayStyleOptions = {}
): Record<string, string> {
  const workSpaceLeft = options.workSpaceLeft || 0;
  const workSpaceTop = options.workSpaceTop || 0;
  const width = Math.abs(Number(obj.width) || 0);
  const height = Math.abs(Number(obj.height) || 0);

  const translateX = (Number(obj.left) || 0) - workSpaceLeft;
  const translateY = (Number(obj.top) || 0) - workSpaceTop;
  let scaleX = obj.scaleX == null ? 1 : Number(obj.scaleX);
  let scaleY = obj.scaleY == null ? 1 : Number(obj.scaleY);
  if (obj.flipX) scaleX = -scaleX;
  if (obj.flipY) scaleY = -scaleY;
  const angle = Number(obj.angle) || 0;
  const skewX = Number(obj.skewX) || 0;

  const skewPart = skewX ? ` skewX(${skewX}deg)` : '';
  const transformStr =
    `translate(${translateX}px, ${translateY}px) rotate(${angle}deg) ` +
    `scale(${scaleX}, ${scaleY})${skewPart} translate(-50%, -50%)`;

  const style: Record<string, string> = {
    position: 'absolute',
    left: '0px',
    top: '0px',
    width: `${width}px`,
    height: `${height}px`,
    transformOrigin: '0 0',
    transform: transformStr,
    pointerEvents: options.pointerEvents || 'auto'
  };

  if (options.borderRadius) {
    style.borderRadius = options.borderRadius;
    style.overflow = 'visible';
  }

  // 与 Fabric 对象 opacity 对齐（visible===false 已在上层跳过）
  if (obj.opacity != null && Number(obj.opacity) !== 1) {
    style.opacity = String(obj.opacity);
  }

  return style;
}

/**
 * 从 titleConfig 解析标题盾（与 BusinessContainer/index getTitleShieldMeta 对齐）
 */
export function getTitleShieldMeta(titleConfig: any): {
  titleHeight: number;
  titleBg: string;
  titleColor: string;
  titleFontSize: number;
  titleText: string;
  moreEnabled: boolean;
  moreText: string;
  moreTextColor: string;
  moreUrl: string;
  moreOpenMode: string;
  modalSize: any;
} {
  const empty = {
    titleHeight: 0,
    titleBg: '#ffffff',
    titleColor: '#333333',
    titleFontSize: 14,
    titleText: '',
    moreEnabled: false,
    moreText: '',
    moreTextColor: '#333333',
    moreUrl: '',
    moreOpenMode: 'modal',
    modalSize: {
      sizeMode: 'default',
      width: 800,
      widthUnit: 'px',
      height: 600,
      heightUnit: 'px'
    }
  };

  if (!titleConfig?.enabled) return empty;

  const titleHeight = titleConfig.height?.mode === 'default' ? 41 : Number(titleConfig.height?.value) || 41;
  const bg = titleConfig.background;
  let titleBg = '#ffffff';
  if (bg?.mode === 'hidden') titleBg = 'transparent';
  else if (bg?.mode === 'custom' && bg?.type === 'color') titleBg = bg.color || '#ffffff';

  const textStyle = titleConfig.titleText || {};
  const titleColor = textStyle.mode === 'hidden' ? 'transparent' : textStyle.color || '#333333';
  const titleFontSize = Number(textStyle.fontSize) || 14;
  const titleText = String(titleConfig.title || '我是标题');

  const moreConfig = titleConfig.more;
  const moreEnabled = Boolean(moreConfig?.enabled);
  const moreTextMode = moreConfig?.text?.mode || 'default';
  const moreText = moreTextMode === 'hidden' ? '' : moreConfig?.text?.content || '更多';
  const moreTextColor = moreConfig?.text?.color || '#333333';

  return {
    titleHeight,
    titleBg,
    titleColor,
    titleFontSize,
    titleText,
    moreEnabled,
    moreText,
    moreTextColor,
    moreUrl: moreConfig?.url || '',
    moreOpenMode: moreConfig?.openMode || 'modal',
    modalSize: moreConfig?.modalSize || empty.modalSize
  };
}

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
  const skewY = Number(obj.skewY) || 0;

  // 2026-09-16 chenweihua：补 skewY，与编辑器 / localAffineMatrix 一致
  const skewPart = (skewX ? ` skewX(${skewX}deg)` : '') + (skewY ? ` skewY(${skewY}deg)` : '');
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

/** 2026-09-16 chenweihua：标题盾 DTO，编辑器 Overlay 与预览共用，保证只读预览与编辑所见一致 */
export type TitleShieldMeta = {
  titleHeight: number;
  titleBg: string;
  titleColor: string;
  titleFontSize: number;
  titleText: string;
  iconSrc: string;
  moreEnabled: boolean;
  moreText: string;
  moreTextColor: string;
  moreFontSize: number;
  moreIconSrc: string;
  moreUrl: string;
  moreOpenMode: string;
  modalSize: any;
  /** 标题盾内联样式：底（色/渐变/图）+ 边框 + 圆角 */
  shieldStyle: Record<string, string>;
};

const GRADIENT_DIR: Record<string, string> = {
  'to-right': 'to right',
  'to-bottom': 'to bottom',
  'to-bottom-right': 'to bottom right',
  'to-bottom-left': 'to bottom left'
};

function sideBorderCss(side: any, fallback: { style: string; color: string; width: number }): string {
  if (!side?.enabled) return 'none';
  const w = Number(side.width) || fallback.width;
  const style = side.style || fallback.style;
  const color = side.color || fallback.color;
  return `${w}px ${style} ${color}`;
}

function buildTitleShieldStyle(titleConfig: any, titleHeight: number, titleBg: string): Record<string, string> {
  const style: Record<string, string> = {
    height: `${titleHeight}px`,
    top: `${-titleHeight}px`,
    background: titleBg
  };

  const bg = titleConfig?.background;
  if (bg?.mode === 'custom' && bg?.type === 'gradient') {
    const dir = GRADIENT_DIR[String(bg.gradientDirection || 'to-right')] || 'to right';
    const start = bg.gradientStart || '#ffffff';
    const end = bg.gradientEnd || '#000000';
    style.background = `linear-gradient(${dir}, ${start}, ${end})`;
  } else if (bg?.mode === 'custom' && bg?.type === 'image' && bg.image) {
    style.background = `url(${bg.image}) center / cover no-repeat`;
  }

  const border = titleConfig?.border;
  if (border?.enabled) {
    if (border.mode === 'custom') {
      const fb = { style: border.style || 'solid', color: border.color || '#BBBBBB', width: Number(border.width) || 1 };
      style.borderTop = sideBorderCss(border.top, fb);
      style.borderRight = sideBorderCss(border.right, fb);
      style.borderBottom = sideBorderCss(border.bottom, fb);
      style.borderLeft = sideBorderCss(border.left, fb);
    } else {
      const w = Number(border.width) || 1;
      style.border = `${w}px ${border.style || 'solid'} ${border.color || '#BBBBBB'}`;
    }
  }

  const br = titleConfig?.borderRadius;
  if (br?.enabled) {
    const tl = Number(br.topLeft) || 0;
    const tr = Number(br.topRight) || 0;
    style.borderRadius = `${tl}px ${tr}px 0 0`;
  }

  return style;
}

/**
 * 从 titleConfig 解析标题盾（编辑器 / 预览同一份，含渐变底、图标、边框、圆角）
 */
export function getTitleShieldMeta(titleConfig: any): TitleShieldMeta {
  const empty: TitleShieldMeta = {
    titleHeight: 0,
    titleBg: '#ffffff',
    titleColor: '#333333',
    titleFontSize: 14,
    titleText: '',
    iconSrc: '',
    moreEnabled: false,
    moreText: '',
    moreTextColor: '#333333',
    moreFontSize: 12,
    moreIconSrc: '',
    moreUrl: '',
    moreOpenMode: 'modal',
    modalSize: {
      sizeMode: 'default',
      width: 800,
      widthUnit: 'px',
      height: 600,
      heightUnit: 'px'
    },
    shieldStyle: {}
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
  const icon = titleConfig.icon;
  const iconSrc = icon && icon.mode !== 'hidden' && icon.image ? String(icon.image) : '';

  const moreConfig = titleConfig.more;
  const moreEnabled = Boolean(moreConfig?.enabled);
  const moreTextMode = moreConfig?.text?.mode || 'default';
  const moreText = moreTextMode === 'hidden' ? '' : moreConfig?.text?.content || '更多';
  const moreTextColor = moreConfig?.text?.color || '#333333';
  const moreFontSize = Number(moreConfig?.text?.fontSize) || 12;
  const moreIcon = moreConfig?.icon;
  const moreIconSrc =
    moreEnabled && moreIcon && moreIcon.mode !== 'hidden' && moreIcon.image ? String(moreIcon.image) : '';

  return {
    titleHeight,
    titleBg,
    titleColor,
    titleFontSize,
    titleText,
    iconSrc,
    moreEnabled,
    moreText,
    moreTextColor,
    moreFontSize,
    moreIconSrc,
    moreUrl: moreConfig?.url || '',
    moreOpenMode: moreConfig?.openMode || 'modal',
    modalSize: moreConfig?.modalSize || empty.modalSize,
    shieldStyle: buildTitleShieldStyle(titleConfig, titleHeight, titleBg)
  };
}

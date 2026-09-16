import type {
  FabricObject,
  Gradient,
  Group,
  IText,
  Image,
  ImageProps,
  Line,
  Path,
  Pattern,
  Point,
  Polygon,
  Rect,
  SerializedImageProps,
  SerializedObjectProps,
  Textbox
} from 'fabric';
import type JsBarcode from 'jsbarcode';
import type { ColorStop } from './elements';
import type { EffectItem } from './common';
import type { EventConfig, PageEventConfig } from './events';
export type LineOption = [number, number, number, number];
export type TPatternRepeat = 'repeat' | 'repeat-x' | 'repeat-y' | 'no-repeat';
export type ImageSource = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;
export type QRCodeType = 'A1' | 'A2' | 'A3' | 'SP1' | 'SP2' | 'SP3' | 'B1' | 'C1' | 'A_a1' | 'A_a2' | 'A_b1' | 'A_b2';
export interface QRCodeOption {
  codeStyle: QRCodeType;
  codeSpace: boolean;
  codeError: number;
}

export interface CommenElement {
  id: string;
  name: string;
  version: string;
  left: number;
  top: number;
  fillType: number;
  background?: BackgroundElement;
  isRotate?: boolean;
  events?: EventConfig[]; // 元素事件配置
}
export interface GradientElement extends Gradient<'linear' | 'radial'> {
  gradientName: string;
}

export interface Template {
  id: string;
  name?: string; // 页面名称，默认"页面1"、"页面2"...
  version: string;
  workSpace: WorkSpaceElement;
  background?: string;
  backgroundImage?: SerializedImageProps;
  zoom: number;
  width: number;
  height: number;
  clip: number;
  objects: SerializedObjectProps[];
  /** 20260913-chenweihua-meta 模式：false 表示 objects 尚未从 getDesignPage 拉取，禁止当空页保存 */
  objectsLoaded?: boolean;
  children?: Template[]; // 子页面
  parentId?: string; // 父页面ID
  /**
   * 2026-09-16 chenweihua：页面创建人（后端 createBy）。
   * 删除权限：仅创建人本人可删；以后可按角色扩展，见 designPageAuth.ts。
   */
  createBy?: string | number;
  /** 页面归属用户（旧数据/兜底，优先用 createBy 判删除权限） */
  userId?: string | number;
  expanded?: boolean; // 是否展开子页面
  pageEvents?: PageEventConfig[]; // 页面事件配置
  /** 当前页网格对角线配置，未设置则该页不显示网格 */
  gridSettings?: {
    gridEnabled: boolean;
    gridSize: number;
    gridVisible: boolean;
    gridStyle: 'dashed' | 'solid';
    gridColor: string;
  };
  /** 20260318-陈伟华-预览显示方式：原图大小显示、自动比例显示，存后端，默认 original */
  previewDisplayMode?: 'original' | 'autoScale';
}

export interface WorkSpaceElement {
  fill?: string | Gradient<'linear' | 'radial'> | Pattern;
  left: number;
  top: number;
  fillType: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  color?: string;
  opacity?: number;
  imageURL?: string;
  imageSize?: 'cover' | 'contain' | 'repeat';
  gaidImageURL?: string;
  gaidImageMode?: string;
  shadingImageURL?: string;
  gradientType?: 'linear' | 'radial';
  gradientName?: string;
  gradientColor?: ColorStop[];
  gradientRotate?: number;
  backgroundColor?: string;
}

export interface BackgroundElement {
  fill: string | Gradient<'linear' | 'radial'> | Pattern;
  color: string;
  fillType: number;
  opacity: number;
  imageURL?: string;
  imageSize?: 'cover' | 'contain' | 'repeat';
  gaidImageURL?: string;
  gaidImageMode?: string;
  shadingImageURL?: string;
  gradientType?: 'linear' | 'radial';
  gradientName?: string;
  gradientColor?: ColorStop[];
  gradientRotate?: number;
  gradientOffsetX?: number;
  gradientOffsetY?: number;
  backgroundColor?: string;
}

export interface TextboxElement extends Textbox, CommenElement {
  fontFamily: string;
  color: string;
  fillRepeat: TPatternRepeat;
  fillURL: string;
  editable: boolean;
}

export interface ITextElement extends IText, CommenElement {
  fontFamily: string;
  color: string;
  fillRepeat: TPatternRepeat;
  fillURL: string;
  editable: boolean;
}

export interface PathElement extends Path, CommenElement {
  fill: string | Gradient<'linear'> | Gradient<'radial'>;
  type: string;
}

export interface RectElement extends Rect, CommenElement {
  type: string;
}

export interface LineElement extends Line, CommenElement {
  startStyle?: string | null;
  endStyle?: string | null;
  type: string;
}

export interface PolygonElement extends Polygon, CommenElement {
  type: string;
  points: Point[];
}

export interface QRCodeElement extends Image, CommenElement {
  type: string;
  codeContent: string;
  codeOption: QRCodeOption;
}

export interface BarCodeElement extends Image, CommenElement {
  type: string;
  codeContent: string;
  codeOption: JsBarcode.BaseOptions;
}

export interface BarcodeProps extends ImageProps {
  type: string;
  codeContent: string;
  codeOption: JsBarcode.BaseOptions;
}

export interface QRCodeProps extends ImageProps {
  type: string;
  codeContent: string;
  codeOption: QRCodeOption;
}

export interface ReferenceLineProps extends Line {
  type: string;
  axis: 'horizontal' | 'vertical' | '';
}

export interface ImageElement extends SerializedImageProps, CommenElement {
  type: string;
  effects?: EffectItem[];
  pixiFilters?: any[];
  mask?: FabricObject;
  originSrc?: string;
  isCropping?: boolean;
  originId?: string;
  cropPath?: FabricObject;
  originLeft?: number;
  originTop?: number;
  originCropX?: number;
  originCropY?: number;
}

export interface GroupElement extends Group, CommenElement {
  type: string;
  isShow: boolean;
  objects: FabricObject[];
  _objects: FabricObject[];
}

export type CanvasElement =
  | TextboxElement
  | LineElement
  | QRCodeElement
  | BarCodeElement
  | ImageElement
  | PathElement
  | GroupElement
  | PolygonElement
  | RectElement;

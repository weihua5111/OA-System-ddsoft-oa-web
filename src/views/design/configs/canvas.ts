export const WorkSpaceDrawType = 'WorkSpaceDrawType'
export const WorkSpaceClipType = 'WorkSpaceClipType'
export const WorkSpaceSafeType = 'WorkSpaceSafeType'
export const WorkSpaceMaskType = 'WorkSpaceMaskType'
export const WorkSpaceLineType = 'WorkSpaceLineType'

export const WorkSpaceCommonType = [
  WorkSpaceDrawType, WorkSpaceClipType, WorkSpaceSafeType, WorkSpaceMaskType, WorkSpaceLineType
]

export const WorkSpaceThumbType = [
  WorkSpaceClipType, WorkSpaceSafeType, WorkSpaceMaskType, WorkSpaceLineType
]

// 分隔符
export const Separator = '.'

// 固定元素
export const WorkSpaceName = 'YFT-DRAW'

//
export const CropLinesColor = '#f6f7fa'

// 数据库ID
export const LocalStorageDiscardedKey = 'YFT_DISCARD_DB'

// 画布编辑背景色
export const WorkSpaceEditColor = 'rgba(255,255,255,1)'

// 画布蒙版背景色
export const WorkSpaceMaskColor = '#f3f3f3'

// 画布裁剪背景色
export const CanvasBackground = 'rgba(255,255,255,0)'

// 画布裁剪线颜色
export const WorkSpaceClipColor = 'red'

// 画布安全区颜色
export const WorkSpaceSafeColor = 'yellow'

// 画布公共参数
export const WorkSpaceCommonOption = {
  selectable: false,
  transparentCorners: false,
  evented: false,
  excludeFromExport: true,
  hasControls: false,
  hasBorders: false,
  perPixelTargetFind: false,
  // absolutePositioned: true,
  lockMovementX: true,
  lockMovementY: true,
  lockRotation: true,
  lockScalingX: true,
  lockScalingY: true,
  lockUniScaling: true,
  hoverCursor: 'default',
  name: WorkSpaceName,
}

export const propertiesToInclude = [
  // Fabric.js 基础属性（位置、尺寸、变换）
  'left',
  'top',
  'width',
  'height',
  'scaleX',
  'scaleY',
  'angle',
  'flipX',
  'flipY',
  'opacity',
  'visible',
  'skewX',
  'skewY',
  'originX',
  'originY',

  // 20260109-陈伟华-描边属性
  'stroke',
  'strokeWidth',
  'strokeDashArray',
  'strokeLineCap',
  'strokeDashOffset',
  'strokeLineJoin',
  'strokeUniform',
  'strokeMiterLimit',

  // 20260109-陈伟华-阴影属性
  'shadow',

  // 自定义属性
  'id',
  'name',
  'layer',
  'isShow',
  'editable',
  'color',
  'axis',
  'mask',
  'padding',
  'cropKey',
  'cropPath',
  'cropSize',
  'fill',
  'selectable',
  'evented',
  'fillType',
  'fillURL',
  'fillRepeat',
  'lockMovementX',
  'lockMovementY',
  'lockRotation',
  'lockScalingX',
  'lockScalingY',
  'objectCaching',
  'transparentCorners',
  'codeOption',
  'codeContent',
  'background',
  'backgroundColor',
  'hasBorders',
  'hasControls',
  'originSrc',
  'radius',
  'curvature',
  'effect',
  'reverse',
  'startStyle',
  'endStyle',
  'effects',
  'originWidth',
  'originHeight',
  'globalCompositeOperation',
  'events', // 元素事件配置
  'businessContainerData', // 业务容器数据
  'linkData', // 链接数据
  'rx', // 圆角X
  'ry', // 圆角Y
  'shapeRadius', // Path形状圆角

  // 20260109-陈伟华-文本属性
  'text',
  'fontSize',
  'fontFamily',
  'fontWeight',
  'fontStyle',
  'textAlign',
  'lineHeight',
  'charSpacing',
  'underline',
  'overline',
  'linethrough',
  'textBackgroundColor',

  // 20260109-陈伟华-图片属性
  'src',
  'crossOrigin',
  'filters',
  'pixiFilters',
]

// 20260110-陈伟华-工作区默认数据：可选中样式；20260327-陈伟华-运行时仅允许永久锁定（见 enforceWorkSpaceDrawTypePermanentLock）
export const WorkSpaceDrawData = {
  "rx": 0,
  "ry": 0,
  "id": "WorkSpaceDrawType",
  "name": "rect",
  "fill": "#fff",
  "selectable": true,
  "evented": true,
  "hasControls": false,
  "lockMovementX": true,
  "lockMovementY": true,
  "lockRotation": true,
  "lockScalingX": true,
  "lockScalingY": true,
  "objectCaching": true,
  "transparentCorners": false,
  "hasBorders": true,
  "type": "Rect",
  "version": "6.0.0-beta9",
  "originX": "left",
  "originY": "top",
  "left": 0,
  "top": 0,
  "width": 1070.5512,
  "height": 645.3543,
  "stroke": "rgba(255,255,255,1)",
  "strokeWidth": 1,
  "strokeDashArray": null,
  "strokeLineCap": "butt",
  "strokeDashOffset": 0,
  "strokeLineJoin": "miter",
  "strokeUniform": false,
  "strokeMiterLimit": 4,
  "scaleX": 1,
  "scaleY": 1,
  "angle": 0,
  "flipX": false,
  "flipY": false,
  "opacity": 1,
  "shadow": null,
  "visible": true,
  "backgroundColor": "",
  "fillRule": "nonzero",
  "paintFirst": "fill",
  "globalCompositeOperation": "source-over",
  "skewX": 0,
  "skewY": 0
}

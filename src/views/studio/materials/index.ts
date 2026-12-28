/**
 * 20260917-chenweihua
 * 左侧素材面板的注册表：素材 = 一个能生成完整节点的工厂。
 *
 * 依赖：types/material.ts、types/schema.ts、types/paint.ts、core/id.ts
 * 被依赖：components/PanelLeft.vue、composables/useDragFromPanel.ts
 * 约束：
 *   1. create() 必须返回字段齐全的合法节点 —— 拖入即渲染，不允许"半成品 + 后续补全"；
 *   2. 分类只用于面板分组，不做任何可用性门禁：设计 / 原型 / 白板是融合的，
 *      白板便签可以拖进设计稿，按钮也可以拖进白板，不需要先切"模式"；
 *   3. zIndex 一律填 0，由 stores/document.ts 的 addComponent 统一分配 ——
 *      素材工厂不该知道当前页已有多少层；
 *   4. 工厂函数一律用对象参数：素材声明本身就有七八个字段，
 *      位置参数让人必须回头数第几个是 icon，填错位置还不会报错。
 */

import { nextId } from '../core/id';
import { penSamplePoints } from '../core/specific/geom';
import { CHART_MATERIAL_META, type ChartMaterialMeta, chartDefaultProps } from '../core/chart/presets';
import {
  type B2UiMaterialMeta,
  B2_UI_MATERIAL_META,
  BASIC_UI_MATERIAL_META,
  type BasicUiMaterialMeta,
  b2UiDefaultProps,
  basicUiDefaultProps
} from '../core/ui/meta';
import type { MaterialCategory, MaterialItem } from '../types/material';
import type { ComponentSchema, ComponentType } from '../types/schema';
import type { ComponentStyle } from '../types/paint';
import { BUSINESS_MATERIALS } from './business';

/** ID 前缀：让调试时能一眼看出节点类型，缺省统一用 n */
const ID_PREFIX: Partial<Record<ComponentType, string>> = {
  rect: 'rc',
  ellipse: 'el',
  text: 'tx',
  button: 'bt',
  sticky: 'st',
  frame: 'fr',
  group: 'gp',
  pen: 'pn',
  chart: 'ch'
};

/** 中性填充，与浅色/深色主题都不冲突；用户拖入后第一件事通常是改色 */
const FILL_SURFACE = '#ffffff';
const FILL_MUTED = '#e5e7eb';
const STROKE_MUTED = '#9ca3af';
const TEXT_MAIN = '#111827';
const TEXT_MUTED = '#6b7280';

/** 素材的展示元信息与目标节点类型 */
interface MaterialMeta {
  category: MaterialCategory;
  /** 名字段，参与 key 拼接（key = 分类.名字） */
  name: string;
  label: string;
  icon: string;
  type: ComponentType;
}

/** 素材的外观与类型专属字段 */
interface MaterialOptions {
  style?: ComponentStyle;
  extra?: Partial<ComponentSchema>;
}

/**
 * 构造节点的公共部分。
 *
 * 素材只声明差异字段：十几个默认值若逐个抄一遍，改一次默认值要动 39 处，
 * 而且漏抄一个 style 就会渲染出无填充的透明图形（看起来像"没拖进来"）。
 */
function base(
  spec: MaterialMeta & { left: number; top: number; width: number; height: number } & MaterialOptions
): ComponentSchema {
  return {
    id: nextId(ID_PREFIX[spec.type] ?? 'n'),
    type: spec.type,
    left: spec.left,
    top: spec.top,
    width: spec.width,
    height: spec.height,
    rotate: 0,
    name: spec.label,
    // zIndex 由 store 分配，见文件头约束 3
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: spec.style ?? {},
    radius: 0,
    opacity: 1,
    props: {},
    ...spec.extra
  };
}

/** 声明一个素材。key 统一 `分类.名字`，拖拽时直接把它塞进 source data */
function item(
  meta: MaterialMeta,
  size: { width: number; height: number },
  options: MaterialOptions = {}
): MaterialItem {
  return {
    key: `${meta.category}.${meta.name}`,
    label: meta.label,
    type: meta.type,
    category: meta.category,
    icon: meta.icon,
    defaultSize: { ...size },
    create: (left, top) => base({ ...meta, left, top, width: size.width, height: size.height, ...options })
  };
}

/**
 * 20261227 STUDIO-AI-02：图表族 12 类素材工厂。
 * 统一 type='chart'，各自携带对应 chartType 与示例数据；默认 props 来自 core/chart/presets。
 */
function chartMaterial(meta: ChartMaterialMeta): MaterialItem {
  return item(
    { category: 'chart', name: meta.name, label: meta.label, icon: meta.icon, type: 'chart' },
    { width: meta.width, height: meta.height },
    {
      style: { fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 }, stroke: { color: STROKE_MUTED, width: 1 } },
      extra: { radius: 8, props: chartDefaultProps(meta.chartType) }
    }
  );
}

/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：Naive UI 常用 B1 组件素材工厂。
 * 默认 props 来自 core/ui/meta（与 Catalog propsSchema / 渲染器读取同一份默认值）。
 */
function basicUiMaterial(meta: BasicUiMaterialMeta): MaterialItem {
  return item(
    { category: meta.category, name: meta.name, label: meta.label, icon: meta.icon, type: meta.type },
    { width: meta.width, height: meta.height },
    { style: meta.style ?? {}, extra: { props: basicUiDefaultProps(meta.type) } }
  );
}

/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：Naive UI B2 缺件素材工厂。
 * 默认 props 来自 core/ui/meta（b2UiDefaultProps），与 Catalog / 渲染器同一份真源。
 */
function b2UiMaterial(meta: B2UiMaterialMeta): MaterialItem {
  return item(
    { category: meta.category, name: meta.name, label: meta.label, icon: meta.icon, type: meta.type },
    { width: meta.width, height: meta.height },
    { style: meta.style ?? {}, extra: { props: b2UiDefaultProps(meta.type) } }
  );
}

/**
 * 素材清单。
 *
 * 图标类名必须以字面量出现（不能拼接）：UnoCSS 是源码静态扫描，
 * 拼出来的类名构建后会被摇掉，表现为一个空白方块。
 */
export const MATERIALS: MaterialItem[] = [
  // 基础
  item(
    { category: 'basic', name: 'rect', label: '矩形', icon: 'i-lucide-square', type: 'rect' },
    { width: 160, height: 100 },
    { style: { fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 }, stroke: { color: STROKE_MUTED, width: 1 } } }
  ),
  item(
    { category: 'basic', name: 'ellipse', label: '椭圆', icon: 'i-lucide-circle', type: 'ellipse' },
    { width: 120, height: 120 },
    { style: { fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 }, stroke: { color: STROKE_MUTED, width: 1 } } }
  ),
  item(
    { category: 'basic', name: 'line', label: '直线', icon: 'i-lucide-minus', type: 'line' },
    { width: 200, height: 24 },
    {
      style: { stroke: { color: STROKE_MUTED, width: 2 } },
      extra: { props: { dash: 'solid', startCap: 'none', endCap: 'none' } }
    }
  ),
  item(
    { category: 'basic', name: 'polygon', label: '多边形', icon: 'i-lucide-pentagon', type: 'polygon' },
    { width: 120, height: 120 },
    {
      style: { fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 }, stroke: { color: STROKE_MUTED, width: 1 } },
      extra: { props: { sides: 5 } }
    }
  ),
  item(
    { category: 'basic', name: 'star', label: '星形', icon: 'i-lucide-star', type: 'star' },
    { width: 120, height: 120 },
    {
      style: { fill: { type: 'solid', color: '#fbbf24', opacity: 1 } },
      extra: { props: { points: 5, innerRatio: 0.4 } }
    }
  ),
  item(
    { category: 'basic', name: 'text', label: '文本', icon: 'i-lucide-type', type: 'text' },
    { width: 200, height: 32 },
    {
      style: { color: TEXT_MAIN, fontSize: 16, textAlign: 'center', vAlign: 'middle' },
      extra: { props: { text: '文字内容' } }
    }
  ),
  item(
    { category: 'basic', name: 'button', label: '按钮', icon: 'i-lucide-mouse-pointer-click', type: 'button' },
    { width: 120, height: 32 },
    {
      style: { fill: { type: 'solid', color: '#2563eb', opacity: 1 }, color: '#ffffff', fontSize: 14 },
      extra: {
        radius: 6,
        props: {
          text: '按钮',
          tone: 'primary',
          size: 'md',
          icon: '',
          disabled: false,
          loading: false,
          href: '',
          openInNewTab: true
        }
      }
    }
  ),
  item(
    { category: 'basic', name: 'image', label: '图片', icon: 'i-lucide-image', type: 'image' },
    { width: 200, height: 140 },
    {
      style: { fill: { type: 'solid', color: FILL_MUTED, opacity: 1 } },
      extra: {
        props: {
          src: '',
          sources: [],
          fit: 'cover',
          alt: '图片',
          autoplay: true,
          interval: 3000,
          showDots: true,
          showArrows: true,
          loop: true,
          pauseOnHover: true,
          active: 0
        }
      }
    }
  ),
  item(
    { category: 'basic', name: 'icon', label: '图标', icon: 'i-lucide-smile', type: 'icon' },
    { width: 48, height: 48 },
    { style: { color: TEXT_MAIN }, extra: { props: { icon: 'smile', label: '笑脸' } } }
  ),
  item(
    { category: 'basic', name: 'divider', label: '分割线', icon: 'i-lucide-separator-horizontal', type: 'divider' },
    { width: 240, height: 24 },
    {
      style: { stroke: { color: STROKE_MUTED, width: 1 }, color: TEXT_MAIN, fontSize: 12 },
      extra: { props: { direction: 'horizontal', dash: 'solid', text: '' } }
    }
  ),
  item(
    { category: 'basic', name: 'avatar', label: '头像', icon: 'i-lucide-user', type: 'avatar' },
    { width: 48, height: 48 },
    {
      style: { fill: { type: 'solid', color: FILL_MUTED, opacity: 1 }, color: TEXT_MAIN, fontSize: 14 },
      extra: { props: { src: '', text: '用', status: 'none' } }
    }
  ),
  item(
    { category: 'basic', name: 'badge', label: '徽章', icon: 'i-lucide-badge', type: 'badge' },
    { width: 64, height: 24 },
    {
      style: { fill: { type: 'solid', color: '#ef4444', opacity: 1 }, color: '#ffffff', fontSize: 12 },
      extra: {
        radius: 12,
        props: {
          text: 'New',
          variant: 'text',
          count: 1,
          overflow: 99,
          dataKind: 'manual',
          apiUrl: '',
          apiMethod: 'GET',
          apiCountPath: 'count',
          apiTextPath: '',
          sqlDatasetId: '',
          sqlCountField: 'cnt',
          sqlTextField: ''
        }
      }
    }
  ),
  item(
    { category: 'basic', name: 'tag', label: '标签', icon: 'i-lucide-tag', type: 'tag' },
    { width: 160, height: 28 },
    {
      style: { fill: { type: 'solid', color: '#dbeafe', opacity: 1 }, color: '#1d4ed8', fontSize: 12 },
      extra: {
        radius: 4,
        props: {
          text: '标签',
          closable: false,
          mode: 'normal',
          active: 0,
          items: [{ text: '标签', closable: false }]
        }
      }
    }
  ),
  item(
    { category: 'basic', name: 'progress', label: '进度条', icon: 'i-lucide-loader', type: 'progress' },
    { width: 200, height: 18 },
    {
      style: { fill: { type: 'solid', color: FILL_MUTED, opacity: 1 } },
      extra: { radius: 5, props: { value: 60, color: '#2563eb', status: 'normal', showInfo: true } }
    }
  ),

  // 表单
  item(
    { category: 'form', name: 'input', label: '输入框', icon: 'i-lucide-text-cursor-input', type: 'input' },
    { width: 220, height: 38 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: {
        radius: 6,
        props: {
          label: '',
          placeholder: '请输入',
          value: '',
          size: 'md',
          disabled: false,
          status: 'default',
          maxLength: 0
        }
      }
    }
  ),
  item(
    { category: 'form', name: 'textarea', label: '文本域', icon: 'i-lucide-align-left', type: 'textarea' },
    { width: 260, height: 96 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: {
        radius: 6,
        props: {
          label: '',
          placeholder: '请输入',
          value: '',
          size: 'md',
          disabled: false,
          status: 'default',
          maxLength: 0
        }
      }
    }
  ),
  item(
    { category: 'form', name: 'select', label: '下拉框', icon: 'i-lucide-chevron-down', type: 'select' },
    { width: 220, height: 38 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: {
        radius: 6,
        props: {
          label: '',
          options: [
            { text: '一级选项1', children: [{ text: '子选项1-1' }, { text: '子选项1-2' }] },
            { text: '一级选项2' },
            { text: '一级选项3' }
          ],
          index: 0,
          indices: [0],
          multiple: false,
          placeholder: '请选择',
          size: 'md',
          disabled: false,
          status: 'default',
          optionListBg: '#FFFFFF',
          optionHoverBg: '#F5F5F5',
          optionColor: '#1F292E',
          optionActiveColor: '#1684FC',
          optionSource: 'custom'
        }
      }
    }
  ),
  item(
    { category: 'form', name: 'checkbox', label: '复选框', icon: 'i-lucide-square-check', type: 'checkbox' },
    { width: 400, height: 28 },
    {
      style: { color: TEXT_MAIN, fontSize: 14 },
      extra: {
        props: {
          options: ['选项1', '选项2', '选项3', '选项4'],
          checked: [true, false, false, false],
          direction: 'h',
          gap: 24,
          indeterminate: false,
          disabled: false,
          text: '选项1'
        }
      }
    }
  ),
  item(
    { category: 'form', name: 'radio', label: '单选框', icon: 'i-lucide-circle-dot', type: 'radio' },
    { width: 400, height: 28 },
    {
      style: { color: TEXT_MAIN, fontSize: 14 },
      extra: {
        props: {
          options: ['选项1', '选项2', '选项3', '选项4'],
          index: 0,
          direction: 'h',
          gap: 24,
          disabled: false,
          text: '选项1'
        }
      }
    }
  ),
  item(
    { category: 'form', name: 'switch', label: '开关', icon: 'i-lucide-toggle-left', type: 'switch' },
    { width: 48, height: 26 },
    { extra: { props: { checked: false, size: 'md', disabled: false } } }
  ),
  item(
    { category: 'form', name: 'slider', label: '滑块', icon: 'i-lucide-sliders-horizontal', type: 'slider' },
    { width: 200, height: 28 },
    { extra: { props: { value: 40, min: 0, max: 100, step: 1, disabled: false, showValue: true } } }
  ),
  item(
    { category: 'form', name: 'rate', label: '评分', icon: 'i-lucide-star', type: 'rate' },
    { width: 140, height: 28 },
    { extra: { props: { value: 3, count: 5, allowHalf: false, disabled: false } } }
  ),
  item(
    { category: 'form', name: 'date', label: '日期', icon: 'i-lucide-calendar', type: 'date' },
    { width: 180, height: 36 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: { radius: 6, props: { value: '2026-09-23', placeholder: '选择日期', disabled: false } }
    }
  ),
  item(
    { category: 'form', name: 'upload', label: '上传', icon: 'i-lucide-upload', type: 'upload' },
    { width: 200, height: 100 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MUTED,
        fontSize: 13
      },
      extra: { radius: 8, props: { text: '点击或拖拽上传', tip: '支持常见图片与文档', disabled: false } }
    }
  ),
  item(
    { category: 'form', name: 'cascader', label: '级联选择', icon: 'i-lucide-list-tree', type: 'cascader' },
    { width: 200, height: 36 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: {
        radius: 6,
        props: {
          value: ['浙江', '杭州'],
          placeholder: '请选择',
          options: [
            { label: '浙江', children: [{ label: '杭州' }, { label: '宁波' }] },
            { label: '江苏', children: [{ label: '南京' }, { label: '苏州' }] }
          ]
        }
      }
    }
  ),
  item(
    { category: 'form', name: 'treeSelect', label: '树选择', icon: 'i-lucide-git-branch', type: 'treeSelect' },
    { width: 200, height: 36 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: {
        radius: 6,
        props: {
          value: '设计',
          placeholder: '请选择',
          treeData: [{ label: '产品', children: [{ label: '设计' }, { label: '研发' }] }, { label: '运营' }]
        }
      }
    }
  ),
  item(
    { category: 'form', name: 'transfer', label: '穿梭框', icon: 'i-lucide-arrow-left-right', type: 'transfer' },
    { width: 360, height: 160 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 12
      },
      extra: {
        radius: 6,
        props: {
          source: ['选项 A', '选项 B', '选项 C', '选项 D'],
          target: ['已选 1'],
          titles: ['待选', '已选']
        }
      }
    }
  ),

  // 布局
  item(
    { category: 'layout', name: 'frame', label: '画框', icon: 'i-lucide-frame', type: 'frame' },
    { width: 320, height: 240 },
    {
      style: { fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 }, stroke: { color: STROKE_MUTED, width: 1 } },
      extra: { props: { clip: true } }
    }
  ),
  item(
    { category: 'layout', name: 'container', label: '容器', icon: 'i-lucide-box', type: 'scroll' },
    { width: 280, height: 180 },
    {
      style: { fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 }, stroke: { color: STROKE_MUTED, width: 1 } },
      extra: { props: { overflow: 'visible' } }
    }
  ),
  item(
    { category: 'layout', name: 'modal', label: '弹窗', icon: 'i-lucide-picture-in-picture', type: 'modal' },
    { width: 400, height: 260 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        shadow: [{ x: 0, y: 8, blur: 24, spread: 0, color: 'rgb(0 0 0 / 18%)' }]
      },
      extra: { radius: 8, props: { title: '弹窗标题', showClose: true, mask: false } }
    }
  ),
  item(
    { category: 'layout', name: 'drawer', label: '抽屉', icon: 'i-lucide-panel-right-open', type: 'drawer' },
    { width: 320, height: 400 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        shadow: [{ x: -4, y: 0, blur: 16, spread: 0, color: 'rgb(0 0 0 / 14%)' }]
      },
      extra: { radius: 0, props: { title: '抽屉标题', placement: 'right', showClose: true } }
    }
  ),
  item(
    { category: 'layout', name: 'steps', label: '步骤条', icon: 'i-lucide-list-ordered', type: 'steps' },
    { width: 360, height: 56 },
    {
      style: { color: TEXT_MAIN, fontSize: 13 },
      extra: {
        props: {
          items: ['填写信息', '确认订单', '完成'],
          current: 1,
          direction: 'horizontal'
        }
      }
    }
  ),
  item(
    { category: 'layout', name: 'collapse', label: '折叠面板', icon: 'i-lucide-chevrons-down-up', type: 'collapse' },
    { width: 280, height: 120 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: {
        radius: 6,
        props: {
          items: [
            { title: '面板一', content: '内容一' },
            { title: '面板二', content: '内容二' }
          ],
          active: [0]
        }
      }
    }
  ),
  item(
    { category: 'layout', name: 'notification', label: '通知', icon: 'i-lucide-bell', type: 'notification' },
    { width: 280, height: 72 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        shadow: [{ x: 0, y: 4, blur: 12, spread: 0, color: 'rgb(0 0 0 / 12%)' }],
        color: TEXT_MAIN,
        fontSize: 13
      },
      extra: { radius: 8, props: { title: '通知标题', description: '这是一条通知描述', type: 'info' } }
    }
  ),
  item(
    { category: 'layout', name: 'timeline', label: '时间轴', icon: 'i-lucide-history', type: 'timeline' },
    { width: 240, height: 160 },
    {
      style: { color: TEXT_MAIN, fontSize: 12 },
      extra: {
        props: {
          items: [
            { title: '创建项目', time: '09:00' },
            { title: '评审通过', time: '11:30' },
            { title: '上线发布', time: '18:00' }
          ]
        }
      }
    }
  ),
  item(
    { category: 'layout', name: 'tree', label: '树形', icon: 'i-lucide-folder-tree', type: 'tree' },
    { width: 200, height: 140 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 12
      },
      extra: {
        radius: 6,
        props: {
          treeData: [{ label: '根节点', children: [{ label: '子节点 A' }, { label: '子节点 B' }] }, { label: '叶子' }],
          expanded: [0]
        }
      }
    }
  ),
  item(
    { category: 'layout', name: 'popover', label: '气泡卡片', icon: 'i-lucide-message-circle', type: 'popover' },
    { width: 160, height: 72 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        shadow: [{ x: 0, y: 4, blur: 12, spread: 0, color: 'rgb(0 0 0 / 12%)' }],
        color: TEXT_MAIN,
        fontSize: 12
      },
      extra: { radius: 8, props: { title: '提示', content: '气泡说明文案', placement: 'top' } }
    }
  ),
  item(
    { category: 'layout', name: 'richText', label: '富文本', icon: 'i-lucide-file-type', type: 'richText' },
    { width: 280, height: 120 },
    {
      style: {
        fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: {
        radius: 6,
        props: {
          html: '<p><strong>标题</strong></p><p>这是一段富文本展示内容。</p>'
        }
      }
    }
  ),
  item(
    { category: 'layout', name: 'tabs', label: '页签', icon: 'i-lucide-folder', type: 'tabs' },
    { width: 320, height: 48 },
    {
      style: { color: TEXT_MAIN, fontSize: 14 },
      extra: {
        props: {
          items: [
            { text: '页签一', children: [{ text: '子页签1-1' }, { text: '子页签1-2' }] },
            { text: '页签二' },
            { text: '页签三' }
          ],
          active: 0,
          variant: 'line',
          optionSource: 'custom'
        }
      }
    }
  ),
  item(
    { category: 'layout', name: 'nav', label: '导航', icon: 'i-lucide-menu', type: 'nav' },
    { width: 320, height: 48 },
    {
      style: { fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 }, color: TEXT_MAIN, fontSize: 14 },
      extra: {
        props: {
          items: [{ text: '首页', children: [{ text: '子页' }] }, { text: '产品' }, { text: '关于' }],
          active: 0,
          itemWidth: 96,
          optionSource: 'custom'
        }
      }
    }
  ),
  item(
    { category: 'layout', name: 'table', label: '表格', icon: 'i-lucide-table', type: 'table' },
    { width: 480, height: 240 },
    {
      style: {
        fill: { type: 'solid', color: '#ffffff', opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: {
        cells: [
          ['表头 1', '表头 2', '表头 3', '表头 4'],
          ['', '', '', ''],
          ['', '', '', ''],
          ['', '', '', '']
        ],
        props: { header: true, colWidths: [0.25, 0.25, 0.25, 0.25] }
      }
    }
  ),
  item(
    { category: 'layout', name: 'card', label: '卡片', icon: 'i-lucide-credit-card', type: 'card' },
    { width: 280, height: 180 },
    {
      style: { fill: { type: 'solid', color: FILL_SURFACE, opacity: 1 }, stroke: { color: STROKE_MUTED, width: 1 } },
      extra: { radius: 8, props: { title: '卡片标题', desc: '卡片描述', extra: '' } }
    }
  ),

  // 白板
  item(
    { category: 'whiteboard', name: 'sticky', label: '便签', icon: 'i-lucide-sticky-note', type: 'sticky' },
    { width: 160, height: 160 },
    {
      style: { fill: { type: 'solid', color: '#fef08a', opacity: 1 }, color: TEXT_MAIN, fontSize: 14 },
      extra: { props: { text: '便签' } }
    }
  ),
  item(
    { category: 'whiteboard', name: 'pen', label: '画笔', icon: 'i-lucide-pencil', type: 'pen' },
    { width: 160, height: 120 },
    {
      style: { stroke: { color: TEXT_MAIN, width: 2 } },
      extra: { points: penSamplePoints(160, 120), props: { smoothing: 0.5 } }
    }
  ),
  item(
    { category: 'whiteboard', name: 'connector', label: '连线', icon: 'i-lucide-git-branch', type: 'connector' },
    { width: 160, height: 80 },
    {
      style: { stroke: { color: STROKE_MUTED, width: 2 } },
      extra: {
        from: { x: 0, y: 0 },
        to: { x: 160, y: 80 },
        props: { route: 'straight', startCap: 'none', endCap: 'arrow', dash: 'solid' }
      }
    }
  ),
  item(
    { category: 'whiteboard', name: 'comment', label: '评论', icon: 'i-lucide-message-square', type: 'comment' },
    { width: 160, height: 100 },
    {
      style: {
        fill: { type: 'solid', color: '#ffffff', opacity: 1 },
        stroke: { color: STROKE_MUTED, width: 1 },
        color: TEXT_MAIN,
        fontSize: 14
      },
      extra: { radius: 8, props: { text: '评论' } }
    }
  ),
  item(
    { category: 'whiteboard', name: 'shapeRect', label: '矩形', icon: 'i-lucide-square', type: 'shapeRect' },
    { width: 140, height: 100 },
    { style: { fill: { type: 'solid', color: '#dbeafe', opacity: 1 }, stroke: { color: '#2563eb', width: 2 } } }
  ),
  item(
    { category: 'whiteboard', name: 'shapeRound', label: '圆角矩形', icon: 'i-lucide-square', type: 'shapeRound' },
    { width: 140, height: 100 },
    {
      style: { fill: { type: 'solid', color: '#dbeafe', opacity: 1 }, stroke: { color: '#2563eb', width: 2 } },
      extra: { radius: 12 }
    }
  ),
  item(
    { category: 'whiteboard', name: 'shapeEllipse', label: '椭圆', icon: 'i-lucide-circle', type: 'shapeEllipse' },
    { width: 120, height: 100 },
    { style: { fill: { type: 'solid', color: '#dcfce7', opacity: 1 }, stroke: { color: '#16a34a', width: 2 } } }
  ),
  item(
    { category: 'whiteboard', name: 'shapeTriangle', label: '三角形', icon: 'i-lucide-play', type: 'shapeTriangle' },
    { width: 120, height: 110 },
    { style: { fill: { type: 'solid', color: '#fee2e2', opacity: 1 }, stroke: { color: '#dc2626', width: 2 } } }
  ),
  item(
    { category: 'whiteboard', name: 'shapeDiamond', label: '菱形', icon: 'i-lucide-diamond', type: 'shapeDiamond' },
    { width: 120, height: 120 },
    { style: { fill: { type: 'solid', color: '#f3e8ff', opacity: 1 }, stroke: { color: '#9333ea', width: 2 } } }
  ),
  item(
    { category: 'whiteboard', name: 'shapeHexagon', label: '六边形', icon: 'i-lucide-hexagon', type: 'shapeHexagon' },
    { width: 120, height: 110 },
    { style: { fill: { type: 'solid', color: '#e0f2fe', opacity: 1 }, stroke: { color: '#0284c7', width: 2 } } }
  ),
  item(
    {
      category: 'whiteboard',
      name: 'shapePentagon',
      label: '五边形',
      icon: 'i-lucide-pentagon',
      type: 'shapePentagon'
    },
    { width: 120, height: 115 },
    { style: { fill: { type: 'solid', color: '#ffedd5', opacity: 1 }, stroke: { color: '#ea580c', width: 2 } } }
  ),
  item(
    { category: 'whiteboard', name: 'shapeStar', label: '星形', icon: 'i-lucide-star', type: 'shapeStar' },
    { width: 120, height: 120 },
    { style: { fill: { type: 'solid', color: '#fef3c7', opacity: 1 }, stroke: { color: '#d97706', width: 2 } } }
  ),
  item(
    { category: 'whiteboard', name: 'shapeArrow', label: '箭头', icon: 'i-lucide-arrow-right', type: 'shapeArrow' },
    { width: 160, height: 80 },
    { style: { fill: { type: 'solid', color: '#cffafe', opacity: 1 }, stroke: { color: '#0891b2', width: 2 } } }
  ),
  item(
    { category: 'whiteboard', name: 'shapeCloud', label: '云标注', icon: 'i-lucide-cloud', type: 'shapeCloud' },
    { width: 160, height: 100 },
    { style: { fill: { type: 'solid', color: '#f1f5f9', opacity: 1 }, stroke: { color: '#475569', width: 2 } } }
  ),
  item(
    {
      category: 'whiteboard',
      name: 'shapeDatabase',
      label: '数据库',
      icon: 'i-lucide-database',
      type: 'shapeDatabase'
    },
    { width: 120, height: 100 },
    { style: { fill: { type: 'solid', color: '#e0e7ff', opacity: 1 }, stroke: { color: '#4f46e5', width: 2 } } }
  ),
  item(
    { category: 'whiteboard', name: 'shapeDocument', label: '文档', icon: 'i-lucide-file-text', type: 'shapeDocument' },
    { width: 120, height: 140 },
    { style: { fill: { type: 'solid', color: '#f8fafc', opacity: 1 }, stroke: { color: '#334155', width: 2 } } }
  ),
  // 工具条图形菜单的其余形状（2026-09-17 补齐）：菜单里有 16 个形状可选，
  // 若画布上创建时找不到素材会静默失败，这 4 个必须与菜单一一对应
  item(
    { category: 'whiteboard', name: 'shapeCross', label: '十字', icon: 'i-lucide-x', type: 'shapeCross' },
    { width: 100, height: 100 },
    { style: { fill: { type: 'solid', color: '#fef2f2', opacity: 1 }, stroke: { color: '#b91c1c', width: 2 } } }
  ),
  item(
    {
      category: 'whiteboard',
      name: 'shapeTerminator',
      label: '起止框',
      icon: 'i-lucide-git-commit-horizontal',
      type: 'shapeTerminator'
    },
    { width: 140, height: 70 },
    { style: { fill: { type: 'solid', color: '#eff6ff', opacity: 1 }, stroke: { color: '#1d4ed8', width: 2 } } }
  ),
  item(
    {
      category: 'whiteboard',
      name: 'shapeParallelogram',
      label: '平行四边形',
      icon: 'i-lucide-stretch-horizontal',
      type: 'shapeParallelogram'
    },
    { width: 150, height: 90 },
    { style: { fill: { type: 'solid', color: '#f0fdf4', opacity: 1 }, stroke: { color: '#15803d', width: 2 } } }
  ),
  item(
    {
      category: 'whiteboard',
      name: 'shapeCallout',
      label: '对话气泡',
      icon: 'i-lucide-message-square',
      type: 'shapeCallout'
    },
    { width: 140, height: 90 },
    { style: { fill: { type: 'solid', color: '#faf5ff', opacity: 1 }, stroke: { color: '#7e22ce', width: 2 } } }
  ),
  // 20260929-chenweihua（D3-3.17 形状快速预设）：
  // 胶囊/心形为文档点名的快速预设形状，补齐素材后工具条菜单可选中拖入
  item(
    {
      category: 'whiteboard',
      name: 'shapeCapsule',
      label: '胶囊',
      icon: 'i-lucide-pill',
      type: 'shapeCapsule'
    },
    { width: 150, height: 80 },
    { style: { fill: { type: 'solid', color: '#e0f2fe', opacity: 1 }, stroke: { color: '#0284c7', width: 2 } } }
  ),
  item(
    {
      category: 'whiteboard',
      name: 'shapeHeart',
      label: '心形',
      icon: 'i-lucide-heart',
      type: 'shapeHeart'
    },
    { width: 130, height: 120 },
    { style: { fill: { type: 'solid', color: '#ffe4e6', opacity: 1 }, stroke: { color: '#e11d48', width: 2 } } }
  ),
  // 图表族（ECharts 统一 chart 组件，12 类 chartType；20261227 STUDIO-AI-02）
  ...CHART_MATERIAL_META.map(chartMaterial),
  // Naive UI 常用 B1 组件（28 类；20261227-chenweihua STUDIO-AI-02-B1-WP2）
  ...BASIC_UI_MATERIAL_META.map(basicUiMaterial),
  // Naive UI B2 缺件（13 类；20261227-chenweihua STUDIO-AI-02-B2-WP3）
  ...B2_UI_MATERIAL_META.map(b2UiMaterial),
  // 形状（design/editor 迁移）
  ...BUSINESS_MATERIALS
];

/** 分类显示顺序与标题。融合口径下四类同列，没有"当前模式"这一层过滤 */
export const MATERIAL_GROUPS: { category: MaterialCategory; label: string }[] = [
  { category: 'basic', label: '基础' },
  { category: 'display', label: '展示' },
  { category: 'form', label: '表单' },
  { category: 'layout', label: '布局' },
  { category: 'chart', label: '图表' },
  { category: 'whiteboard', label: '白板' },
  { category: 'shape', label: '形状' },
  { category: 'biz', label: '业务组件' }
];

const MATERIAL_BY_KEY = new Map(MATERIALS.map(material => [material.key, material]));

/**
 * 类型 → 中文名。同一类型可能登记了多个素材（如 rect 与白板 shapeRect 都叫「矩形」），
 * 取首个登记项，与左侧素材面板的称呼保持一致。
 * 用途：节点没有 name 时（AI 生成 / 旧数据）面板显示中文，而不是露出英文 type。
 * 20260929-chenweihua
 */
const MATERIAL_LABEL_BY_TYPE = new Map<ComponentType, string>();
for (const material of MATERIALS) {
  if (!MATERIAL_LABEL_BY_TYPE.has(material.type)) MATERIAL_LABEL_BY_TYPE.set(material.type, material.label);
}

/** 取类型的中文显示名；未登记的内部类型回落原类型名，保证空值安全 */
export function materialTypeLabel(type: ComponentType | string): string {
  return MATERIAL_LABEL_BY_TYPE.get(type as ComponentType) ?? type;
}

/** 按 key 取素材。拖拽落点只带 key（source data 要跨窗口序列化，不能带函数） */
export function getMaterial(key: string): MaterialItem | undefined {
  return MATERIAL_BY_KEY.get(key);
}

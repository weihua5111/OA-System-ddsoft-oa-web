/**
 * 元素超链接数据模型：挂在单个节点上的跳转配置。
 *
 * 与 `StudioEvent` 的 openUrl 动作是两条独立链路，各司其职：
 *   - 本字段：给元素挂一个链接，预览端点击即跳转，不需要先建触发器，是「一键直达」；
 *   - 事件动作：需要条件、多动作串联、变量参与时用。
 * 两者同时存在时以本字段优先，判定与执行见 preview/index.vue。
 *
 * 字段口径对齐 design 编辑器 ElementLink 的 linkData（同一套档位与单位）。
 * 20261005-chenweihua
 */

/** 打开方式：模态弹窗 / 新浏览器窗口 */
export type ElementLinkOpenType = 'modal' | 'blank';

/** 模态弹窗尺寸档位；custom 用 windowWidth/windowHeight 自填 */
export type ElementLinkWindowSize = 'custom' | 'fullscreen' | 'small' | 'medium' | 'large';

/** 自填尺寸的单位 */
export type ElementLinkUnit = 'px' | '%';

export interface ElementLink {
  /** 目标地址；缺协议时按 https:// 补全，补全规则见 core/elementLink.ts */
  url: string;
  openType: ElementLinkOpenType;
  /** 仅 openType='modal' 时有意义 */
  windowSizeType: ElementLinkWindowSize;
  /** 仅 windowSizeType='custom' 时生效，取值 100~2000 */
  windowWidth: number;
  /** 仅 windowSizeType='custom' 时生效，取值 100~2000 */
  windowHeight: number;
  widthUnit: ElementLinkUnit;
  heightUnit: ElementLinkUnit;
}

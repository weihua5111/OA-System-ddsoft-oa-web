/**
 * 20261217-chenweihua
 * PanelHeader（统一标题栏）的对外判定函数。
 *
 * 依赖：无（纯函数，不引 Vue，宿主与组件都能 import）
 * 被依赖：shared/PanelHeader.vue、businessContainer/BusinessContainerViewer.vue
 *
 * 为什么要单独抽出来：业务容器要按标题栏高度扣减内容区尺寸
 * （`bodyHeight = 节点高 - 标题栏高`），所以它必须知道「横条到底会不会渲染」。
 * 这个条件原先由宿主自己手抄一份，规则一改就漂移，已经踩到第三次 ——
 * 最近一次是标题为空白串时横条已隐藏，但仍按 46px 扣高度，
 * 内容区比实际可用空间矮 46px，表现为「页面型内容（iframe）下边不到底、还剩一块空白」。
 * 抽成单一真源后，横条的渲染条件只由 PanelHeader 内部决定，宿主只会跟着变。
 */

/** config.icon 里本模块关心的字段 */
export interface PanelIconCfg {
  mode?: string;
  image?: string;
}

/**
 * 标题栏有没有可渲染的内容：标题文字 trim 后非空，或配了自定义标题图标。
 *
 * 判空白而不只是判空串：只输了一个全角空格同样渲染不出可见内容，
 * 却会撑出一条 padding 12px 16px + 下边框的横条。
 *
 * @param title 标题文字（来自 config.title 或 Viewer 计算出的展示名）
 * @param icon  config.icon；mode=custom 且 image 非空才算真有图标
 */
export function hasPanelTitleContent(title?: string | null, icon?: PanelIconCfg | null): boolean {
  if (icon?.mode === 'custom' && icon.image) return true;
  return Boolean(title?.trim());
}

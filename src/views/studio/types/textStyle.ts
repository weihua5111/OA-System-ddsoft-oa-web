/**
 * 文本样式库 + 区间样式类型（P3-T39-02 / 文档 11 §4.16–4.17）。
 *
 * 依赖：types/paint（对齐 ComponentStyle 文本字段）
 * 被依赖：core/text/*、libraryJson、stores/document、面板
 * 约束：props.text 仍是纯字符串真源；区间只存偏移 + 局部覆盖。
 * 20260923-chenweihua
 */

/** 区间可覆盖的排版字段（非整段行高/对齐，那些仍在节点 style） */
export interface TextSpanStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  color?: string;
  textDecoration?: 'none' | 'underline' | 'line-through';
  letterSpacing?: number;
  /** 超链接；有值则渲染为可点链（预览态） */
  href?: string;
}

/**
 * 相对 props.text 的 [start, end) 半开区间（JS UTF-16 码元下标）。
 * style 只写覆盖字段；缺省继承节点 style。
 */
export interface TextRun {
  start: number;
  end: number;
  style: TextSpanStyle;
}

/**
 * 项目级命名文本样式（落 libraryJson.textStyles）。
 * 字段对齐 ComponentStyle 文本组；应用时写入节点 style，并挂 textStyleId。
 */
export interface TextStyleDef {
  id: string;
  name: string;
  style: TextStylePayload;
  description?: string;
  createdAt: number;
  updatedAt: number;
}

/** 可入库 / 可应用到节点的整段文本外观快照 */
export interface TextStylePayload {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  color?: string;
  lineHeight?: number;
  letterSpacing?: number;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  vAlign?: 'top' | 'middle' | 'bottom';
  textDecoration?: 'none' | 'underline' | 'line-through';
  textCase?: 'none' | 'upper' | 'lower' | 'title';
  paragraphSpacing?: number;
}

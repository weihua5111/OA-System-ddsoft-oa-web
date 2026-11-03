/**
 * 模板域的表格列（模板列表 + 模板库选择面板）
 *
 * 20261029-chenweihua：原型《短信模板》《邮件模板》的列是
 * 模板内容（邮件模板为「模板标题」）/ 模板分类 / 创建人员 / 创建时间 / 操作（编辑 · 删除）；
 * 模板库选择面板（《从短信模板库选择》《从邮件模板库选择》）的列是
 * 模板模板：/ 所属分类 / 操作（使用 · 复制）。两处列不一样，分开定义。
 *
 * 20261102-chenweihua：邮件模板比短信模板多一列「模板正文」，
 * 所以列定义多了一个可选的正文列 —— 原型《邮件模板》列表是 6 列，短信档是 5 列。
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { TemplateRow } from './template';

/** 模板列表行上可触发的业务动作 */
export interface TemplateListActionHandlers {
  /** 编辑（原型行内动作） */
  onEdit?: (row: TemplateRow) => void;
  /** 删除（原型行内动作） */
  onRemove?: (row: TemplateRow) => void;
}

/** 模板库选择面板行上可触发的业务动作 */
export interface TemplateSelectActionHandlers {
  /** 使用（原型行内动作） */
  onUse?: (row: TemplateRow) => void;
  /** 复制（原型行内动作） */
  onCopy?: (row: TemplateRow) => void;
}

/** 表头文案（短信与邮件措辞不同，由页面传入） */
export interface TemplateColumnLabels {
  /** 内容列：模板内容 / 模板标题 */
  content: string;
  /** 正文列：模板正文（只有邮件模板有这一列） */
  body?: string;
}

/** 模板列表表格列 */
export function buildTemplateListColumns(
  handlers: TemplateListActionHandlers,
  labels: TemplateColumnLabels
): DataTableColumns<TemplateRow> {
  const columns: DataTableColumns<TemplateRow> = [
    {
      title: labels.content,
      key: 'content',
      minWidth: 260,
      ellipsis: { tooltip: true },
      render: (row: TemplateRow) => formatCrmText(row.content)
    }
  ];

  if (labels.body) {
    columns.push({
      title: labels.body,
      key: 'body',
      minWidth: 260,
      ellipsis: { tooltip: true },
      render: (row: TemplateRow) => formatCrmText(row.body)
    });
  }

  columns.push(
    {
      title: '模板分类',
      key: 'categoryName',
      width: 120,
      render: (row: TemplateRow) => formatCrmText(row.categoryName)
    },
    {
      title: '创建人员',
      key: 'creatorName',
      width: 120,
      render: (row: TemplateRow) => row.creatorName ?? '—'
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: TemplateRow) => formatCrmDateTime(row.createTime)
    }
  );

  columns.push({
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: (row: TemplateRow) => {
      const buttons: VNodeChild[] = [];
      if (handlers.onEdit) {
        buttons.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => handlers.onEdit?.(row) },
            { default: () => '编辑' }
          )
        );
      }
      if (handlers.onRemove) {
        buttons.push(
          h(NButton, { size: 'small', text: true, onClick: () => handlers.onRemove?.(row) }, { default: () => '删除' })
        );
      }
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  });

  return columns;
}

/**
 * 模板库选择面板表格列（模板模板：/ 所属分类 / 操作）
 *
 * 20261102-chenweihua：这里不收表头文案 —— 原型《从短信模板库选择》的第一列表头
 * 固定是「模板模板：」，与短信 / 邮件无关（短信模板的内容与邮件模板的标题都显示在这一列）。
 */
export function buildTemplateSelectColumns(handlers: TemplateSelectActionHandlers): DataTableColumns<TemplateRow> {
  const columns: DataTableColumns<TemplateRow> = [
    {
      title: '模板模板：',
      key: 'content',
      minWidth: 300,
      ellipsis: { tooltip: true },
      render: (row: TemplateRow) => formatCrmText(row.content)
    },
    {
      title: '所属分类',
      key: 'categoryName',
      width: 140,
      render: (row: TemplateRow) => formatCrmText(row.categoryName)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: (row: TemplateRow) => {
      const buttons: VNodeChild[] = [];
      if (handlers.onUse) {
        buttons.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => handlers.onUse?.(row) },
            { default: () => '使用' }
          )
        );
      }
      if (handlers.onCopy) {
        buttons.push(
          h(NButton, { size: 'small', text: true, onClick: () => handlers.onCopy?.(row) }, { default: () => '复制' })
        );
      }
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  });

  return columns;
}

/** 模板列表的横向滚动宽度：列宽之和的近似值 */
export const CRM_TEMPLATE_LIST_SCROLL_X = 810;

/** 模板库选择面板的横向滚动宽度 */
export const CRM_TEMPLATE_SELECT_SCROLL_X = 580;

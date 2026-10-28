/**
 * 群发模板档的表格列
 *
 * 20261028-chenweihua：原型《短信模板》《邮件模板》的列是
 * 模板内容（邮件模板为「模板标题」）/ 模板分类 / 创建人员 / 创建时间 / 操作（编辑 · 删除），
 * 与群发记录档、群发审核档的列都不同，所以单独一份列定义。
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { MassSendTemplateRow } from './massSendTemplate';

/** 行上可触发的业务动作 */
export interface MassSendTemplateActionHandlers {
  /** 编辑（原型行内动作） */
  onEdit?: (row: MassSendTemplateRow) => void;
  /** 删除（原型行内动作） */
  onRemove?: (row: MassSendTemplateRow) => void;
}

/** 表头文案（短信与邮件措辞不同，由页面传入） */
export interface MassSendTemplateColumnLabels {
  /** 内容列：模板内容 / 模板标题 */
  content: string;
}

/** 群发模板档表格列 */
export function buildMassSendTemplateColumns(
  handlers: MassSendTemplateActionHandlers,
  labels: MassSendTemplateColumnLabels
): DataTableColumns<MassSendTemplateRow> {
  const columns: DataTableColumns<MassSendTemplateRow> = [
    {
      title: labels.content,
      key: 'content',
      minWidth: 260,
      ellipsis: { tooltip: true },
      render: (row: MassSendTemplateRow) => formatCrmText(row.content)
    },
    {
      title: '模板分类',
      key: 'categoryName',
      width: 120,
      render: (row: MassSendTemplateRow) => formatCrmText(row.categoryName)
    },
    {
      title: '创建人员',
      key: 'creatorName',
      width: 120,
      render: (row: MassSendTemplateRow) => row.creatorName ?? '—'
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: MassSendTemplateRow) => formatCrmDateTime(row.createTime)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: (row: MassSendTemplateRow) => {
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

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_MASS_SEND_TEMPLATE_SCROLL_X = 810;

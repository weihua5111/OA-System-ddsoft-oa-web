/**
 * 文档管理（我的文档 / 共享文档 / 公共文档）列定义
 *
 * 20261027-chenweihua：原型里这三张页面共用同一层页签（我的文档 / 共享文档 / 公共文档），
 * 差别在筛选位与表格列：
 * - 我的文档：筛选 文件标题 / 共享状态 / 文件格式；列 名称 / 格式 / 大小 / 共享 / 创建时间 / 修改时间 / 操作；
 * - 公共文档：筛选 文件标题 / 文件格式（没有「共享状态」）；列与「我的文档」相同；
 * - 共享文档：筛选 文件标题 / 文件格式；列 名称 / 格式 / 大小 / 共享人员 / 共享时间（没有操作列）。
 *
 * <p>20261027-chenweihua：「共享文档」这一档的数据来自「发给我的分享」接口，
 * 该接口不返回文件大小 ⇒ 大小列显示「—」（不回填猜测值）。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { FileListItem } from '@/types/api/filemanager';
import { crmActionColumnWidth } from '@/views/crms/utils/column';

/** 文件列表项（我的文档 / 公共文档） */
export type CrmDocumentRow = FileListItem;

/** 共享文档行（发给我的分享） */
export interface CrmSharedDocumentRow {
  /** 分享记录 id */
  id: number;
  /** 分享码 */
  shareCode: string;
  /** 文件名 */
  fileName: string;
  /** 文件类型 */
  fileType: string;
  /** 分享人姓名 */
  fromUserName: string;
  /** 分享时间 */
  createTime: string;
  /** 分享范围 */
  shareRange: string;
}

/** 行内动作 */
export interface DocumentActionHandlers {
  onRename?: (row: CrmDocumentRow) => void;
  onRemark?: (row: CrmDocumentRow) => void;
  onRemove?: (row: CrmDocumentRow) => void;
  onOpen?: (row: CrmDocumentRow) => void;
}

/** 字节数 → 可读大小 */
export function formatFileSize(size: number | null | undefined): string {
  if (size === null || size === undefined) return '—';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)}KB`;
  return `${Math.round((size / 1024 / 1024) * 10) / 10}MB`;
}

/** 是否是文件夹 */
export function isFolder(row: CrmDocumentRow): boolean {
  return row.fileType === 'folder' || row.fileType === 'dir';
}

/**
 * 「格式」列的取值。
 *
 * 20261030-chenweihua：原型这一列写的是「xls 文件」这种「后缀 + 文件」，
 * 不是光秃秃的后缀 —— 照抄原型的写法，后缀统一小写。
 *
 * @param type 后缀（file_suffix / share_type_icon）
 */
export function formatFileTypeLabel(type?: string | null): string {
  const suffix = (type ?? '').trim().toLowerCase();
  // 20261030-chenweihua：后端这一列偶尔会塞进 mime 类型，那不是「格式」，别硬拼成「xxx 文件」
  if (!suffix || suffix.length > 8) return '—';
  return `${suffix} 文件`;
}

/** 「格式」列：文件取后缀，文件夹显示「文件夹」 */
export function formatOf(row: CrmDocumentRow): string {
  if (isFolder(row)) return '文件夹';
  return formatFileTypeLabel(row.fileSuffix ?? row.fileType);
}

/**
 * 文件的完整名字（带后缀）。
 *
 * 20261030-chenweihua：原型列表的「名称」列不带后缀（合同模板），
 * 而「文件改名」面板的「原名」是带后缀的（合同模板.xls）——
 * 同一份数据在两处的写法不一样，这里按原型分开处理。
 */
export function fullNameOf(row: CrmDocumentRow): string {
  const suffix = (row.fileSuffix ?? '').trim();
  if (!suffix) return row.fileName;
  if (row.fileName.toLowerCase().endsWith(`.${suffix.toLowerCase()}`)) return row.fileName;
  return `${row.fileName}.${suffix}`;
}

/**
 * 我的文档 / 公共文档的列。
 *
 * @param sharedNames 已共享的**文件名**集合（后端分享列表不返回 file_id，只能按文件名比对）
 * @param handlers 行内动作
 */
export function buildDocumentColumns(
  sharedNames: Set<string>,
  handlers: DocumentActionHandlers
): DataTableColumns<CrmDocumentRow> {
  const columns: DataTableColumns<CrmDocumentRow> = [
    {
      title: '名称',
      key: 'fileName',
      width: 240,
      ellipsis: { tooltip: true },
      render: (row: CrmDocumentRow) => {
        const icon = isFolder(row) ? '📁' : '📄';
        return h(
          NSpace,
          { size: 'small', align: 'center' },
          {
            default: () => [h('span', null, { default: () => icon }), h('span', null, { default: () => row.fileName })]
          }
        );
      }
    },
    {
      title: '格式',
      key: 'fileSuffix',
      width: 110,
      render: (row: CrmDocumentRow) => formatOf(row)
    },
    {
      title: '大小',
      key: 'fileSize',
      width: 110,
      align: 'right',
      render: (row: CrmDocumentRow) => formatFileSize(row.fileSize)
    },
    {
      title: '共享',
      key: 'shared',
      width: 100,
      render: (row: CrmDocumentRow) => (sharedNames.has(row.fileName) ? '已共享' : '—')
    },
    {
      title: '创建时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmDocumentRow) => row.createTime ?? '—'
    },
    {
      title: '修改时间',
      key: 'updateTime',
      width: 170,
      render: (row: CrmDocumentRow) => row.updateTime ?? '—'
    }
  ];

  const actions: { key: keyof DocumentActionHandlers; label: string; type?: 'primary' | 'error' }[] = [
    { key: 'onRename', label: '改名' },
    { key: 'onRemark', label: '备注' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmDocumentRow) =>
      h(
        NSpace,
        { size: 'small', wrap: false },
        {
          default: () =>
            specs.map(spec =>
              h(
                NButton,
                {
                  size: 'tiny',
                  text: true,
                  type: spec.type ?? 'default',
                  onClick: () => handlers[spec.key]?.(row)
                },
                { default: () => spec.label }
              )
            )
        }
      )
  });

  return columns;
}

/** 共享文档的列 */
export function buildSharedDocumentColumns(): DataTableColumns<CrmSharedDocumentRow> {
  return [
    {
      title: '名称',
      key: 'fileName',
      width: 240,
      ellipsis: { tooltip: true },
      render: (row: CrmSharedDocumentRow) => row.fileName
    },
    {
      title: '格式',
      key: 'fileType',
      width: 110,
      render: (row: CrmSharedDocumentRow) => formatFileTypeLabel(row.fileType)
    },
    { title: '大小', key: 'fileSize', width: 110, align: 'right', render: () => '—' },
    {
      title: '共享人员',
      key: 'fromUserName',
      width: 140,
      render: (row: CrmSharedDocumentRow) => row.fromUserName ?? '—'
    },
    {
      title: '共享时间',
      key: 'createTime',
      width: 180,
      render: (row: CrmSharedDocumentRow) => row.createTime ?? '—'
    }
  ];
}

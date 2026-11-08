/**
 * 信息文章的表格列工厂（列定义的单一来源）
 *
 * 20261108-chenweihua：列表页与超级表单实例的「信息」tab 需要显示同一批文章，
 * 两边各写一份列定义迟早会漂移（标题、审核状态文案、发布人头像对不上）。
 * 这里把列抽成工厂，页面状态（是否管理员、是否本人文章）与操作回调由调用方注入。
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NAvatar, NDropdown, NIcon, NTag } from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import type { InfoArticle } from '@/service/api/info/types';
import { formatTime } from '@/utils/info';

/** 后端 audit_status 存储值 → 标签展示（manage 视角可见全部状态） */
const AUDIT_STATUS_MAP: Record<string, { text: string; type: 'error' | 'success' | 'warning' }> = {
  '0': { text: '待审核', type: 'error' },
  '1': { text: '已通过', type: 'success' },
  '2': { text: '已拒绝', type: 'warning' }
};

export interface InfoArticleColumnContext {
  /** 是否管理员（决定审核入口与「更多」菜单） */
  isAdmin: () => boolean;
  /** 是否本人发布的文章（决定编辑/删除/日志入口） */
  isMyArticle: (row: InfoArticle) => boolean;
  onView?: (row: InfoArticle) => void;
  onEdit?: (row: InfoArticle) => void;
  onAudit?: (row: InfoArticle) => void;
  onDelete?: (row: InfoArticle) => void;
  onLog?: (row: InfoArticle) => void;
  onReaders?: (row: InfoArticle) => void;
  /**
   * 「阅读」数是否渲染成可点链接（默认 true）。
   * 20261108-chenweihua：阅读明细接口受后端权限保护，
   * 不开放入口的场景（实例 tab）传 false，数字就退回成纯文本，避免点进去没反应。
   */
  readersLink?: boolean;
  /** 「更多」下拉选项与选择处理 */
  moreOptions?: (row: InfoArticle) => DropdownOption[];
  onMoreSelect?: (key: string, row: InfoArticle) => void;
  /**
   * 「移出实例」入口：传入时用「移出实例」替换「删除」。
   * 20261108-chenweihua：实例里移除一篇文章不等于这篇文章该从系统里消失，
   * 两个语义必须分开，不能共用同一个删除入口。
   */
  onUnlink?: (row: InfoArticle) => void;
  /**
   * 是否显示勾选列。
   * 20261108-chenweihua：勾选列只服务于列表页的批量审核/批量删除，
   * 没有批量操作的场景（实例 tab）显示它就是给用户一个点不动的空壳。
   */
  selection?: boolean;
}

/**
 * 创建信息文章表格列。
 *
 * 20261108-chenweihua：操作列的每个入口都按「回调是否提供」决定是否渲染，
 * 调用方不传的入口就不会出现（实例 tab 不给审核/更多，日志同理）。
 */
export function createInfoArticleColumns(context: InfoArticleColumnContext): DataTableColumns<InfoArticle> {
  const columns: DataTableColumns<InfoArticle> = [];

  if (context.selection !== false) {
    columns.push({ type: 'selection', width: 40 });
  }

  columns.push(
    {
      title: '新闻标题',
      key: 'articleTitle',
      minWidth: 260,
      ellipsis: { tooltip: true },
      render: row => [
        row.topFlag === '1'
          ? h(
              NTag,
              {
                key: 'top',
                size: 'tiny',
                type: 'error',
                bordered: false,
                style: 'margin-right:6px;vertical-align:middle'
              },
              () => '置顶'
            )
          : null,
        row.articleTitle ?? ''
      ]
    },
    {
      title: '阅读状态',
      key: 'readFlag',
      width: 90,
      render: row =>
        h(NTag, { size: 'small', bordered: false, type: row.readFlag ? 'success' : 'default' }, () =>
          row.readFlag ? '已读' : '未读'
        )
    },
    { title: '栏目', key: 'columnName', width: 110 },
    { title: '新闻类型', key: 'className', width: 110 },
    {
      title: '发布时间',
      key: 'createTime',
      // 与审核页同一口径：formatTime 到分钟，图标 + 16 位日期时间在 160px 内不折行
      width: 160,
      render: row =>
        h('div', { style: 'display:flex;align-items:center;gap:6px;white-space:nowrap' }, [
          h(NIcon, { size: 14 }, () => h('i', { class: 'i-ant-design-calendar-outlined' })),
          formatTime(row.createTime || row.updateTime)
        ])
    },
    {
      title: '状态',
      key: 'auditStatus',
      width: 90,
      render: row => {
        // 只认后端下发的 0/1/2；出现域外值时把原值显示出来，而不是用「未知」把异常吞掉
        const s = AUDIT_STATUS_MAP[row.auditStatus ?? ''];
        if (!s) return h(NTag, { size: 'small', bordered: false, type: 'default' }, () => String(row.auditStatus));
        return h(NTag, { size: 'small', bordered: false, type: s.type }, () => s.text);
      }
    },
    {
      title: '发布人',
      key: 'createByName',
      width: 160,
      render: row => {
        // createByName 是后端冗余的姓名列，缺省时退回 userName（同样是真实字段），两者都没有就留空
        const name = row.createByName || row.userName || '';
        if (!name) return '';
        return h('div', { style: 'display:flex;align-items:center;gap:8px;white-space:nowrap' }, [
          h(NAvatar, { size: 24, round: true, style: 'background:#007AFF;flex-shrink:0' }, () => name.charAt(0)),
          h('span', { style: 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100px' }, name)
        ]);
      }
    },
    {
      title: '发布人部门',
      key: 'deptName',
      width: 140,
      // 部门取自后端 selectArticlePage 的 sys_user → sys_dept join（文章表本身不存部门），查不到就留空
      ellipsis: { tooltip: true },
      render: row => row.deptName || ''
    },
    {
      title: '阅读',
      key: 'readCount',
      width: 70,
      // 点击打开阅读明细（谁在什么时间读过），阅读数由详情页上报 interact/read 真实累计；
      // 明细本身受后端 assertTraceViewer 保护，无权限时只留数字、不给可点的入口
      render: row =>
        context.readersLink !== false && context.onReaders && (context.isAdmin() || context.isMyArticle(row))
          ? h(
              'a',
              { style: 'color:#1890ff;cursor:pointer', onClick: () => context.onReaders?.(row) },
              String(row.readCount ?? 0)
            )
          : String(row.readCount ?? 0)
    },
    {
      title: '操作',
      key: 'action',
      width: 320,
      fixed: 'right',
      render: row => {
        const links: VNodeChild[] = [];
        // 查看
        if (context.onView) {
          links.push(
            h(
              'a',
              { style: 'color:#1890ff;cursor:pointer;margin-right:8px', onClick: () => context.onView?.(row) },
              '查看'
            )
          );
        }
        // 编辑（后端只认作者本人，非作者显示出来也只会得到一句「仅作者本人可编辑」）
        if (context.isMyArticle(row) && context.onEdit) {
          links.push(
            h(
              'a',
              { style: 'color:#1890ff;cursor:pointer;margin-right:8px', onClick: () => context.onEdit?.(row) },
              '编辑'
            )
          );
        }
        // 审核（管理员 + 待审核状态才显示）
        if (context.isAdmin() && context.onAudit && (row.auditStatus === 'pending' || row.auditStatus === '0')) {
          links.push(
            h(
              'a',
              { style: 'color:#faad14;cursor:pointer;margin-right:8px', onClick: () => context.onAudit?.(row) },
              '审核'
            )
          );
        }
        // 移出实例（只解除实例关联，文章本身保留）
        if (context.onUnlink) {
          links.push(
            h(
              'a',
              { style: 'color:#ff4d4f;cursor:pointer;margin-right:8px', onClick: () => context.onUnlink?.(row) },
              '移出实例'
            )
          );
        } else if (context.isMyArticle(row) && context.onDelete) {
          // 删除（同样只认作者本人；管理员的批量删除走顶部按钮）
          links.push(
            h(
              'a',
              { style: 'color:#ff4d4f;cursor:pointer;margin-right:8px', onClick: () => context.onDelete?.(row) },
              '删除'
            )
          );
        }
        // 日志（作者本人或管理员，与后端 assertTraceViewer 同口径）
        if (context.onLog && (context.isAdmin() || context.isMyArticle(row))) {
          links.push(h('a', { style: 'color:#1890ff;cursor:pointer', onClick: () => context.onLog?.(row) }, '日志'));
        }
        // 更多：置顶/加精/轮播开关（管理员专属）
        if (context.isAdmin() && context.moreOptions && context.onMoreSelect) {
          links.push(
            h(
              NDropdown,
              {
                key: 'more',
                trigger: 'click',
                options: context.moreOptions(row),
                onSelect: (key: string) => context.onMoreSelect?.(key, row)
              },
              {
                default: () => h('a', { style: 'color:#1890ff;cursor:pointer;margin-left:8px' }, '更多')
              }
            )
          );
        }
        return h('span', { style: 'white-space:nowrap' }, links);
      }
    }
  );

  return columns;
}

/**
 * OKR · 目标列表列定义（目标管理页与超级表单实例「目标」tab 共用）
 *
 * 20261108-chenweihua：抽成列工厂的原因与 `info/news/articleColumns.ts` 同源——
 * 实例 tab 必须和目标管理页显示**同一套**列（同一份标题、同一套渲染），
 * 两边各写一份必然漂移：目标管理页后来加一列「风险」，实例 tab 不会跟着加。
 *
 * 差异点只有「汇总分」这一列的数据来源：
 * - 目标管理页：KR 明细在本地，用 `calcObjectiveScore` 前端算；
 * - 实例 tab：只有实例过滤接口返回的行（KR 数与达成度由后端聚合给出），不拉全量 KR。
 * 所以这一列的取值走回调，由调用方决定。
 */
import { h } from 'vue';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import { PLACEHOLDER } from '@/views/okr/utils/format';
import { KR_TYPE_LABEL } from '@/types/api/okr';
import type { OkrObjective } from '@/types/api/okr';

/** 汇总分取值口径：0-100；null = 没有可评分的数据，显示 `--` 而不是伪造成 0 */
export type ObjectiveScoreGetter = (row: OkrObjective) => number | null;

/** 操作列的回调集合；未提供的操作不渲染对应按钮 */
export interface ObjectiveColumnActions {
  onDetail?: (row: OkrObjective) => void;
  onEdit?: (row: OkrObjective) => void;
  onAbandon?: (row: OkrObjective) => void;
  onRemove?: (row: OkrObjective) => void;
  /**
   * 「移出实例」：实例 tab 里的替代操作。
   * <p>
   * 语义上不是删除目标，只是解除它与本实例的关联，所以文案与危险色都另设一份。
   */
  onUnlink?: (row: OkrObjective) => void;
}

export interface ObjectiveColumnContext {
  /** 该目标下的 KR 数量 */
  krCountOf: (row: OkrObjective) => number;
  /** 汇总分（0-100），null = 无数据 */
  scoreOf: ObjectiveScoreGetter;
  /** KR 权重合计（0-100），用于汇总分进度条的权重标签 */
  weightOf?: (row: OkrObjective) => number;
  /** 操作列 */
  actions?: ObjectiveColumnActions;
  /**
   * 操作列外层容器的行内样式。
   * <p>
   * 20261108-chenweihua：目标管理页的按钮间距由页面自己的 scoped 样式控制，
   * 实例 tab 不带那套样式，文字按钮会挤在一起 —— 调用方按自己的场景传间距。
   */
  actionStyle?: Record<string, string>;
}

/**
 * 生成目标列表列。
 * <p>
 * KR 数 / 汇总分走回调而非在列里自己取数：两个调用方的数据来源不同（本地 KR 列表 vs 实例聚合行），
 * 列本身不该关心。
 */
export function createObjectiveColumns(context: ObjectiveColumnContext): DataTableColumns<OkrObjective> {
  const actions = context.actions ?? {};
  const columns: DataTableColumns<OkrObjective> = [
    {
      title: '目标标题',
      key: 'title',
      minWidth: 220,
      ellipsis: { tooltip: true }
    },
    {
      title: '层级',
      key: 'level',
      width: 70,
      render: row => `第 ${row.level} 级`
    },
    {
      title: '类型',
      key: 'objectiveType',
      width: 80,
      render: row => (row.objectiveType ? KR_TYPE_LABEL[row.objectiveType] : PLACEHOLDER)
    },
    {
      title: '负责人',
      key: 'ownerName',
      width: 100,
      render: row => row.ownerName ?? PLACEHOLDER
    },
    {
      title: 'KR',
      key: 'krCount',
      width: 70,
      render: row => `${context.krCountOf(row)} 个`
    },
    {
      title: '汇总分',
      key: 'score',
      width: 170,
      render: row =>
        h(KrWeightBar, {
          weight: context.weightOf?.(row) ?? 0,
          achievement: context.scoreOf(row),
          compact: true
        })
    },
    {
      title: '状态',
      key: 'status',
      width: 90,
      render: row => h(StatusBadge, { status: row.status, size: 'tiny' })
    }
  ];

  // 操作列：按调用方提供的回调逐个拼，没给的就不出现（实例 tab 里「移出实例」不是「删除目标」）
  columns.push({
    title: '操作',
    key: 'action',
    width: 200,
    render: row => {
      const buttons: Array<ReturnType<typeof h>> = [];
      if (actions.onDetail) {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              text: true,
              type: 'primary',
              onClick: () => actions.onDetail?.(row)
            },
            () => '详情'
          )
        );
      }
      if (actions.onEdit) {
        buttons.push(h(NButton, { size: 'small', text: true, onClick: () => actions.onEdit?.(row) }, () => '编辑'));
      }
      if (actions.onAbandon) {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              text: true,
              type: 'warning',
              disabled: row.status === 'abandoned',
              onClick: () => actions.onAbandon?.(row)
            },
            () => '放弃'
          )
        );
      }
      if (actions.onRemove) {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              text: true,
              type: 'error',
              onClick: () => actions.onRemove?.(row)
            },
            () => '删除'
          )
        );
      }
      if (actions.onUnlink) {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              text: true,
              type: 'error',
              onClick: () => actions.onUnlink?.(row)
            },
            () => '移出实例'
          )
        );
      }
      return h('div', { class: 'okr-row-actions', style: context.actionStyle }, buttons);
    }
  });

  return columns;
}

/**
 * 任务列表页的**列定义工厂**
 *
 * 20261108-chenweihua：把 {@code views/list/index.vue} 里内联的 `allColumns` 抽成共享件。
 *
 * <p>
 * 抽它的原因：超级表单实例详情页的「任务」tab 要显示**和任务管理列表页一模一样**的表格
 * （同样的列、同样的状态标签、同样的优先级标签、同样的标题跳转），
 * 但数据源是「本实例内新建的任务」。
 *
 * <p>
 * 两边各写一份列定义必然漂移：任务管理页加一列，实例 tab 不会跟着加；
 * 更糟的是两边的「标题」跳转路由、`TaskStatusTag` 的状态文案会各写各的。
 *
 * <p>
 * 抽取后：**列定义只有这一份**，任务管理页与实例 tab 共用；
 * 任务管理页的行为完全不变（字段权限过滤仍留在它自己的 `columns` computed 里）。
 */
import { h } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';
import type { Task } from '@/types/api/collab-task';

export interface TaskListColumnContext {
  /**
   * 标题点击的跳转目标。
   * <p>
   * 默认跳任务详情页；实例 tab 里同样跳任务详情（任务本体是同一条记录），
   * 所以不传时用默认行为即可。
   */
  onOpenDetail?: (row: Task) => void;
  /**
   * 是否显示勾选列。
   * <p>
   * 默认 false：勾选列只服务列表页的批量编辑，
   * 没有批量操作入口的场景显示它就是给用户一个点不动的空壳。
   */
  selection?: boolean;
  /**
   * 结项汇报入口。
   * <p>
   * 系统里「完成」的权威口径是负责人结项汇报（不是直接把状态改成 DONE），
   * 所以「完成」必须回到结项弹窗去做，不能在列表里直接改状态。
   * 不传则不渲染该按钮（任务管理列表页原样）。
   */
  onFinish?: (row: Task) => void;
  /**
   * 「移出实例」：只解除实例与任务的关联，任务本身保留
   * （任务可能还被别处引用，从系统里删掉是错的）。
   * 不传则不渲染该按钮。
   */
  onUnlink?: (row: Task) => void;
  /**
   * 是否启用服务端排序（P1-10）。
   * <p>
   * 仅列表页开启：排序由调用方接 @update:sorter 走 orderBy/orderDir 白名单；
   * 其它复用场景（实例 tab）没有排序处理器，开了会是点不动的空壳。
   */
  sortable?: boolean;
}

/**
 * 生成任务列表的全量列定义。
 * <p>
 * 注意：字段权限过滤（普通成员不可见「项目」与「工时」）不在这里做 ——
 * 那是任务管理页自己的 `canField` 判定，实例 tab 没有那套角色上下文。
 */
export function createTaskListColumns(context: TaskListColumnContext = {}): DataTableColumns<Task> {
  const router = useRouter();
  const openDetail =
    context.onOpenDetail ?? ((row: Task) => router.push({ name: 'collab-task_report_detail', params: { id: row.id } }));

  const columns: DataTableColumns<Task> = [];
  if (context.selection) {
    columns.push({ type: 'selection', width: 40 });
  }
  columns.push(
    { title: '编号', key: 'code', width: 100 },
    {
      title: '标题',
      key: 'title',
      minWidth: 200,
      ellipsis: { tooltip: true },
      render: r =>
        h(
          'a',
          {
            style: 'cursor:pointer;color:#2080f0',
            onClick: () => openDetail(r)
          },
          r.title
        )
    },
    { title: '状态', key: 'status', width: 100, render: r => h(TaskStatusTag, { status: r.status }) },
    { title: '优先级', key: 'priority', width: 90, render: r => h(TaskPriorityTag, { priority: r.priority }) },
    { title: '负责人', key: 'assigneeName', width: 90, render: r => r.assigneeName || '未分配' },
    { title: '类型', key: 'type', width: 80 },
    { title: '项目', key: 'projectName', width: 110 },
    { title: '计划开始', key: 'planStart', width: 110 },
    { title: '计划截止', key: 'planEnd', width: 110 },
    { title: '工时(h)', key: 'estHours', width: 80 },
    { title: '进度(%)', key: 'progress', width: 80 },
    { title: '创建时间', key: 'createTime', width: 140 }
  );
  // 操作列只在调用方给了动作回调时才出现：任务管理列表页没有操作列，
  // 凭空加一列空壳只会让人以为有功能却点不动
  if (context.onFinish || context.onUnlink) {
    columns.push({
      title: '操作',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: r =>
        // 20261108-chenweihua：文字按钮间距由 4px 放大到 12px（浏览器批注）
        h(NSpace, { size: 12, wrap: false }, () => {
          const buttons = [];
          if (context.onFinish) {
            buttons.push(
              h(
                NButton,
                {
                  size: 'tiny',
                  quaternary: true,
                  type: 'success',
                  onClick: () => context.onFinish?.(r)
                },
                { default: () => '完成' }
              )
            );
          }
          if (context.onUnlink) {
            buttons.push(
              h(
                NButton,
                {
                  size: 'tiny',
                  quaternary: true,
                  type: 'error',
                  onClick: () => context.onUnlink?.(r)
                },
                { default: () => '移出实例' }
              )
            );
          }
          return buttons;
        })
    });
  }
  if (context.sortable) {
    const sortKeys = new Set(['status', 'priority', 'planEnd', 'progress', 'createTime']);
    columns.forEach(c => {
      if (sortKeys.has((c as { key?: string }).key || '')) {
        (c as { sorter?: boolean }).sorter = true;
      }
    });
  }
  return columns;
}

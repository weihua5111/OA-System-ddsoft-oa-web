/**
 * CRM 批量删除（列表底栏「更多操作⌄ → 删除记录」）
 *
 * 20261105-chenweihua：原型 9 个列表页的底栏「更多操作⌄」里都有一项「删除记录」，
 * 与「置顶记录」并列，都是**对勾选行生效**的批量动作。
 *
 * <p>后端没有批量删除端点（契约 §4.x 只有单条 `/{id}/remove`），
 * 所以这里并发逐条删：用 {@link Promise.allSettled} 是为了「一条失败不拖垮整批」，
 * 失败条数如实报出来 —— 静默吞掉会让用户以为全删掉了。
 *
 * <p>抽成 composable：8 个列表页的这段逻辑完全一样，各写一遍必然走样
 * （有的报「已删除 N 条」，有的报「已删除 N 条线索」）。
 */
import { useDialog, useMessage } from 'naive-ui';

interface Options {
  /** 资源域名（customer / lead / opportunity / order / payment） */
  domain: string;
  /** 记录名（用于提示文案，如「客户」「线索」） */
  label: string;
  /** 逐条删除的函数 */
  removeOne: (id: string) => Promise<unknown>;
  /** 写操作完成后的回调（清勾选 + 刷新） */
  onWrite: () => void;
}

export interface CrmBatchRemoveActions {
  /** 批量删除勾选行 */
  removeSelected: (ids: string[]) => void;
}

export function useCrmBatchRemove(options: Options): CrmBatchRemoveActions {
  const message = useMessage();
  const dialog = useDialog();

  return {
    removeSelected: ids => {
      if (!ids.length) {
        message.warning('至少需选择1条数据');
        return;
      }
      dialog.warning({
        title: `删除${options.label}`,
        content: `确认删除勾选的 ${ids.length} 条${options.label}？删除后不可恢复。`,
        positiveText: '确认删除',
        negativeText: '取消',
        onPositiveClick: async () => {
          const results = await Promise.allSettled(ids.map(id => options.removeOne(id)));
          const failed = results.filter(item => item.status === 'rejected').length;
          if (failed) {
            message.warning(`已删除 ${ids.length - failed} 条，${failed} 条删除失败（原因见全局提示）`);
          } else {
            message.success(`已删除 ${ids.length} 条${options.label}`);
          }
          options.onWrite();
        }
      });
    }
  };
}

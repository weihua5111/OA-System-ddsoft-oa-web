/**
 * 客户详情页签的批量删除
 *
 * 20261029-chenweihua：原型的记录页签工具栏都有一个「删除」按钮，删的是**勾选行**。
 * 六个页签都要这个动作 —— 各写一遍就会出现「有的页签能删、有的页签点了没反应」。
 */
import { useDialog, useMessage } from 'naive-ui';

interface RemoveCheckedParams {
  /** 已勾选的主键 */
  keys: string[];
  /** 记录类型名（提示语里用） */
  label: string;
  /** 删除单条记录 */
  remove: (id: string) => Promise<void>;
  /** 删除成功后刷新列表 */
  onDone?: () => void;
}

/** 批量删除页签里的勾选行 */
export function useCustomerDetailRemove() {
  const dialog = useDialog();
  const message = useMessage();

  /** 批量删除 */
  function removeChecked(params: RemoveCheckedParams): void {
    if (!params.keys.length) {
      message.warning('请先勾选要删除的记录');
      return;
    }
    dialog.warning({
      title: `删除${params.label}`,
      content: `确认删除勾选的 ${params.keys.length} 条${params.label}？删除后不可恢复。`,
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await Promise.all(params.keys.map(id => params.remove(id)));
          message.success(`${params.label}已删除`);
          params.onDone?.();
        } catch {
          // 20261029-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
        }
      }
    });
  }

  return { removeChecked };
}

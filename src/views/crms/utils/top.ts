/**
 * CRM 置顶动作（BP-14）
 *
 * 20261105-chenweihua：原型 9 个列表页的行内都有「置顶」按钮、底栏「更多操作⌄」里都有
 * 「置顶记录」—— 两者是**同一个动作**：改记录上的 is_top 标记，置顶的记录在列表里排最前。
 *
 * <p>抽成 composable 而不是每页各写一遍的原因：8 个页面的行内按钮、底栏下拉项、
 * 成功提示文案完全一样，各写一遍必然出现「客户页能取消置顶、线索页只能置顶」的走样。
 *
 * <p>口径：置顶是**全局标记**（与 is_key 重点客户同性质），不是「个人置顶」——
 * 个人置顶需要「置顶记录表 + 列表排序用 EXISTS 子查询」，与 CRM 域「零裸 SQL / 零 XML」
 * 的硬约束冲突；标志位列可以直接用 LambdaQueryWrapper 排序。
 * 口径写在迁移 V20261105_01__crm_top_flag.sql 的注释里，将来可升级为个人置顶。
 */
import { useMessage } from 'naive-ui';
import { setCrmTop } from '@/service/api/crms';

interface Options {
  /** 资源域名（customer / lead / opportunity / order / payment） */
  domain: string;
  /** 写操作完成后的回调（各页的刷新方式不同：store.bump() 或 loadData()） */
  onWrite: () => void;
  /** 记录名（用于提示文案，如「客户」「线索」） */
  label: string;
}

/** 带置顶标记的记录行 */
interface TopRow {
  id: string;
  isTop?: boolean | null;
}

export interface CrmTopActions {
  /** 行内「置顶 / 取消置顶」：按当前状态取反 */
  toggleTop: (row: TopRow) => void;
  /** 底栏「置顶记录」：对勾选行批量置顶 */
  topSelected: (ids: string[]) => void;
  /** 底栏「取消置顶」：对勾选行批量取消置顶 */
  untopSelected: (ids: string[]) => void;
}

export function useCrmTop(options: Options): CrmTopActions {
  const message = useMessage();

  /**
   * 批量置顶 / 取消置顶。
   *
   * @param ids 目标主键集合
   * @param top true 置顶 / false 取消置顶
   */
  async function applyTop(ids: string[], top: boolean): Promise<void> {
    if (!ids.length) {
      message.warning('至少需选择1条数据');
      return;
    }
    try {
      const count = await setCrmTop(options.domain, ids, top);
      message.success(top ? `已置顶 ${count} 条${options.label}` : `已取消置顶 ${count} 条${options.label}`);
      options.onWrite();
    } catch {
      // 20261105-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
    }
  }

  return {
    toggleTop: row => {
      applyTop([row.id], !row.isTop).catch(() => undefined);
    },
    topSelected: ids => {
      applyTop(ids, true).catch(() => undefined);
    },
    untopSelected: ids => {
      applyTop(ids, false).catch(() => undefined);
    }
  };
}

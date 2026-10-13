/**
 * 乐观锁冲突的处置决策（纯函数，可测）。
 *
 * 20261013-chenweihua
 *
 * 为什么把它抽出来：冲突处置牵涉「要不要重试 / 要不要换票 / 要不要丢基线」三件事，
 * 每一件写反都不报错、只是静默丢用户数据或把一次失败放大成两次，
 * 而这些逻辑原先埋在 useDocumentSession 的闭包里，测不到。
 *
 * 背景（实测 08:46-08:47）：库里 revision 被推进到 6，浏览器仍持 5，
 * 于是保存报「该页面已被其他会话修改，请刷新后重试」，且**反复点保存永远不会成功**。
 */

import { isStudioRevisionConflict } from './message';

/** 冲突时对某一页应采取的动作 */
export interface ConflictPageAction {
  pageId: string;
  /** 本机当前持有的版本号 */
  localRevision: number | undefined;
  /** 服务端权威版本号（读不到时为 null） */
  serverRevision: number | null;
  /** 是否需要写回本机版本号 */
  shouldRealign: boolean;
  /**
   * 是否要丢弃差分基线。
   *
   * 必须丢：基线是「上次成功落库的内容」。版本号已经落后于服务端，说明这中间
   * 服务端被别人改过；继续拿旧基线算补丁，算出来的 diff 是相对一个已经不存在的
   * 版本，漏掉的节点会被当成「服务端没有」而静默丢弃 —— 用户改动无声消失。
   */
  shouldDropBaseline: boolean;
}

export interface ConflictPlan {
  /** 本次是否为乐观锁冲突（决定要不要走这套处置） */
  isConflict: boolean;
  /** 逐页动作；非冲突时为空数组 */
  pages: ConflictPageAction[];
  /** 是否提示用户「再点一次保存即可」 */
  hintRetrySucceeds: boolean;
}

/**
 * 依据一轮保存的错误与各页版本号，算出冲突后该做什么。
 *
 * @param cause 本轮 save 抛出的**真实**错误（不是字符串，也不是猜出来的全局状态）
 * @param revisions 本机各页版本号
 * @param serverLookup 读服务端权威版本号；读不到返回 null（此时保持原状，不更差）
 */
export async function planRevisionConflict(
  cause: unknown,
  revisions: Record<string, number | undefined>,
  serverLookup: (pageId: string) => Promise<number | null>
): Promise<ConflictPlan> {
  if (!isStudioRevisionConflict(cause)) {
    return { isConflict: false, pages: [], hintRetrySucceeds: false };
  }

  const targets = Object.keys(revisions).filter(id => revisions[id] !== undefined);
  // 并发读：各页互不依赖，且逐页 try/catch 已隔离单个失败
  const pages: ConflictPageAction[] = await Promise.all(
    targets.map(async pageId => {
      const serverRevision = await serverLookup(pageId);
      const changed = serverRevision !== null && serverRevision !== revisions[pageId];
      return {
        pageId,
        localRevision: revisions[pageId],
        serverRevision,
        shouldRealign: changed,
        shouldDropBaseline: changed
      };
    })
  );
  // 只有真的换到了新票号，下一次保存才可能成功 —— 否则仍会撞同一张过期票。
  const hintRetrySucceeds = pages.some(page => page.shouldRealign);
  return { isConflict: true, pages, hintRetrySucceeds };
}

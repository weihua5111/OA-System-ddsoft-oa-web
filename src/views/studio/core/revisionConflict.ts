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

/** 一次保存尝试的结果 */
export interface SaveAttemptOutcome {
  /** 这一轮是否已落库 */
  saved: boolean;
  /** 这一轮的错误（saved 为 true 时为 null） */
  cause: unknown;
}

/** 冲突重试编排所需的依赖（全部注入，便于单测驱动） */
export interface ConflictRetryDeps {
  /** 执行一轮保存；契约与 autosave 的 save 一致：成功即落库，失败抛/返回错误 */
  saveOnce: (attempt: number) => Promise<SaveAttemptOutcome>;
  /** 撞冲突后换票；返回 false 表示换不到（后端不可达），应停止重试 */
  realign: (cause: unknown) => Promise<boolean>;
  /** 最多尝试几轮 */
  maxAttempts: number;
}

/**
 * 显式保存的编排：**落库才算成功**，撞冲突自动换票重试。
 *
 * 20261013-chenweihua：用户要求「后台通，点保存就必须存进去」。
 * 原实现撞乐观锁只提示「请刷新后重试」，把可自愈的状态问题甩给用户。
 *
 * 三条停止条件，缺一不可：
 * ① 这一轮落库了 ⇒ 立即返回成功；
 * ② 不是冲突（网络不可达 / 后端 5xx / 登录态失效）⇒ 重试无意义，立即返回失败；
 * ③ 换不到票（读不到权威版本）⇒ 下一轮必然还撞同样的票，立即返回失败。
 *
 * 为什么换票后**通常一轮就够**：冲突唯一的可自愈形态是「本机版本号过期」。
 * 换成服务端权威票号后，只要这两轮之间没有第三方写入，下一次必然落库。
 * 仍失败说明真并发分歧 —— 那时要让人裁决，无界重试只会把后端打成 spin。
 */
export async function saveWithConflictRetry(deps: ConflictRetryDeps): Promise<boolean> {
  const max = Math.max(1, deps.maxAttempts);
  // 串行是**语义要求**，不是写法偏好：每一轮都要等上一轮的结果才知道该不该换票，
  // 而换票改的就是乐观锁版本号 —— 并发执行会让两轮拿着同一张票同时提交，
  // 第二轮必然又撞锁，把「重试」变成「并发重复写」。因此这里豁免 no-await-in-loop。
  for (let attempt = 1; attempt <= max; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    const outcome = await deps.saveOnce(attempt);
    if (outcome.saved) return true;
    if (!isStudioRevisionConflict(outcome.cause)) return false;
    if (attempt >= max) break;
    // eslint-disable-next-line no-await-in-loop
    if (!(await deps.realign(outcome.cause))) return false;
  }
  return false;
}

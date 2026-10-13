/**
 * 20261013-chenweihua: SQL 结果表格的分页可见性策略（FE4.3 阻断缺陷修复）
 *
 * <p>🔴 背景：{@code ResultTable.vue} 曾用 {@code pageRows.length > pageSize} 决定是否渲染分页器。
 * 这在服务端分页下<b>恒为假</b> —— {@code pageRows} 要么就是本页的 pageSize 行，
 * 要么是前端切片后的 &lt;= pageSize 行，永远超不过 {@code pageSize}。
 * 于是万行查询执行后用户只看得到第 1 页，且没有任何翻页入口。</p>
 *
 * <p>🔴 但也不能直接改成「{@code total > pageSize} 就渲染」：实测后端的 {@code total}
 * 语义是「读到本页为止的累计行数」（{@code = (2 * pageNum - 1) * pageSize}），
 * 而不是结果集的真实总数。它<b>偏小</b>（真实 10000 行、第 1 页只报 50），
 * 直接用它算总页数会得到「第 1 页就是最后一页」这种同样致命的结论；
 * 它也会<b>虚高</b>（10 行的小结果集翻到第 2 页，{@code rows=0} 却报 {@code total=60}）。
 * 也就是说后端 {@code total} 在两个方向都不可信，不能作为「是否还有下一页」的判据。</p>
 *
 * <p><b>本模块采取的策略：服务端分页下，唯一可信的「还有下一页」信号是「本页取满了」。</b>
 * 后端按 {@code offset/pageSize} 逐页取数，只有真的把结果集读完了才会返回不满一页的行。
 * 因此：</p>
 * <ul>
 *   <li>本页行数 == pageSize → 后端是因为「本页读满」而停的，后面<b>可能</b>还有 → 渲染分页器</li>
 *   <li>本页行数 &lt; pageSize → 后端把结果集读完了，这是最后一页 → 不渲染</li>
 * </ul>
 *
 * <p><b>取舍（明确的已知代价）：</b>真实总行数恰好是 pageSize 整数倍时，最后一页也是满页，
 * 会多出一个「下一页」入口；点进去后端返回 0 行，父组件据此把页码收敛回真实末页。
 * 这是「宁可多给一个入口、点进去自我纠正」，
 * 而不是「因为总数不确定就不给入口」—— 后者正是本次要修的阻断缺陷。</p>
 *
 * <p>与 {@code sqlAnalyzer.ts} 同理，刻意写成<b>纯函数、无 Vue 依赖</b>：
 * 这段判定决定用户能否看到数据，必须能被单测逐条钉死。</p>
 *
 * @author chenweihua
 * @date 2026-10-13
 */

/** 单页数据快照 */
export interface ResultPageSnapshot {
  /** 每页行数 */
  pageSize: number;
  /**
   * 参与判定的行数。
   *
   * <p>⚠️ 两种模式下含义不同，调用方必须自己选对：
   * 服务端分页传「本页返回的行数」，前端分页传「已加载到前端的总行数」。</p>
   */
  rowCount: number;
  /**
   * 是否处于「前端分页」模式。
   *
   * <p>为 true 时后端一次性返回了全部（被截断的）行，分页由前端切片完成，
   * 此时判据是「已加载行数是否超过一页」而不是「本页是否读满」。</p>
   */
  clientSide: boolean;
}

/** 分页策略判定结果 */
export interface ResultPageAnalysis {
  /** 是否渲染分页器 */
  showPagination: boolean;
}

/**
 * 判定分页器是否该渲染。
 *
 * @param page 页面快照
 * @returns 分页可见性判定
 */
export function analyzePage(page: ResultPageSnapshot): ResultPageAnalysis {
  const { pageSize, rowCount, clientSide } = page;

  // pageSize 非法（0 / 负数 / NaN）时无法判定「读满」，保守当作末页，避免出现死入口
  if (!Number.isFinite(pageSize) || pageSize <= 0) {
    return { showPagination: false };
  }

  // 前端分页：数据已在手里，超过一页就分页；否则只有一页，不渲染
  if (clientSide) {
    return { showPagination: rowCount > pageSize };
  }

  // 服务端分页：只有「读满」才说明后端可能还有下一页。
  // 🔴 不能用后端 total 判断，见文件头注释。
  return { showPagination: rowCount >= pageSize };
}

/**
 * 推导喂给 naive-ui 分页器的总页数。
 *
 * <p>🔴 不使用后端 {@code total}（语义不可信，见文件头注释）。总数未确认时
 * 返回 {@code page + 1}：先给一个「下一页」入口，让用户能一直往前翻；
 * 翻到不满页时父组件会锁定真实总数，本函数随即收敛为精确页数。</p>
 *
 * @param params.page 当前页码
 * @param params.pageSize 每页行数
 * @param params.confirmedTotal 已确认的精确总行数；null / 非正数表示未知
 * @returns 总页数，至少为 1
 */
export function resolvePageCount(params: { page: number; pageSize: number; confirmedTotal: number | null }): number {
  const { page, pageSize, confirmedTotal } = params;

  if (Number.isFinite(pageSize) && pageSize > 0) {
    if (confirmedTotal !== null && Number.isFinite(confirmedTotal) && confirmedTotal > 0) {
      return Math.max(1, Math.ceil(confirmedTotal / pageSize));
    }
    // 总数未知：多给一页作为探测入口，点进去若已到末尾会被收敛回来
    return Math.max(1, page + 1);
  }

  return 1;
}

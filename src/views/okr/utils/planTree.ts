/**
 * 计划层四级列表的纯计算模块
 *
 * 开发时间：2026-11-10 作者：chenweihua
 *
 * 【为什么单独成文件】四级合并表格的「拍平成行 + 算合并跨度」是有逻辑的纯函数，
 * 放进 SFC 里既没法单测也容易和渲染细节缠在一起。这里只管数据形状，
 * 页面拿到 `PlanRow[]` 和四组 `spans` 数组直接画表格即可。
 *
 * 【为什么要拍平】后端 `GET /okr/plan/tree` 返回的是嵌套树（周期→目标→KR→计划→任务），
 * 而 HTML 表格要的是行 + rowspan。一次遍历把树压成行，渲染侧没有任何递归组件，
 * 也不会因为层级嵌套产生几十个子组件实例（时间 O(总任务数)，一次分配）。
 *
 * 🔴 【关键约定：每行都带上所有祖先字段】
 * 合并单元格只渲染「组内第一行」那一格，所以首行必须有值。
 * 若只在首见时写名称、任务行留空，多任务组的第一个任务行会把上层列渲染成空白。
 * 因此 flatten 自顶向下把周期/目标/KR/计划名与计划窗口一路复制进每一行，
 * 页面侧不需要知道自己在组的第几行。
 *
 * 【序号怎么来的】图里的 `1.1.1.1` 是「同级序号」拼出来的展示值：
 * 目标在本周期内第几个、KR 在本目标内第几个、计划第几个、任务第几个。
 * 不落库（后端同理不存 plan_no），删一行/插一行前端永远与界面一致。
 */
import type { OkrCheckinPlanOption, OkrPlanStatus, OkrPlanTreeView } from '@/types/api/okr';
import type { GanttTask } from '@/components/business/gantt';

/**
 * 计划树 → `krId → 打卡计划下拉项`。
 *
 * 打卡页要在待打卡的 KR 之间来回切，逐条 KR 拉一次计划就是 N+1；
 * 整棵 `/okr/plan/tree` 一次取回后在这里就地拍平（O(计划数)，一次遍历，不产生中间数组）。
 * 没拆计划的 KR 不会出现在 Map 里 —— 调用方取到 `undefined` 当作空数组，
 * 界面上「支撑计划」一行直接不出现，历史 KR 的打卡入口一字不变。
 */
export function buildCheckinPlanOptions(tree: OkrPlanTreeView | null | undefined): Map<string, OkrCheckinPlanOption[]> {
  const map = new Map<string, OkrCheckinPlanOption[]>();
  (tree?.cycles ?? []).forEach(cycle =>
    cycle.objectives.forEach(objective =>
      objective.krs.forEach(kr =>
        map.set(
          kr.krId,
          kr.plans.map(plan => ({
            label: plan.title,
            value: plan.planId,
            tasks: plan.tasks.map(task => ({ label: task.title, value: task.taskId }))
          }))
        )
      )
    )
  );
  return map;
}

/** 状态标签的配色档位（与 naive-ui `NTag` 的 type 一一对应） */
export type StatusTone = 'default' | 'info' | 'success' | 'error';

/** 计划状态展示文案与配色（状态由后端按该计划下任务派生，前端不再算一遍） */
const PLAN_STATUS_META: Record<OkrPlanStatus, { label: string; tone: StatusTone }> = {
  not_started: { label: '未开始', tone: 'default' },
  in_progress: { label: '进行中', tone: 'info' },
  completed: { label: '已完成', tone: 'success' },
  overdue: { label: '已超期', tone: 'error' }
};

/**
 * 计划状态的展示取值。
 *
 * 20261110-chenweihua（审计 B11）：改成函数取值，调用方不再 `PLAN_STATUS_META[status].tone` 直接下标。
 * `OkrPlanStatus` 这个联合类型只约束得住前端自己的代码：后端新增一个状态、或某行带回 null 时，
 * 下标拿到的是 undefined，模板上 `.tone` 当场报错，一整张计划卡（甘特里是一整段行）直接渲染失败。
 * 兜底不猜语义 —— 原样显示后端给的状态码 + 中性配色，让人看得见异常而不是页面崩掉。
 * 风格与同文件 {@link taskStatusMeta} 一致。
 */
export function planStatusMeta(status: OkrPlanStatus | null | undefined): { label: string; tone: StatusTone } {
  return (status && PLAN_STATUS_META[status]) || { label: status ?? '—', tone: 'default' };
}

/** 一行 = 一个叶子；叶子缺失时退化为「计划级 / KR 级 / 目标级」占位行，保证上层信息不丢 */
export interface PlanRow {
  /** v-for 的稳定 key：分组键 + 任务序号，同一任务挂多处时也唯一 */
  rowKey: string;
  /** 序号列：最深真实层级的编号（有任务=四位，仅计划=三位，仅 KR=两位，仅目标=一位） */
  seqNo: string;
  cycleName: string;
  periodLabel: string | null;
  objectiveName: string;
  krName: string;
  planName: string;
  /** 计划窗口起止：开始/结束两列与「计划」列同步做合并单元格 */
  startDate: string | null;
  endDate: string | null;
  /** 空串表示这是占位行（该层以下没有数据） */
  taskName: string;
  taskOwner: string | null;
  /** 状态列：有任务取任务状态，计划占位行取计划状态，KR 以上留空 */
  statusLabel: string;
  statusTone: StatusTone;
  /** 合并分组键：同组必须连续，flatten 按父→子顺序生成，天然满足 */
  cycleKey: string;
  objectiveKey: string;
  krKey: string;
  planKey: string;
}

/** 组装一行的入参：分组键 + 四层展示值 + 可选叶子，字段与 PlanRow 同名，只做透传 */
interface RowInput {
  rowKey: string;
  seqNo: string;
  cycleKey: string;
  objectiveKey: string;
  krKey: string;
  planKey: string;
  cycleName: string;
  periodLabel: string | null;
  objectiveName: string;
  krName: string;
  planName: string;
  startDate: string | null;
  endDate: string | null;
  /** 任务叶子；缺省即占位行，状态列改用 `planStatus` */
  task?: { name: string; owner: string | null; label: string; tone: StatusTone };
  /** 计划级占位行的状态（KR/目标级占位行不传，状态列留空） */
  planStatus?: OkrPlanStatus;
}

/** 状态列取值：任务优先 → 计划状态 → 留空（避免嵌套三元） */
function rowStatus(input: RowInput): { label: string; tone: StatusTone } {
  if (input.task) return { label: input.task.label, tone: input.task.tone };
  if (input.planStatus) return planStatusMeta(input.planStatus);
  return { label: '', tone: 'default' };
}

/** 把 RowInput 摊成 PlanRow：字段一一对应，无分支、无额外计算 */
function row(input: RowInput): PlanRow {
  const status = rowStatus(input);
  return {
    rowKey: input.rowKey,
    seqNo: input.seqNo,
    cycleName: input.cycleName,
    periodLabel: input.periodLabel,
    objectiveName: input.objectiveName,
    krName: input.krName,
    planName: input.planName,
    startDate: input.startDate,
    endDate: input.endDate,
    taskName: input.task?.name ?? '',
    taskOwner: input.task?.owner ?? null,
    statusLabel: status.label,
    statusTone: status.tone,
    cycleKey: input.cycleKey,
    objectiveKey: input.objectiveKey,
    krKey: input.krKey,
    planKey: input.planKey
  };
}

/**
 * 给合并单元格算跨度：组内第一行 = 组长度，其余行 = 0（渲染时整格跳过）。
 * 单遍 O(n)，依赖 flatten 保证的「同组连续」。
 */
export function mergeSpans(rows: PlanRow[], key: (row: PlanRow) => string): number[] {
  const spans = Array.from({ length: rows.length }, () => 0);
  let start = 0;
  for (let i = 1; i <= rows.length; i += 1) {
    if (i === rows.length || key(rows[i]) !== key(rows[start])) {
      spans[start] = i - start;
      start = i;
    }
  }
  return spans;
}

/** 任务状态只读快照 → 文案与配色：已完成优先，其次超期，其余按进行中 */
function taskStatusMeta(
  statusLabel: string | null,
  finished: boolean,
  overdue: boolean
): { label: string; tone: StatusTone } {
  if (finished) return { label: statusLabel ?? '已完成', tone: 'success' };
  if (overdue) return { label: statusLabel ?? '已超期', tone: 'error' };
  return { label: statusLabel ?? '进行中', tone: 'info' };
}

/**
 * 把后端树拍平成表格行。
 *
 * 顺序：周期 → 目标 → KR → 计划 → 任务；每层内部编号从 1 起，
 * 目标编号按「本周期内第几个目标」计（与截图口径一致）。
 * 缺下层的节点出占位行，序号停在最深真实层级。
 */
export function flattenPlanTree(tree: OkrPlanTreeView | null | undefined): PlanRow[] {
  const rows: PlanRow[] = [];
  (tree?.cycles ?? []).forEach((cycle, ci) => {
    const cycleNo = ci + 1;
    const cycleKey = `c${cycleNo}`;
    const base = { cycleKey, cycleName: cycle.cycleName, periodLabel: cycle.periodLabel };
    // 空周期：只填周期列，序号停在周期层
    if (!cycle.objectives.length) {
      rows.push(
        row({
          ...base,
          rowKey: `${cycleKey}-empty`,
          seqNo: String(cycleNo),
          objectiveKey: `${cycleKey}-none`,
          krKey: `${cycleKey}-none`,
          planKey: `${cycleKey}-none`,
          objectiveName: '',
          krName: '',
          planName: '',
          startDate: null,
          endDate: null
        })
      );
      return;
    }
    cycle.objectives.forEach((objective, oi) => {
      const objectiveNo = oi + 1;
      const objectiveKey = `${cycleKey}-o${objectiveNo}`;
      const objBase = { ...base, objectiveKey, objectiveName: objective.name };
      // 目标下没有 KR：一行目标级占位行，时间列回落目标窗口
      if (!objective.krs.length) {
        rows.push(
          row({
            ...objBase,
            rowKey: `${objectiveKey}-empty`,
            seqNo: String(objectiveNo),
            krKey: `${objectiveKey}-none`,
            planKey: `${objectiveKey}-none`,
            krName: '',
            planName: '',
            startDate: objective.startDate,
            endDate: objective.endDate
          })
        );
        return;
      }
      objective.krs.forEach((kr, ki) => {
        const krNo = ki + 1;
        const krKey = `${objectiveKey}-k${krNo}`;
        const krBase = { ...objBase, krKey, krName: kr.title };
        // 🔴 `plan_id` 为空的历史关联**不进这棵树**（后端只按 fe_okr_plan 出计划行），
        // 那些任务在 KR 详情的「关联任务」里看；KR 完全没有计划时出 KR 级占位行。
        if (!kr.plans.length) {
          rows.push(
            row({
              ...krBase,
              rowKey: `${krKey}-empty`,
              seqNo: `${objectiveNo}.${krNo}`,
              planKey: `${krKey}-none`,
              planName: '',
              startDate: null,
              endDate: null
            })
          );
          return;
        }
        kr.plans.forEach((plan, pi) => {
          const planNo = pi + 1;
          const planKey = `${krKey}-p${planNo}-${plan.planId}`;
          const planBase = {
            ...krBase,
            planKey,
            planName: plan.title,
            startDate: plan.startDate,
            endDate: plan.endDate
          };
          const seqPrefix = `${objectiveNo}.${krNo}.${planNo}`;
          // 有计划无任务：计划级占位行，状态列显示计划自身状态
          if (!plan.tasks.length) {
            rows.push(row({ ...planBase, rowKey: `${planKey}-plan`, seqNo: seqPrefix, planStatus: plan.status }));
            return;
          }
          plan.tasks.forEach((task, ti) => {
            const meta = taskStatusMeta(task.statusLabel, task.finished, task.overdue);
            rows.push(
              row({
                ...planBase,
                rowKey: `${planKey}-t${ti}`,
                seqNo: `${seqPrefix}.${ti + 1}`,
                task: { name: task.title, owner: task.ownerName, label: meta.label, tone: meta.tone }
              })
            );
          });
        });
      });
    });
  });
  return rows;
}

/**
 * 合并单元格的四组跨度：周期列、目标列、KR 列、计划列（计划跨度同时驱动开始/结束两列）。
 *
 * 放 computed 里一次算好，渲染只做 O(1) 取值；rows 上限就是任务总数，四遍单趟扫描开销可忽略。
 */
export function buildSpans(rows: PlanRow[]) {
  return {
    cycle: mergeSpans(rows, r => r.cycleKey),
    objective: mergeSpans(rows, r => r.objectiveKey),
    kr: mergeSpans(rows, r => r.krKey),
    plan: mergeSpans(rows, r => r.planKey)
  };
}

/* ==================== 时间线视图（同一棵树换一种画法） ==================== */

/**
 * 把树映射成 `@svar-ui/vue-gantt` 的扁平任务数组。
 *
 * 【层级怎么定】目标/KR/计划 = `summary`（时间条由子节点自动包络），任务 = `task`，
 * 里程碑任务 = `milestone`（画成菱形）。id 加层级前缀：雪花 id 只在**同域内**唯一，
 * 计划与任务分属两张表，前缀一挂就不可能撞号。
 *
 * 【为什么起止要做包络】`fe_okr_plan` 与任务的计划日期都是选填，
 * 但甘特库要求每条都有 start/end。这里按「计划窗口 ∪ 其下任务日期」取 min/max，
 * 既不会漏掉「任务超出计划窗口」的视觉信号，也不会在缺日期时报错渲染不出。
 * 兜底的兜底是今天（退化成零宽条），比整图空白好判断。
 *
 * 【只读】拖条改期要回写协同任务域，跨域写是 v3.1 §2 的红线，页面固定 `readonly`。
 */
export function buildGanttTasks(tree: OkrPlanTreeView | null | undefined): GanttTask[] {
  const items: GanttTask[] = [];
  (tree?.cycles ?? []).forEach(cycle => {
    cycle.objectives.forEach(objective => {
      const objectiveId = `o-${objective.objectiveId}`;
      /**
       * 目标条窗口（20261110-chenweihua 纠正）：
       * 旧写法是 `toDate(startDate) / toDate(endDate)`，而 toDate 对空值取「今天」，
       * 于是没填起止日期的目标会画出一条**贴在今天**的零宽条 —— 用户看到的是
       * 「这条目标今天才开始」，而真实语义是「日期待定」。
       * 现改为逐级包络：目标自身日期 → 其下所有计划/任务日期的 min/max → 今天（最后的防崩兜底）。
       * 与 KR 条、计划条同源的 `bounds()` 口径，三级的缺日期行为终于一致。
       */
      const objectiveBounds: [Date, Date] = bounds(
        [objective.startDate, objective.endDate],
        bounds(
          objective.krs.flatMap(kr =>
            kr.plans.flatMap(plan => [
              plan.startDate,
              plan.endDate,
              ...plan.tasks.flatMap(task => [task.startDate, task.endDate])
            ])
          ),
          [new Date(), new Date()]
        )
      );
      items.push({
        id: objectiveId,
        text: objective.name,
        start: objectiveBounds[0],
        end: objectiveBounds[1],
        type: 'summary',
        open: true,
        data: { owner: objective.ownerName ?? '—', status: '' }
      });
      objective.krs.forEach(kr => {
        const krId = `k-${kr.krId}`;
        // KR 条 = 其下所有计划窗口的包络；没有计划时回落目标窗口
        const krBounds = bounds(
          kr.plans.flatMap(plan => [plan.startDate, plan.endDate]),
          objectiveBounds
        );
        items.push({
          id: krId,
          parent: objectiveId,
          text: kr.title,
          start: krBounds[0],
          end: krBounds[1],
          type: 'summary',
          open: true,
          progress: kr.progress ?? 0,
          data: { owner: kr.ownerName ?? '—', status: '' }
        });
        kr.plans.forEach(plan => {
          const planId = `p-${plan.planId}`;
          const planBounds = bounds(
            [plan.startDate, plan.endDate, ...plan.tasks.flatMap(t => [t.startDate, t.endDate])],
            krBounds
          );
          const finished = plan.tasks.filter(t => t.finished).length;
          items.push({
            id: planId,
            parent: krId,
            text: plan.title,
            start: planBounds[0],
            end: planBounds[1],
            // 计划下没有任务时它就是末端条，否则由子任务包络
            type: plan.tasks.length ? 'summary' : 'task',
            open: true,
            progress: plan.tasks.length ? Math.round((finished / plan.tasks.length) * 100) : 0,
            data: { owner: '—', status: planStatusMeta(plan.status).label }
          });
          plan.tasks.forEach(task => {
            const taskBounds = bounds([task.startDate, task.endDate], planBounds);
            items.push({
              id: `t-${task.taskId}`,
              parent: planId,
              text: task.title,
              start: taskBounds[0],
              end: taskBounds[1],
              // 后端任务快照没有「里程碑」标记，叶子一律画成条；超期用红色区分
              type: 'task',
              progress: task.finished ? 100 : 0,
              color: task.overdue ? '#EF4444' : undefined,
              data: { owner: task.ownerName ?? '—', status: task.statusLabel ?? '' }
            });
          });
        });
      });
    });
  });
  return items;
}

/** 取一组日期文本的最小/最大值：ISO 日期可按字典序比较，无需解析；全空时用传入的兜底窗口 */
function bounds(values: (string | null | undefined)[], fallback: [Date, Date]): [Date, Date] {
  const dates = values.filter((value): value is string => Boolean(value)).sort();
  if (!dates.length) return fallback;
  return [new Date(dates[0]), new Date(dates[dates.length - 1])];
}

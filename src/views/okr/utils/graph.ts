/**
 * OKR 目标 · 关系图谱数据模型与分层布局（纯函数，无渲染依赖）
 *
 * 20261110-chenweihua：
 * 图谱的目的一句话 —— 围绕「一个目标」把周期 / 父子对齐 / KR / 关联任务 / 项目 / 打卡
 * 一次画全，解决详情页文字表格看不出结构的问题。
 *
 * 为什么不用力导向（force layout）：
 * 力导向每次渲染坐标都在漂，用户没法形成「KR 在右、任务在最右」的稳定心智，
 * 而且节点一多就互相挤压重叠。这里改成 XMind 逻辑图式的固定分层 ——
 *   左列：周期 / 父目标 / 子目标（虚线，表达「对齐关系」）
 *   中央：当前目标
 *   右二列：KR（纵向成块堆叠）
 *   最右列：每条 KR 的项目与任务（实线，表达「执行链路」）
 * 所有坐标在这里一次算完，页面只做 SVG 平移缩放；布局回归可用单测卡住，不必起浏览器。
 *
 * 数据来源全部是现成接口（fetchChainByObjective 一次给全 KR+任务+项目），本模块不取数。
 */
import { CONFIDENCE_LABEL, TASK_LINK_TYPE_LABEL } from '@/types/api/okr';
import type { Confidence, OkrChainView, OkrCycle, OkrObjective } from '@/types/api/okr';

/** 节点类型：决定卡片尺寸、配色与点击后的跳转目标 */
export type GraphNodeKind = 'cycle' | 'objective' | 'keyResult' | 'task' | 'project';

/** 连线类型：cycle/align/sub 是虚线（对齐关系），其余实线（执行链路） */
export type GraphEdgeKind = 'cycle' | 'align' | 'sub' | 'keyResult' | 'task' | 'project';

/** 语义色档，页面侧映射到 var(--okr-*) 变量，组件里禁止出现硬编码色值 */
export type GraphTone = 'primary' | 'success' | 'warning' | 'danger' | 'info';

/** 图谱节点：x/y 是卡片**中心点**（平移缩放时以中心定位比左上角直观） */
export interface GraphNode {
  id: string;
  kind: GraphNodeKind;
  /** 是否当前目标（图谱中心，高亮描边放大） */
  main: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 标题，已按卡片宽度折行（最多 2 行，超出以 … 收尾） */
  titleLines: string[];
  /** 次要说明行（负责人 / 周期区间 / 任务状态等），单行 */
  meta: string;
  /** 0-100 进度条；null 表示该节点没有进度概念（如周期卡） */
  progress: number | null;
  /** 右上角胶囊角标，目前只有 KR 用（打卡次数 + 最近信心度） */
  badge: string | null;
  tone: GraphTone;
  /** 跳转用的业务 id（任务/项目可能同屏重复挂载，节点 id 已按 KR 去重，这里保留真实目标 id） */
  refId: string;
}

/** 连线：端点坐标不存，页面用 from/to 查节点后按「朝目标一侧出发」现算 */
export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  kind: GraphEdgeKind;
  /** 线中点的小字标签（权重 / 支撑 / 里程碑…），空串表示不画 */
  label: string;
}

export interface GraphModel {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** 单条 KR 的打卡聚合（页面侧从 fetchCheckinHistory 归并而来） */
export interface KrCheckinSummary {
  /** 打卡总次数 */
  count: number;
  /** 最近一次打卡的信心度；无打卡记录时 null */
  confidence: Confidence | null;
}

/** 布局入参：一个目标能拿到的全部上下文 */
export interface GraphSource {
  objective: OkrObjective;
  cycle: OkrCycle | null;
  /** 父目标；顶层目标为 null */
  parent: OkrObjective | null;
  /** 子目标列表（同周期内 parentId 命中当前目标的行） */
  children: OkrObjective[];
  /** 后端链路视图：每条 KR + 其任务 + 其项目，已按 sortIndex 排好 */
  chains: OkrChainView[];
  /** 按 keyResultId 索引的打卡聚合；缺 key 视为无打卡 */
  checkinsByKr: Record<string, KrCheckinSummary>;
}

/* ============================== 布局常量 ============================== */

/** 同列卡片间的横向净空 */
const COL_GAP = 120;
/** 右侧 KR 块内 / 块间的纵向净空 */
const ROW_GAP = 18;
/** 左列（父/子/周期）与中央目标之间的纵向净空，比右侧略大让虚线拉得开 */
const SIDE_GAP = 30;

/** 各类型卡片尺寸：宽度决定折行预算，高度决定内部基线 */
const SIZE = {
  cycle: { w: 200, h: 60 },
  objectiveMain: { w: 280, h: 96 },
  objective: { w: 240, h: 76 },
  keyResult: { w: 240, h: 92 },
  leaf: { w: 220, h: 58 }
} as const;

/* ============================== 纯工具 ============================== */

/**
 * 进度归一：后端 write-numbers-as-strings 已在前端服务层归一，
 * 但链路口径多、个别列可能仍为 null/字符串，这里统一钳成 0-100 的 number。
 * （同时也是为了压 buildObjectiveGraph 的圈复杂度：散落 6 处的 `Number(x) || 0` 收口成一个调用）
 */
function toProgress(value: number | string | null | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
}

/**
 * 按 CJK 宽度折行：汉字记 1 个单位、半角字符记 0.55 个单位，
 * 折行预算 = (卡片宽 - 左右内边距 24) / 字号 13，即「一行能放几个汉字」。
 * 攒满 maxLines 后剩余文本全部并入末行省略号；空文本返回 ['']，
 * 保证调用方（SVG tspan）永远至少有一行可画，不必再判空。
 */
export function wrapGraphText(text: string, widthPx: number, maxLines = 2): string[] {
  const budget = (widthPx - 24) / 13;
  const unitOf = (ch: string) => (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.55);
  const lines: string[] = [];
  let line = '';
  let used = 0;
  let truncated = false;
  for (const ch of text) {
    const unit = unitOf(ch);
    // 当前行放不下且行内已有内容才断行；单字符超预算的极端卡宽也保证不产生空行
    if (used + unit > budget && line) {
      lines.push(line);
      line = '';
      used = 0;
      if (lines.length === maxLines) {
        truncated = true;
        break;
      }
    }
    line += ch;
    used += unit;
  }
  if (truncated) {
    lines[maxLines - 1] = `${lines[maxLines - 1]}…`;
  } else if (line) {
    lines.push(line);
  }
  return lines.length > 0 ? lines : [''];
}

/** 截断单行文本（任务/项目/周期标题用，一行放不下就 …） */
function clipGraphText(text: string, widthPx: number): string {
  return wrapGraphText(text, widthPx, 1)[0];
}

/**
 * 进度 → 色档。阈值对齐后端 ScoringEngine 的两段（70 / 40），
 * 保证图谱颜色与详情页「档位」文字不会出现红配绿的打架。
 */
export function progressTone(progress: number | null | undefined): GraphTone {
  if (progress === null || progress === undefined || !Number.isFinite(progress)) return 'info';
  if (progress >= 100) return 'success';
  if (progress >= 70) return 'primary';
  if (progress >= 40) return 'warning';
  return 'danger';
}

/** 任务卡色档：完成绿、逾期红，其余看进度 */
function taskTone(task: { progress: number; finished: boolean; overdue: boolean }): GraphTone {
  if (task.finished || task.progress >= 100) return 'success';
  if (task.overdue) return 'danger';
  return progressTone(task.progress);
}

/** KR 打卡角标文案：无打卡返回 null（不画胶囊） */
function krBadge(summary: KrCheckinSummary | undefined): string | null {
  if (!summary || summary.count <= 0) return null;
  const confidenceText = summary.confidence ? ` · ${CONFIDENCE_LABEL[summary.confidence]}` : '';
  return `${summary.count} 次打卡${confidenceText}`;
}

/* ============================== 主布局 ============================== */

/**
 * 组装图谱模型：生成全部节点（含坐标）与连线。
 *
 * 纵向基准：当前目标固定在 y=0，右侧 KR 块整体以 0 为中心堆叠；
 * 左列父目标贴主目标上沿、子目标贴下沿、周期再往上，保证主目标永远在视觉中心。
 */
export function buildObjectiveGraph(src: GraphSource): GraphModel {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const obj = src.objective;
  const mainW = SIZE.objectiveMain.w;
  const mainH = SIZE.objectiveMain.h;

  // 三列的横向中心一次算死：左列 / KR 列 / 执行列（任务与项目共用一列）
  const krX = mainW / 2 + COL_GAP + SIZE.keyResult.w / 2;
  const leafX = krX + SIZE.keyResult.w / 2 + COL_GAP + SIZE.leaf.w / 2;
  const leftX = -(mainW / 2 + COL_GAP + SIZE.objective.w / 2);

  // ---- 中央：当前目标 ----
  const mainId = `obj-${obj.id}`;
  const mainProgress = toProgress(obj.progress);
  nodes.push({
    id: mainId,
    kind: 'objective',
    main: true,
    x: 0,
    y: 0,
    w: mainW,
    h: mainH,
    titleLines: wrapGraphText(obj.title, mainW),
    meta: [obj.objectiveNo, obj.ownerName ? `负责人 ${obj.ownerName}` : ''].filter(Boolean).join(' · '),
    progress: mainProgress,
    badge: null,
    tone: progressTone(mainProgress),
    refId: obj.id
  });

  // ---- 右侧：KR 块（每条 KR 一块，块内纵向挂项目与任务） ----
  // 先算各块高度才能整体居中；块高 = KR 卡 + 子卡总高 + 块内净空
  const blocks = src.chains.map(chain => {
    const leaves = chain.project ? [chain.project, ...chain.tasks] : chain.tasks;
    const leavesH = leaves.length * SIZE.leaf.h;
    return {
      chain,
      height: SIZE.keyResult.h + (leaves.length > 0 ? ROW_GAP + leavesH + ROW_GAP * (leaves.length - 1) : 0)
    };
  });
  const stackH = blocks.reduce((sum, block) => sum + block.height, 0) + Math.max(0, (blocks.length - 1) * ROW_GAP);
  let cursorY = -stackH / 2;

  for (const block of blocks) {
    const kr = block.chain.keyResult;
    const krProgress = toProgress(kr.progress);
    const krId = `kr-${kr.keyResultId}`;
    nodes.push({
      id: krId,
      kind: 'keyResult',
      main: false,
      x: krX,
      y: cursorY + SIZE.keyResult.h / 2,
      w: SIZE.keyResult.w,
      h: SIZE.keyResult.h,
      titleLines: wrapGraphText(kr.title, SIZE.keyResult.w),
      meta: `当前 ${kr.currentValue} / 目标 ${kr.targetValue}`,
      progress: krProgress,
      badge: krBadge(src.checkinsByKr[kr.keyResultId]),
      tone: progressTone(krProgress),
      refId: kr.keyResultId
    });
    edges.push({ id: `${mainId}->${krId}`, from: mainId, to: krId, kind: 'keyResult', label: `${kr.weight}%` });

    // KR 块内子卡：项目在最上，任务按后端顺序往下排
    let leafY = cursorY + SIZE.keyResult.h + ROW_GAP;
    const pushLeaf = (leaf: Omit<GraphNode, 'x' | 'y'>, kind: GraphEdgeKind, label: string) => {
      nodes.push({ ...leaf, x: leafX, y: leafY + leaf.h / 2 });
      edges.push({ id: `${krId}->${leaf.id}`, from: krId, to: leaf.id, kind, label });
      leafY += leaf.h + ROW_GAP;
    };

    const project = block.chain.project;
    if (project) {
      const projectProgress = toProgress(project.progress);
      pushLeaf(
        {
          id: `proj-${kr.keyResultId}`,
          kind: 'project',
          main: false,
          w: SIZE.leaf.w,
          h: SIZE.leaf.h,
          // 20261110-chenweihua：OkrProjectBrief 的展示名列是 projectName（可空），兜底项目号
          titleLines: [clipGraphText(project.projectName || project.projectNo || '项目', SIZE.leaf.w)],
          meta: [project.statusLabel, `进度 ${projectProgress}%`].filter(Boolean).join(' · '),
          progress: projectProgress,
          badge: null,
          tone: progressTone(projectProgress),
          refId: project.projectId
        },
        'project',
        '项目'
      );
    }

    for (const task of block.chain.tasks) {
      pushLeaf(
        {
          id: `task-${kr.keyResultId}-${task.taskId}`,
          kind: 'task',
          main: false,
          w: SIZE.leaf.w,
          h: SIZE.leaf.h,
          titleLines: [clipGraphText(task.title, SIZE.leaf.w)],
          meta: [task.statusLabel, task.milestone ? '里程碑' : '', task.overdue ? '已逾期' : '']
            .filter(Boolean)
            .join(' · '),
          progress: toProgress(task.progress),
          badge: null,
          tone: taskTone(task),
          refId: task.taskId
        },
        'task',
        task.linkType ? TASK_LINK_TYPE_LABEL[task.linkType] : ''
      );
    }

    cursorY += block.height + ROW_GAP;
  }

  // ---- 左列：周期 / 父目标（上）、子目标（下），全部虚线连主目标 ----

  /** 向上堆的游标：记录下一张卡的**下沿**，先上移卡高再放卡 */
  let upY = -mainH / 2 - SIDE_GAP;
  const placeAbove = (node: Omit<GraphNode, 'x' | 'y'>) => {
    upY -= node.h;
    nodes.push({ ...node, x: leftX, y: upY + node.h / 2 });
    upY -= SIDE_GAP;
  };

  if (src.parent) {
    const parent = src.parent;
    const parentProgress = toProgress(parent.progress);
    const parentId = `obj-${parent.id}`;
    placeAbove({
      id: parentId,
      kind: 'objective',
      main: false,
      w: SIZE.objective.w,
      h: SIZE.objective.h,
      titleLines: wrapGraphText(parent.title, SIZE.objective.w),
      meta: parent.ownerName ? `上级 · 负责人 ${parent.ownerName}` : '上级',
      progress: parentProgress,
      badge: null,
      tone: progressTone(parentProgress),
      refId: parent.id
    });
    edges.push({ id: `${parentId}->${mainId}`, from: parentId, to: mainId, kind: 'align', label: '' });
  }

  if (src.cycle) {
    const cycleId = `cycle-${src.cycle.id}`;
    placeAbove({
      id: cycleId,
      kind: 'cycle',
      main: false,
      w: SIZE.cycle.w,
      h: SIZE.cycle.h,
      titleLines: [clipGraphText(src.cycle.cycleName, SIZE.cycle.w)],
      meta: `${src.cycle.startDate} ~ ${src.cycle.endDate}`,
      progress: null,
      badge: null,
      tone: 'info',
      refId: src.cycle.id
    });
    edges.push({ id: `${cycleId}->${mainId}`, from: cycleId, to: mainId, kind: 'cycle', label: '' });
  }

  /** 向下堆的游标：记录下一张卡的**上沿** */
  let downY = mainH / 2 + SIDE_GAP;
  for (const child of src.children) {
    const childProgress = toProgress(child.progress);
    const childId = `obj-${child.id}`;
    nodes.push({
      id: childId,
      kind: 'objective',
      main: false,
      x: leftX,
      y: downY + SIZE.objective.h / 2,
      w: SIZE.objective.w,
      h: SIZE.objective.h,
      titleLines: wrapGraphText(child.title, SIZE.objective.w),
      meta: child.ownerName ? `下级 · 负责人 ${child.ownerName}` : '下级',
      progress: childProgress,
      badge: null,
      tone: progressTone(childProgress),
      refId: child.id
    });
    edges.push({ id: `${mainId}->${childId}`, from: mainId, to: childId, kind: 'sub', label: '' });
    downY += SIZE.objective.h + SIDE_GAP;
  }

  return { nodes, edges };
}

/**
 * 模型外接矩形（含节点尺寸），页面用它做「适应画布」的初始视口。
 * 空模型返回 null，调用方自行兜底。
 */
export function graphBounds(model: GraphModel): { minX: number; minY: number; w: number; h: number } | null {
  if (model.nodes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of model.nodes) {
    minX = Math.min(minX, node.x - node.w / 2);
    maxX = Math.max(maxX, node.x + node.w / 2);
    minY = Math.min(minY, node.y - node.h / 2);
    maxY = Math.max(maxY, node.y + node.h / 2);
  }
  return { minX, minY, w: maxX - minX, h: maxY - minY };
}

/**
 * graph.ts · OKR 关系图谱模型与分层布局单测
 *
 * 20261110-chenweihua：
 * 图谱页只做「平移 + 缩放 + 画 SVG」，所有坐标/折行/色档/角标都在 graph.ts 里算完，
 * 所以布局的正确性（同列不重叠、KR 在右侧、虚线节点在左侧、bounds 包住全部卡片）
 * 全部可以在这里用纯函数断言卡死，不必起浏览器。
 *
 * 说明：fixture 用 `as` 断言成完整实体类型 —— 布局只读取注释里列出的字段，
 * 其余字段（审计列等）与布局无关，补齐只会让测试淹在噪音里。
 */
import { describe, expect, it } from 'vitest';
import type { OkrChainTask, OkrChainView, OkrCycle, OkrObjective } from '@/types/api/okr';
import type { GraphNode, GraphSource } from '../graph';
import { buildObjectiveGraph, graphBounds, progressTone, wrapGraphText } from '../graph';

/* ============================== fixture ============================== */

/** 布局读取的目标字段：id / title / objectiveNo / ownerName / progress */
function obj(id: string, over: Partial<OkrObjective> = {}): OkrObjective {
  return { id, title: `目标${id}`, objectiveNo: `O-${id}`, ownerName: '张三', progress: 50, ...over } as OkrObjective;
}

/** 布局读取的链路字段：keyResult{keyResultId,title,currentValue,targetValue,weight,progress} + tasks + project */
function chain(over: Partial<OkrChainView> = {}): OkrChainView {
  return {
    keyResult: {
      keyResultId: 'kr1',
      title: 'KR 标题',
      currentValue: 60,
      targetValue: 100,
      weight: 70,
      progress: 70
    },
    tasks: [],
    project: null,
    ...over
  } as unknown as OkrChainView;
}

function task(id: string, over: Partial<OkrChainTask> = {}): OkrChainTask {
  return {
    taskId: id,
    title: `任务${id}`,
    statusLabel: '进行中',
    progress: 50,
    finished: false,
    overdue: false,
    milestone: false,
    linkType: 'support',
    ...over
  } as OkrChainTask;
}

function cycle(): OkrCycle {
  return { id: 'c1', cycleName: '2026 Q4', startDate: '2026-10-01', endDate: '2026-12-31' } as OkrCycle;
}

function source(over: Partial<GraphSource> = {}): GraphSource {
  return {
    objective: obj('o1'),
    cycle: null,
    parent: null,
    children: [],
    chains: [],
    checkinsByKr: {},
    ...over
  };
}

/** 按 id 前缀取节点 */
function byKind(nodes: GraphNode[], kind: GraphNode['kind']): GraphNode[] {
  return nodes.filter(n => n.kind === kind);
}

/* ============================== wrapGraphText ============================== */

describe('wrapGraphText', () => {
  it('空文本返回一个空行（SVG tspan 永远有一行可画）', () => {
    expect(wrapGraphText('', 240)).toEqual(['']);
  });

  it('汉字预算 = (240-24)/13 ≈ 16.6：16 字一行，第 17 字折到第二行', () => {
    const text = '一'.repeat(20);
    const lines = wrapGraphText(text, 240, 2);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveLength(16);
    expect(lines[1]).toHaveLength(4);
    expect(lines.join('')).toBe(text);
  });

  it('超出 maxLines 时截断并在末行加省略号', () => {
    const lines = wrapGraphText('一'.repeat(50), 240, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith('…')).toBe(true);
    expect(lines[0] + lines[1].slice(0, -1)).toHaveLength(32);
  });

  it('半角字符按 0.55 单位计：同样预算能放更多 ASCII', () => {
    const lines = wrapGraphText('a'.repeat(30), 240, 1);
    expect(lines).toHaveLength(1); // 30*0.55=16.5 ≤ 16.6 预算
    const lines2 = wrapGraphText('a'.repeat(31), 240, 1);
    expect(lines2[0].endsWith('…')).toBe(true);
  });
});

/* ============================== progressTone ============================== */

describe('progressTone', () => {
  it('档位阈值对齐后端 ScoringEngine：100/70/40，边界归高档', () => {
    expect(progressTone(100)).toBe('success');
    expect(progressTone(99.9)).toBe('primary');
    expect(progressTone(70)).toBe('primary');
    expect(progressTone(69.9)).toBe('warning');
    expect(progressTone(40)).toBe('warning');
    expect(progressTone(39.9)).toBe('danger');
  });

  it('无进度/非法值返回 info（周期卡等不参与色档）', () => {
    expect(progressTone(null)).toBe('info');
    expect(progressTone(undefined)).toBe('info');
    expect(progressTone(Number.NaN)).toBe('info');
  });
});

/* ============================== buildObjectiveGraph ============================== */

describe('buildObjectiveGraph', () => {
  it('主目标固定在原点且只有一张 main 卡', () => {
    const { nodes } = buildObjectiveGraph(source());
    const mains = nodes.filter(n => n.main);
    expect(mains).toHaveLength(1);
    expect(mains[0]).toMatchObject({ id: 'obj-o1', x: 0, y: 0, kind: 'objective', progress: 50 });
  });

  it('KR 在主目标右侧，权重进连线标签；多条 KR 同列纵向不重叠', () => {
    const chains = [
      chain({ keyResult: { ...chain().keyResult, keyResultId: 'k1', weight: 60, progress: 70 } }),
      chain({ keyResult: { ...chain().keyResult, keyResultId: 'k2', weight: 40, progress: 30 } })
    ];
    const { nodes, edges } = buildObjectiveGraph(source({ chains }));
    const krs = byKind(nodes, 'keyResult');
    expect(krs).toHaveLength(2);
    // 右侧：KR 左沿 > 主目标右沿（主卡半宽 140）
    krs.forEach(kr => expect(kr.x - kr.w / 2).toBeGreaterThan(140));
    // 同列不重叠：两卡纵向区间不相交
    const [a, b] = [...krs].sort((m, n) => m.y - n.y);
    expect(b.y - b.h / 2).toBeGreaterThanOrEqual(a.y + a.h / 2);
    // 连线：主目标→每条 KR，标签为权重
    expect(edges.filter(e => e.kind === 'keyResult').map(e => e.label)).toEqual(['60%', '40%']);
    // 色档：70 → primary、30 → danger
    expect(krs.find(k => k.refId === 'k1')?.tone).toBe('primary');
    expect(krs.find(k => k.refId === 'k2')?.tone).toBe('danger');
  });

  it('打卡聚合成 KR 角标；无打卡不画角标', () => {
    const { nodes } = buildObjectiveGraph(
      source({ chains: [chain()], checkinsByKr: { kr1: { count: 3, confidence: 'at_risk' } } })
    );
    const kr = byKind(nodes, 'keyResult')[0];
    expect(kr.badge).toContain('3 次打卡');
    expect(kr.badge).toContain('有风险'); // CONFIDENCE_LABEL.at_risk
    const noCheckin = buildObjectiveGraph(source({ chains: [chain()] }));
    expect(byKind(noCheckin.nodes, 'keyResult')[0].badge).toBeNull();
  });

  it('项目与任务挂在 KR 最右列，项目块内在任务之上，同一 KR 下不重叠', () => {
    const c = chain({
      project: { projectId: 'p1', projectName: '改版项目', statusLabel: '进行中', progress: 55 },
      tasks: [task('t1'), task('t2')]
    } as Partial<OkrChainView>);
    const { nodes, edges } = buildObjectiveGraph(source({ chains: [c] }));
    const kr = byKind(nodes, 'keyResult')[0];
    const proj = byKind(nodes, 'project')[0];
    const tasks = byKind(nodes, 'task');
    expect(tasks).toHaveLength(2);
    // 最右列：执行卡左沿 > KR 右沿
    [proj, ...tasks].forEach(leaf => expect(leaf.x - leaf.w / 2).toBeGreaterThan(kr.x + kr.w / 2));
    // 项目在任务上方
    expect(proj.y).toBeLessThan(tasks[0].y);
    // 同列两任务不重叠
    expect(tasks[1].y - tasks[1].h / 2).toBeGreaterThanOrEqual(tasks[0].y + tasks[0].h / 2);
    // 连线：任务/项目都挂到所属 KR
    expect(
      edges
        .filter(e => e.from === kr.id)
        .map(e => e.kind)
        .sort()
    ).toEqual(['project', 'task', 'task']);
  });

  it('同一任务挂在两条 KR 下会生成两个节点（id 含 krId 去重），refId 仍是真实任务 id', () => {
    const c1 = chain({ keyResult: { ...chain().keyResult, keyResultId: 'k1' }, tasks: [task('t9')] });
    const c2 = chain({ keyResult: { ...chain().keyResult, keyResultId: 'k2' }, tasks: [task('t9')] });
    const { nodes } = buildObjectiveGraph(source({ chains: [c1, c2] }));
    const taskNodes = byKind(nodes, 'task');
    expect(taskNodes).toHaveLength(2);
    expect(new Set(taskNodes.map(n => n.id)).size).toBe(2);
    taskNodes.forEach(n => expect(n.refId).toBe('t9'));
  });

  it('左列：父目标与周期在主目标上方、子目标在下方，全部虚线边连主目标', () => {
    const { nodes, edges } = buildObjectiveGraph(
      source({
        cycle: cycle(),
        parent: obj('p', { title: '公司级目标' }),
        children: [obj('c1x', { title: '子目标一' }), obj('c2x', { title: '子目标二' })]
      })
    );
    const objectives = byKind(nodes, 'objective');
    const parent = objectives.find(n => n.refId === 'p');
    const child1 = objectives.find(n => n.refId === 'c1x');
    const child2 = objectives.find(n => n.refId === 'c2x');
    const cyc = byKind(nodes, 'cycle')[0];
    expect(parent).toBeDefined();
    // 左列：x 在原点左侧（主卡半宽 140 之外）
    [parent, child1, child2].forEach(n => expect(n!.x + n!.w / 2).toBeLessThan(-140));
    expect(cyc.x + cyc.w / 2).toBeLessThan(-140);
    // 纵向：周期/父目标在上（y<0）、子目标在下（y>0），子目标按顺序向下堆且不重叠
    expect(cyc.y).toBeLessThan(0);
    expect(parent!.y).toBeLessThan(0);
    expect(child1!.y).toBeGreaterThan(0);
    expect(child2!.y - child2!.h / 2).toBeGreaterThanOrEqual(child1!.y + child1!.h / 2);
    // 虚线边齐全
    const kinds = edges.map(e => e.kind);
    expect(kinds).toContain('align');
    expect(kinds).toContain('cycle');
    expect(kinds.filter(k => k === 'sub')).toHaveLength(2);
    // 周期卡没有进度概念
    expect(cyc.progress).toBeNull();
    expect(cyc.tone).toBe('info');
  });

  it('顶层目标（无父级/周期/子目标）不产生左侧节点与虚线边', () => {
    const { nodes, edges } = buildObjectiveGraph(source({ chains: [chain()] }));
    expect(byKind(nodes, 'cycle')).toHaveLength(0);
    expect(nodes.filter(n => n.kind === 'objective' && !n.main)).toHaveLength(0);
    expect(edges.some(e => ['align', 'sub', 'cycle'].includes(e.kind))).toBe(false);
  });

  it('全部节点 id 唯一、连线端点都能在 nodes 里找到', () => {
    const { nodes, edges } = buildObjectiveGraph(
      source({
        cycle: cycle(),
        parent: obj('p'),
        children: [obj('c1x')],
        chains: [chain({ tasks: [task('t1'), task('t2', { milestone: true, linkType: 'milestone' })] })]
      })
    );
    const ids = nodes.map(n => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    const idSet = new Set(ids);
    edges.forEach(e => {
      expect(idSet.has(e.from)).toBe(true);
      expect(idSet.has(e.to)).toBe(true);
    });
  });
});

/* ============================== graphBounds ============================== */

describe('graphBounds', () => {
  it('空模型返回 null', () => {
    expect(graphBounds({ nodes: [], edges: [] })).toBeNull();
  });

  it('外接矩形包住所有卡片的四个极值边', () => {
    const model = buildObjectiveGraph(source({ cycle: cycle(), chains: [chain({ tasks: [task('t1')] })] }));
    const bounds = graphBounds(model)!;
    model.nodes.forEach(n => {
      expect(n.x - n.w / 2).toBeGreaterThanOrEqual(bounds.minX);
      expect(n.x + n.w / 2).toBeLessThanOrEqual(bounds.minX + bounds.w);
      expect(n.y - n.h / 2).toBeGreaterThanOrEqual(bounds.minY);
      expect(n.y + n.h / 2).toBeLessThanOrEqual(bounds.minY + bounds.h);
    });
    // 且确实「贴边」：至少各有一条边被某张卡取到
    const minXHit = model.nodes.some(n => n.x - n.w / 2 === bounds.minX);
    const maxYHit = model.nodes.some(n => n.y + n.h / 2 === bounds.minY + bounds.h);
    expect(minXHit && maxYHit).toBe(true);
  });
});

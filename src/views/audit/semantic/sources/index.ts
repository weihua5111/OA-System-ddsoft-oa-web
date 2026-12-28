/**
 * 20261228：W1 语义层统一只读数据适配出口（§3.2 唯一口径的数据源侧）。
 *
 * W2 capabilities / 工作台可直接复用 getUnifiedGrcSnapshot() 或各域 getter，
 * 与 semantic/metrics.ts 同源，禁止在能力层另起 reduce/filter 聚合造成双口径（C-01/F-HON-01）。
 *
 * 边界：本目录全部模块为纯 TS + 静态 JSON/只读种子镜像，不依赖 Vue/router/store/DOM。
 */
import {
  type CsaSnapshot,
  type DefEvalSnapshot,
  type StdSnapshot,
  getCsaSnapshot,
  getDefEvalSnapshot,
  getStdSnapshot
} from './ext-demo';
import { type ExtSeedBaseline, getExtSeedBaseline } from './ext-seed-baseline';
import { type GrcDemoSnapshot, getGrcDemoSnapshot } from './grc-demo';
import { type WorkpaperSnapshot, getWorkpaperSnapshot } from './workpaper-demo';

export * from './grc-demo';
export * from './ext-demo';
export * from './workpaper-demo';
export * from './ext-seed-baseline';

export interface UnifiedGrcSnapshot {
  /** 既有 GRC 演示库：436 风险 / 148 控制 / 405 RCM 项等 */
  grc: GrcDemoSnapshot;
  /** 内控缺陷评价：整改动作 / 评价报告 / PBC 资料请求（深化演示 JSON，非 W2 台账口径） */
  defEval: DefEvalSnapshot;
  /** CSA 控制测试任务（深化演示 JSON） */
  csa: CsaSnapshot;
  /** 标准与手册库（std.json：559 业务域 / 87 手册条目等） */
  std: StdSnapshot;
  /** 审计底稿库种子基线（workpaper-ext 纯 TS 镜像，W2 运行态由 capabilities 承载） */
  workpaper: WorkpaperSnapshot;
  /** 与 W2 unified-data 对齐的六域 ext 台账种子镜像：证据/整改/报告/组织/法规/待办 */
  extSeeds: ExtSeedBaseline;
  /** 数据源清单（供 source 字段与审计追溯） */
  sources: string[];
}

/** 一次性读取 semantic 已接入的全部纯 TS/JSON 演示数据源。 */
export function getUnifiedGrcSnapshot(): UnifiedGrcSnapshot {
  const grc = getGrcDemoSnapshot();
  const defEval = getDefEvalSnapshot();
  const csa = getCsaSnapshot();
  const std = getStdSnapshot();
  const workpaper = getWorkpaperSnapshot();
  const extSeeds = getExtSeedBaseline();
  return {
    grc,
    defEval,
    csa,
    std,
    workpaper,
    extSeeds,
    sources: [
      grc.source,
      defEval.source,
      csa.source,
      std.source,
      workpaper.source,
      extSeeds.evidence.source,
      extSeeds.remediation.source,
      extSeeds.reports.source,
      extSeeds.orgs.source,
      extSeeds.regulations.source,
      extSeeds.tasks.source
    ]
  };
}

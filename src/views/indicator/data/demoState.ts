/**
 * 指标在线动态监测 — 演示态共享状态
 *
 * 依赖：data/overrides.ts
 * 被依赖：data/demoWriters.ts、data/service.ts
 * 约束：演示态的「用户改动」集中在这里，接口态不读本层。
 */
import { applyOverrides, loadOverrides, saveOverrides } from './overrides';
import type { Overrides } from './overrides';

/** 当前覆盖层（模块加载时读一次并重放到演示数据上） */
export const ovr: Overrides = loadOverrides();

applyOverrides(ovr);

/** 写操作后持久化；配额满时内部已静默降级，内存态仍正确 */
export function persist() {
  saveOverrides(ovr);
}

/**
 * OKR · Mock 可变数据源（写链路的唯一内存仓库）
 *
 * 20261010-chenweihua:
 * - 🔴 data.ts 保持const 只读基线不动。既有测试对它做了快照断言，
 *   就地改成可变会让那些快照失效；故另起本文件持有可变副本，初始值从 data.ts 深拷贝导入；
 * - 每个实体暴露两个入口：**read* 返回只读视图（读接口用）**、
 *   **writable* 返回可变数组引用（写接口用）**。
 *   分成两个函数而不是一个，是为了让「读路径不许改数据」这件事在类型与命名上就显而易见 ——
 *   读接口拿到的引用若能写，改动会绕过校验直接改内存，是最难排查的一类 bug；
 * - 提供 resetMockData() 供测试在用例间还原，避免用例间状态污染。
 */
import type { OkrChangeLog, OkrCycle, OkrKeyResult, OkrObjective, OkrReview } from '@/types/api/okr';
import { okrChangeLogs, okrCycles, okrKeyResults, okrObjectives, okrReviews } from './data';

/** 各类实体的 id 序号器 */
const counters: Record<string, number> = {};

/**
 * 生成新建实体的 id。
 *
 * 20261010-chenweihua:用带前缀的可读 id（如 `o6` / `kr13`）而不是继续递增裸数字，
 * 是为了让「这条记录是新建的还是种子的」一眼可辨；
 * 但**必须加 `mock-` 命名空间前缀**（如 `mock-o6`）——
 * 种子 id 是 `o1`~`o5` / `kr1`~`kr12` 这样的裸串，若新建也用裸串，
 * resetMockData 之后再建一次就会与既有 id 撞号，导致按 id 查找命中错误记录。
 *
 * ⚠️ mock 用可读 id，真实接口返回雪花 ID，两者都当**不透明字符串**处理：
 * 业务代码不得对 id 做 parseInt / 按长度推断 / 依赖其数值大小排序
 * （雪花 ID 的数值大小不等于时间先后）。
 */
export function createId(prefix: string): string {
  const key = `mock-${prefix}`;
  counters[key] = (counters[key] ?? 0) + 1;
  return `${key}${counters[key]}`;
}

/** 深拷贝：直接复用种子对象会让写入污染 data.ts 这个只读基线 */
function clone<T>(list: T[]): T[] {
  return list.map(item => ({ ...item }));
}

let objectives: OkrObjective[] = clone(okrObjectives);
let keyResults: OkrKeyResult[] = clone(okrKeyResults);
let cycles: OkrCycle[] = clone(okrCycles);
let reviews: OkrReview[] = clone(okrReviews);
let changeLogs: OkrChangeLog[] = clone(okrChangeLogs);

/* ==================== 读视图（读接口专用，不保证不可变，仅约定不改） ==================== */

export function readObjectives(): OkrObjective[] {
  return objectives;
}

export function readKeyResults(): OkrKeyResult[] {
  return keyResults;
}

export function readCycles(): OkrCycle[] {
  return cycles;
}

export function readReviews(): OkrReview[] {
  return reviews;
}

export function readChangeLogs(): OkrChangeLog[] {
  return changeLogs;
}

/* ==================== 可变引用（写接口专用） ==================== */

export function writableObjectives(): OkrObjective[] {
  return objectives;
}

export function writableKeyResults(): OkrKeyResult[] {
  return keyResults;
}

export function writableCycles(): OkrCycle[] {
  return cycles;
}

export function writableReviews(): OkrReview[] {
  return reviews;
}

export function writableChangeLogs(): OkrChangeLog[] {
  return changeLogs;
}

/* ==================== 写路径校验辅助 ==================== */

/**
 * 周期名是否已被占用。
 * @param excludeId 编辑场景传入自身 id，才能支持「改名但保持原名」
 * @returns 命中的周期名；无冲突返回 undefined
 */
export function findCycleByName(name: string, excludeId?: string): string | undefined {
  const hit = cycles.find(c => c.name === name && c.id !== excludeId);
  return hit?.name;
}

/** 是否已存在 ACTIVE 周期：全模块的「当前周期」依赖它唯一 */
export function hasActiveCycle(excludeId?: string): boolean {
  return cycles.some(c => c.status === 'ACTIVE' && c.id !== excludeId);
}

export function hasObjective(id: string): boolean {
  return objectives.some(o => o.id === id);
}

/** 某目标下 KR 权重合计：新建/改权重时提示是否已超 100 */
export function keyResultWeightSum(objectiveId: string): number {
  return keyResults.filter(k => k.objectiveId === objectiveId).reduce((sum, k) => sum + k.weight, 0);
}

/**
 * 追加变更留痕。
 *
 * 🔴 所有写操作都经由 service.ts 的 recordChange() 统一调这里，
 * 而不是各写方法自己拼 —— 分散写就必然有某个方法漏掉，
 * 而「漏留痕」在 OKR 里是不可察觉的静默数据损坏（记录本身不会报错，只是再也查不到改过什么）。
 */
export function appendChangeLog(log: OkrChangeLog): void {
  changeLogs = [...changeLogs, log];
}

/** 删除实体：写接口的删除走软删语义（从数组移除 + 由调用方补变更留痕） */
export function removeById<T extends { id: string }>(list: T[], id: string): boolean {
  const index = list.findIndex(item => item.id === id);
  if (index === -1) return false;
  list.splice(index, 1);
  return true;
}

/**
 * 还原为种子基线（测试用例间调用）。
 * 🔴 同时重置 id 计数器：否则上一条用例建过实体后，
 * 下一条用例断言的 id 序号会随执行顺序漂移，测试变成顺序依赖。
 */
export function resetMockData(): void {
  objectives = clone(okrObjectives);
  keyResults = clone(okrKeyResults);
  cycles = clone(okrCycles);
  reviews = clone(okrReviews);
  changeLogs = clone(okrChangeLogs);
  Object.keys(counters).forEach(key => {
    counters[key] = 0;
  });
}

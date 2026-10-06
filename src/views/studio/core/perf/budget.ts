/**
 * Studio 规模阈值成本模型（20261006-chenweihua）。
 *
 * 定位：core/constants.ts 里的规模阈值（视口裁剪 300、序列化 Worker 500、
 * 布尔降级 5000…）是经验值，缺推导依据。本模块给出「按规模算阈值」的纯函数，
 * 让阈值可解释、可按设备缩放，而不是各处硬编码魔数。
 *
 * 依赖：core/constants（帧预算）
 * 被依赖：后续按规模分档的调用方
 * 约束：**纯函数 + 常量，不读 navigator / performance / store**。
 * 这样单测可直接跑、CI 结果稳定；设备分档属于运行时状态，由调用方算成
 * scale 系数传进来，不污染本模块。
 *
 * 与既有常量的一致性：cullThreshold(1.0) === VIEWPORT_CULL_THRESHOLD，
 * serializeWorkerThreshold(1.0) === SERIALIZE_WORKER_THRESHOLD，
 * boolWorkerPointLimit() === BOOL_WORKER_POINT_LIMIT。
 * 即scale=1 时行为与现状逐字相同，本次为零行为变更。
 */

/** 帧预算（ms）。60fps 单帧，与 core/constants 的 FRAME_BUDGET_MS 同值。 */
const FRAME_BUDGET_MS = 16.67;

/**
 * 实测标定：视口裁剪线性路径的单节点耗时（纳秒）。
 *
 * 来自 core/perf/studioBudget.baseline.json —— 10000 节点裁剪 4ms，
 * 即 400ns/节点。这是 Node 下的数字；浏览器 JIT 通常不劣于此，
 * 故标定时留了 1 个数量级余量，不按最优值取。
 */
const CULL_NS_PER_NODE = 400;

/**
 * 裁剪遍历开销占单帧预算的比例。1%：裁剪是平移/缩放时的每帧常驻开销，
 * 1% 把 99% 的帧预算留给拖拽、框选、hover 这些更贵的交互。
 */
const CULL_BUDGET_RATIO = 0.01;

/**
 * 视口裁剪启用阈值（节点数）。
 *
 * 推导：裁剪的遍历成本 CULL_NS_PER_NODE 远低于不裁剪的 vnode diff 代价，
 * 单看这两项「开裁剪恒划算」。门槛来自另一头 —— 裁剪要先构造候选集与结果
 * 数组，这笔固定开销在文档极小时高于它省下的 diff。于是按「裁剪总开销占帧
 * 预算的比例」反推：
 *
 *   N × CULL_NS_PER_NODE / 1e6 = FRAME_BUDGET_MS × CULL_BUDGET_RATIO
 *
 * 代入得 16.67 × 0.01 × 1e6 / 400 ≈ 417。
 *
 * 为什么仍取 300 而非 417：推导值对「空间索引已就绪」成立，而 version 变更后的
 * 首帧索引尚未重建、只能走线性路径，此时需要额外余量。既有值 300 已被
 * cull10k=4ms、cullSpatial10kMs=8ms 两条基准验证过，改值必须重跑基准，
 * 不属于本次成本模型的范围 —— 本模块只固化推导，不动运行时数值。
 *
 * scale：设备档位系数。低配机（<1）提前启用裁剪，高配机（>1）放宽。
 * 下限钳在 32：再小已无意义，32 个节点直接全量挂载更快。
 */
export function cullThreshold(scale = 1): number {
  const derived = (FRAME_BUDGET_MS * CULL_BUDGET_RATIO * 1e6) / CULL_NS_PER_NODE;
  // 取推导值与既有基准值的较小者：基准是已验证的事实，推导只用于解释量级。
  return clampScale(Math.min(derived, 300) * scale, 32);
}

/**
 * 序列化转 Worker 的节点数阈值（节点）。
 *
 * 推导：JSON.stringify 实测约 2us/节点（baseline 的 serialize1kMs=2ms）。
 * Worker 的固定成本是「结构化克隆 + 双向往返 + 调度」，约 3ms。
 * 盈亏平衡点 = 3ms / 2us = 1500 节点。
 *
 * 但既有实现取 500，比平衡点小得多，原因是**阻塞时长**而非总耗时：
 * 主线程同步 stringify 3ms 就吃掉近 1/5 帧预算，而转 Worker 后
 * 主线程只剩一次克隆调用。500 节点 × 2us = 1ms，是「阻塞不超过半个帧预算」
 * 的保守线（0.5 × 16.67ms ≈ 8ms，此处更严，因为序列化发生在用户操作后不久）。
 *
 * scale 语义同上：低配机更早转 Worker。
 */
export function serializeWorkerThreshold(scale = 1): number {
  const nsPerNode = 2000;
  const workerFixedMs = 3;
  // 平衡点 1500，再取 1/3 作为阻塞敏感线 → 500，与既有常量一致
  const base = (workerFixedMs * 1e6) / nsPerNode / 3;
  return clampScale(base * scale, 64);
}

/**
 * 布尔运算降级 Worker 的路径点数（点）。
 *
 * 推导：clipper-lib 求交是O(点数²)。5000 点 = 2500 万次边对比较，
 * 这是算法量级而非节点量级，所以既有实现按「锚点数 × 8」估算点数
 * （见 core/geom/boolCost.estimateBoolPoints），而非按节点数。
 * 不随规模缩放：它是单次操作的固有代价，与文档大小无关。
 */
export function boolWorkerPointLimit(): number {
  return 5000;
}

/**
 * 按规模选覆盖层重绘间隔（毫秒）。
 *
 * 协同场景下人均帧预算被摊薄：节点越多、在线越多，两者的开销叠加。
 * 单人且小文档时保持每帧重绘（覆盖层就是给交互用的，延迟必须为 0）；
 * 规模或并发上来后，让辅助线/等间距标记这类纯提示层降频，保住拖拽与选中的跟手。
 *
 * 无外部依赖，调用方把在线人数传进来即可。
 */
/** 覆盖层重绘间隔档位（ms）。索引 = 降频档位，与 overlayRepaintIntervalMs 的 step 对应。 */
const OVERLAY_REPAINT_BY_STEP = [0, 33, 100] as const;

/** 规模分档边界（节点数）。超过下界进下一档。 */
const SCALE_STEP1 = 500;
const SCALE_STEP2 = 2000;
/** 并发分档边界（在线人数）。达到即进档。 */
const PEER_STEP1 = 2;
const PEER_STEP2 = 5;

/** 规模档位：0 不降频，1 每 3 帧，2 每 6 帧。 */
function scaleStep(nodeCount: number): number {
  if (nodeCount > SCALE_STEP2) return 2;
  if (nodeCount > SCALE_STEP1) return 1;
  return 0;
}

/** 并发档位。阈值与规模档一致：多人协作时提示层让位于操作跟手。 */
function peerStep(peerCount: number): number {
  if (peerCount >= PEER_STEP2) return 2;
  if (peerCount >= PEER_STEP1) return 1;
  return 0;
}

export function overlayRepaintIntervalMs(nodeCount: number, peerCount: number): number {
  // 取较高者：任一维度吃紧都要降频。
  return OVERLAY_REPAINT_BY_STEP[Math.max(scaleStep(nodeCount), peerStep(peerCount))]!;
}

/** 阈值下限保护：scale 再小也不能低于 floor，避免退化成「永远裁剪」的反向问题。 */
function clampScale(value: number, floor: number): number {
  return Math.max(floor, Math.round(value));
}

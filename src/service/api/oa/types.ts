/**
 * OA 任务域共享枚举与轻量类型（service 层）。
 *
 * 历史上 TaskStatus / Priority / EmergencyLevel 定义在 ./index.ts，而 ./task.ts
 * 反向从 `@/views/_business/oa/oa/task/types` 导入——该 views 模块仅本地声明、
 * 未导出这三个类型（TS2459），形成 service→views 的反向依赖。统一收敛到本文件：
 * ./index.ts 与 ./task.ts 都从这里导入，./index.ts 再 re-export 以保持
 * `@/service/api/oa` barrel 的既有导出语义不变。
 */

/** 任务状态枚举 */
export type TaskStatus = 0 | 1 | 2 | 3 | 4 | 5 | 9;

/** 优先级别 */
export type Priority = 1 | 2 | 3 | 4 | 5;

/** 紧急程度 */
export type EmergencyLevel = 'normal' | 'urgent' | 'critical';

/**
 * 任务目标轻量结构（oaTaskTargetList 元素）。
 * 后端完整 TaskTarget 字段较多，这里按 service 层实际消费声明公共字段，
 * 其余字段通过索引签名穿透，避免与 views 层类型产生反向依赖。
 */
export interface TaskMiniTarget {
  id?: string | number;
  targetId?: string | number;
  title?: string;
  targetName?: string;
  content?: string;
  progress?: number;
  status?: string | number;
  [key: string]: unknown;
}

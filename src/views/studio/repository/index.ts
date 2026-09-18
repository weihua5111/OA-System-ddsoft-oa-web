/**
 * Studio 数据层对外入口
 *
 * 业务代码只从 `@/views/studio/repository` 引入，不要直接引用 `remote/` / `local/` 实现文件。
 *
 * 20260918-chenweihua:
 * 当前默认 **本地 localStorage**（画布/页新建 404，先通前端；后台统一接入延后）。
 * 切回后端：把下行改成 `export { studioRepository } from './remote/httpStudioRepository'`，
 * 并保留 `httpStudioRepository` 命名导出以便对照。清单见 docs/Studio/PROGRESS.md。
 */

export * from './types';
export { localStudioRepository as studioRepository } from './local/localStudioRepository';
export { localStudioRepository } from './local/localStudioRepository';
export { studioRepository as httpStudioRepository } from './remote/httpStudioRepository';

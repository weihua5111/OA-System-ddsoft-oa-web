/**
 * Studio 数据层对外入口
 *
 * 业务代码只从 `@/views/studio/repository` 引入，不要直接引用 `remote/` 下的实现文件 ——
 * 这样将来加「本地草稿兜底」实现时，替换的只是本文件导出的一行。
 */

export * from './types';
export { studioRepository } from './remote/httpStudioRepository';

/**
 * 表单设计 API 统一入口
 *
 * 合并后唯一一套 API：旧版后端 /admin/formDesign/*（对应数据库表 form_design）
 *
 * 本文件重新导出 formDesign/index.ts 中的全部 API 和 formDesignApi 对象，
 * 供以下两种 import 方式使用：
 *
 *   1) import formDesignApi from '@/service/api/formDesign';
 *      formDesignApi.getFormDesignPage(...).then(...)
 *
 *   2) import { getFormDesignPage } from '@/service/api/formDesign';
 *      getFormDesignPage(...)
 *
 * 历史：本目录原本定义的是新版在线表单后端 API（/formdesign/*），合并后已全部下线。
 */

export * from './formDesign/index';
export { default } from './formDesign/index';

/**
 * 统一类型声明入口
 * @description 将所有 .d.ts 文件统一纳入编译。
 *
 * 注意：app/common/storage 等文件是「无顶层 import/export 的脚本式声明文件」，
 * 不能对它们使用 `export * from`（会报 TS2306：File is not a module）；
 * 这里使用副作用导入（`import './x'`）把声明文件纳入程序，全局命名空间与
 * 模块增强同样生效，且不违反 @typescript-eslint/triple-slash-reference。
 * 本入口不被任何业务模块按值导入，仅作为类型聚合入口。
 * @date 2026-04-09
 */

// 全局命名空间与第三方模块声明（脚本式 .d.ts）
import './app';
import './common';
import './global';
import './naive-ui';
import './router';
import './storage';
import './union-key';
import './vite-env';
import './bpmn-js';

// API 模块（按业务模块，实际文件名均带 .api 后缀；扩展名省略以解析 .d.ts）
import './api/api';
import './api/auth';
import './api/route';
import './api/demo.api';
import './api/system.api';
import './api/monitor.api';
import './api/cms.api';
import './api/menu-admin.api';
import './api/onlineform.api';
import './api/personal-setting.api';
import './api/tool.api';

// 自动生成文件（不直接 re-export，避免覆盖）
// components.d.ts - unplugin-vue-components 全局组件
// auto-imports.d.ts - unplugin-auto-import 自动导入
// elegant-router.d.ts - elegant-router 自动路由

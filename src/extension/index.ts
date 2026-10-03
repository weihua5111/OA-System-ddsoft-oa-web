/**
 * @Author: 陈伟华
 * @Date: 2026-03-28
 * @Description: 转发模块——将 @/extension 映射到实际扩展代码所在路径
 *               src/views/design/extension/ 下均为 side-effect import（注册 fabric 扩展类）
 *               此文件本身无需导出任何内容，仅负责触发目标模块的副作用导入作用
 */
import '@/views/design/extension/index';
export * from '@/views/design/extension/index';

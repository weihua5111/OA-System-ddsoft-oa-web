/**
 * 20260326-陈伟华-修复：配色数据从 HTTP 请求改为直接 import
 * 原因：shading.json 是静态资源，无需通过后端接口获取
 *       直接 import 可消除 /resource/color/shading.json 接口依赖
 * 20260326-陈伟华-修复：使用命名导入替换默认导入，因为 colorShading.ts 使用命名导出
 */
import { ShadingColorLibs as colorShadingData } from '@/views/design/configs/colorShading';

export function getColorShading() {
  // 20260326-陈伟华-直接返回本地配置的配置数据，无需网络请求
  return Promise.resolve(colorShadingData);
}

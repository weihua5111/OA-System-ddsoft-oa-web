/**
 * IM 悬浮球开关（全局共享状态）
 *
 * 20261112-chenweihua：
 *   悬浮球原来是无条件显示、且只挂在完整框架分支里。现在改为由
 *   「IM 设置 → 启动悬浮IM」控制，开关值与其它 IM 设置一起存进后端
 *   user-config（ConfigType.IM）的 `float.enableFloatIm` 字段 ——
 *   换浏览器、换设备登录同一个账号，设置照样跟着人走。
 *
 * 为什么用模块级 ref、不进 Pinia：
 *   这份状态就一个布尔值，没有 action、持久化读写都在本模块内。
 *   做成 store 要多一层注册与命名空间；模块级 ref 天然单例，
 *   BaseLayout 与 IM 设置页引用的是同一个 ref，设置页保存后悬浮球立即响应。
 *
 * 读取时机：BaseLayout 挂载时调用（路由守卫已确保此时处于登录态）。
 * 兜底策略：后端没有这条配置（老用户从没存过）、请求失败、JSON 解析失败、
 *   字段缺失 —— 一律按「开启」处理，只有明确存过 false 才隐藏，保证行为不劣化。
 */
import { readonly, ref } from 'vue';
import { ConfigType, fetchUserConfig } from '@/service/api/system/user-config';

/** 悬浮球是否显示（模块级单例，全应用共享同一份） */
const floatEnabled = ref(true);

/** 进行中的请求：并发调用复用同一次，避免重复 GET */
let pending: Promise<void> | null = null;

/** 供组件读取的只读开关 */
export function useImFloatSetting() {
  return { enabled: readonly(floatEnabled) };
}

/**
 * 设置页保存成功后同步内存值。
 * 不调用这里的话，改完开关要刷新页面才生效（后端已写入，只是前端不知道）。
 */
export function setImFloatEnabled(value: boolean) {
  floatEnabled.value = value;
}

/**
 * 从后端读取悬浮IM开关。
 * 每次 BaseLayout 挂载调用一次即可：布局组件在 SPA 生命周期内只挂载一次，
 * 不会形成轮询；登出后重新登录会重新挂载布局，天然拿到新账号的配置。
 */
export function loadImFloatSetting(): Promise<void> {
  if (pending) return pending;

  pending = (async () => {
    try {
      const json = await fetchUserConfig(ConfigType.IM);
      if (!json) return;
      const data = JSON.parse(json);
      floatEnabled.value = data?.float?.enableFloatIm !== false;
    } catch (e) {
      console.warn('[useImFloatSetting] 读取悬浮IM开关失败，按默认「开启」处理:', e);
    } finally {
      pending = null;
    }
  })();

  return pending;
}

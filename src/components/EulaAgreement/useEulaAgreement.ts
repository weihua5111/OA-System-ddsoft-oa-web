import { ref } from 'vue';
import { localStg } from '@/utils/storage';

const EULA_KEY: keyof StorageType.Local = 'eulaAgreed';

/**
 * 20261013-chenweihua：协议勾选框的默认态改为可配置。
 *
 * 原来恒为「默认未勾选」（`Boolean(localStg.get(EULA_KEY))`，键不存在时即false），
 * 开发期每次清缓存/换浏览器都要重新勾一次才能点登录，而用户诉求是「开发时方便」。
 *
 * 现在按三态判定，优先级从高到低：
 * 1. localStorage 里有记录 → 用户自己勾过/取消过，**以他的选择为准**。
 *    这是关键：默认值只决定「首次」，绝不能覆盖用户已表达的意愿，
 *    否则取消勾选的用户下次进来又被强制勾上，等于没给取消这个动作。
 * 2. 没有记录 → 读`VITE_EULA_DEFAULT_AGREED`，只有显式 `Y` 才默认勾选；
 *    `N`/`false`/未配置都按「不勾选」处理。
 *
 * ⚠️ 生产构建务必显式写 `VITE_EULA_DEFAULT_AGREED=N`：
 * 协议同意在合规上需要用户主动表达，替用户默认勾选是有法律风险的。
 * 这里的开关是给本地开发用的，不是产品需求。
 */
function resolveInitialAgreed(): boolean {
  const stored = localStg.get(EULA_KEY);
  // localStg.get 对boolean 会原样返回；键不存在时是 null/undefined。
  // 必须用 `typeof === 'boolean'` 判定，不能用真值判断 ——
  // 否则用户主动取消（存了 false）会被当成「没记录」，又被默认值顶回勾选态。
  if (typeof stored === 'boolean') {
    return stored;
  }
  const configDefault = import.meta.env.VITE_EULA_DEFAULT_AGREED;
  // 与项目既有 YesOrNo 开关口径一致：只有显式 Y 才算开；
  // N/false/未配置 一律按「不勾选」处理（合规默认值优先于便利性）。
  return configDefault === 'Y';
}

/**
 * EULA 同意状态（共享单例）
 * - 初始值见 `resolveInitialAgreed`（localStorage 优先，其次配置项，最后默认不勾选）
 * - 勾选后持久化到 localStorage，下次访问自动勾选。
 * - 登录页多个模块、SSO 跳转逻辑共用同一状态。
 */
const agreed = ref<boolean>(resolveInitialAgreed());

export function useEulaAgreement() {
  function setAgreed(value: boolean) {
    agreed.value = value;
    localStg.set(EULA_KEY, value);
  }

  return {
    agreed,
    setAgreed
  };
}

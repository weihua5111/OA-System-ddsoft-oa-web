import { ref } from 'vue';
import { localStg } from '@/utils/storage';

const EULA_KEY: keyof StorageType.Local = 'eulaAgreed';

/**
 * EULA 同意状态（共享单例）
 * - 默认未勾选；勾选后持久化到 localStorage，下次访问自动勾选。
 * - 登录页多个模块、SSO 跳转逻辑共用同一状态。
 */
const agreed = ref<boolean>(Boolean(localStg.get(EULA_KEY)));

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

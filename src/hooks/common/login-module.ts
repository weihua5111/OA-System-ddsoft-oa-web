import { useRouterPush } from '@/hooks/common/router';

/**
 * Login module navigation hook
 *
 * Provides navigation functions for login sub-modules: register, reset password, etc.
 */
export function useLoginModule() {
  const { toggleLoginModule } = useRouterPush();

  async function toRegister() {
    await toggleLoginModule('register');
  }

  async function toResetPwd() {
    await toggleLoginModule('reset-pwd');
  }

  async function toLoginModule(module: UnionKey.LoginModule) {
    await toggleLoginModule(module);
  }

  return {
    toRegister,
    toResetPwd,
    toLoginModule
  };
}

<script setup lang="ts">
// 20261115-mavis：对外统一登录页（多角色入口 + 演示身份切换 + 落点跳转）。
// 依赖：demo/identity.ts（currentIdentity / switchIdentity / ROLE_LABEL / ROLE_LANDING）、components/PqSiteShell.vue。
// 被依赖：路由 /procurement/login。
// 约束：登录动作只改演示身份（唯一状态源在 identity.ts），落点由 ROLE_LANDING 决定，页面不另写跳转表。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ROLE_LABEL, ROLE_LANDING, currentIdentity, switchIdentity } from '../../demo/identity';
import type { PortalRole } from '../../demo/identity';
import PqSiteShell from '../components/PqSiteShell.vue';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from '../../components/PvHelpTip.vue';

defineOptions({ name: 'PqSiteLogin' });

const router = useRouter();

const ROLES: PortalRole[] = ['supplier', 'dealer', 'partner', 'expert', 'buyer', 'supervisor'];

const account = ref('');
const password = ref('');
const role = ref<PortalRole>(currentIdentity.value === 'guest' ? 'supplier' : currentIdentity.value);
const error = ref('');

const roleOptions = computed(() => ROLES.map(r => ({ label: ROLE_LABEL[r], value: r })));

function onLogin(): void {
  if (!account.value.trim()) {
    error.value = '请输入账号';
    return;
  }
  if (!password.value.trim()) {
    error.value = '请输入密码';
    return;
  }
  error.value = '';
  switchIdentity(role.value);
  router.push(ROLE_LANDING[role.value]);
}
</script>

<template>
  <PqSiteShell :show-footer="false">
    <div class="login">
      <section class="panel">
        <!-- 20261226-chenweihua：演示环境说明由底部整块文字收进标题后的问号悬停提示，不再占版面 -->
        <div class="p-head">
          <h1>统一登录</h1>
          <PvHelpTip>
            演示环境：登录仅切换演示身份，不会校验真实口令；也可直接用右上角的身份切换器体验不同视角。
          </PvHelpTip>
        </div>
        <p class="desc">采购门户与伙伴体系共用一套账号，按身份进入对应工作台</p>

        <NForm label-placement="left" label-width="80" size="small" @submit.prevent="onLogin">
          <NFormItem label="账号">
            <NInput
              :value="account"
              placeholder="手机号 / 企业账号"
              @update:value="(v: unknown) => (account = v as string)"
            />
          </NFormItem>
          <NFormItem label="密码">
            <NInput
              :value="password"
              type="password"
              show-password-on="click"
              placeholder="登录密码"
              @update:value="(v: unknown) => (password = v as string)"
            />
          </NFormItem>
          <NFormItem label="身份">
            <NSelect :value="role" :options="roleOptions" @update:value="(v: unknown) => (role = v as PortalRole)" />
          </NFormItem>
        </NForm>

        <NAlert v-if="error" type="error" :bordered="false" class="err">{{ error }}</NAlert>

        <div class="actions">
          <NButton type="primary" block @click="onLogin">登录</NButton>
        </div>

        <div class="links">
          <RouterLink to="/procurement/register">没有账号？去注册</RouterLink>
          <RouterLink to="/procurement/register/status">查询注册进度</RouterLink>
        </div>
      </section>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.login {
  display: flex;
  justify-content: center;
  padding: 24px 0;
}
.panel {
  width: 100%;
  max-width: 420px;
  padding: 24px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题 + 问号悬停提示同行对齐 */
.p-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.panel h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.desc {
  margin: 4px 0 20px;
  font-size: 13px;
  color: var(--pv-muted);
}
.err {
  margin-bottom: 12px;
}
.actions {
  margin-top: 4px;
}
.links {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  font-size: 12px;
}
.links a {
  color: var(--pv-primary);
  text-decoration: none;
}
</style>

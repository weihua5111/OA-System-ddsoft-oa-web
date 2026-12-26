<script lang="ts" setup>
import { ref } from 'vue';
import { useLoading } from '@sa/hooks';
import { fetchSocialAuthBinding, fetchSocialAuthUnbinding, fetchSocialList } from '@/service/api/system';
import type { Social } from '@/service/api/system/types';
import { useAuthStore } from '@/store/modules/auth';
import { resolveSafeUrl } from '@/utils/safeUrl';

defineOptions({
  name: 'SocialCard'
});

const authStore = useAuthStore();
const { userInfo } = authStore;

// Api.System.Social 命名空间不存在，fetchSocialList 实际返回 system/types 中的 Social
const socialList = ref<Social[]>([]);
const { loading, startLoading, endLoading } = useLoading();
const { loading: btnLoading, startLoading: startBtnLoading, endLoading: endBtnLoading } = useLoading();

/** 获取SSO用户列表 */
async function getSsoUserList() {
  startLoading();
  const { data, error } = await fetchSocialList();
  if (!error) {
    socialList.value = data || [];
  }
  endLoading();
}

/** 绑定SSO用户 */
async function bindSsoAccount(type: Api.System.SocialSource) {
  // user 类型未声明 tenantId（运行时存在），按本地结构断言后透传，undefined 仍走 API 默认值
  const tenantId = (userInfo.user as { tenantId?: CommonType.IdType } | undefined)?.tenantId as string | undefined;
  const { data, error } = await fetchSocialAuthBinding(type, tenantId);
  if (!error) {
    // 20261114（审计 M4）：绑定跳转地址来自后端配置，必须过协议白名单
    const target = resolveSafeUrl(data);
    if (!target) {
      window.$message?.error('第三方登录地址不合法，请联系管理员');
      return;
    }
    window.location.href = target;
  }
}

/** 解绑SSO用户 */
async function unbindSsoAccount(socialId: CommonType.IdType) {
  startBtnLoading();
  const { error } = await fetchSocialAuthUnbinding(socialId);
  if (!error) {
    window.$message?.success('用户解绑成功');
    await getSsoUserList();
  }
  endBtnLoading();
}

const socialSources: {
  key: Api.System.SocialSource;
  icon?: string;
  localIcon?: string;
  color: string;
  name: string;
}[] = [
  {
    key: 'wechat_open',
    icon: 'ic:outline-wechat',
    color: '#44b549',
    name: '微信'
  },
  { key: 'topiam', localIcon: 'topiam', color: '', name: 'TopIAM' },
  { key: 'maxkey', localIcon: 'maxkey', color: '', name: 'MaxKey' },
  { key: 'gitee', icon: 'simple-icons:gitee', color: '#c71d23', name: 'Gitee' },
  { key: 'github', icon: 'mdi:github', color: '#010409', name: 'GitHub' }
];

getSsoUserList();

function getSocial(key: string) {
  // source 在 Social 类型中为可选，非空断言保持与原运行时一致（缺失时原本即抛错）
  return socialList.value.find(s => s.source!.toLowerCase() === key);
}
</script>

<template>
  <NSpin :show="loading" class="mt-16px">
    <div class="grid grid-cols-1 gap-16px 2xl:grid-cols-3 xl:grid-cols-2">
      <div v-for="source in socialSources" :key="source.key" class="relative">
        <NCard class="h-full transition-all duration-300 hover:shadow-md" :bordered="true">
          <template v-if="getSocial(source.key)">
            <div class="flex flex-col items-center gap-16px">
              <NAvatar round size="large" :src="getSocial(source.key)?.avatar" class="size-80px" />
              <div class="text-center">
                <div class="text-16px font-medium">
                  {{ getSocial(source.key)?.nickName }}
                </div>
                <div class="mt-4px text-12px text-gray-500">绑定时间：{{ getSocial(source.key)?.createTime }}</div>
              </div>
              <NButton
                type="error"
                size="small"
                :loading="btnLoading"
                @click="unbindSsoAccount(getSocial(source.key)?.id || '')"
              >
                解绑
              </NButton>
            </div>
          </template>
          <template v-else>
            <div class="h-full flex flex-col items-center justify-center gap-16px">
              <SvgIcon
                :local-icon="source.localIcon"
                :icon="source.icon"
                class="size-48px"
                :style="{ color: source.color }"
              />
              <div class="text-16px font-medium">{{ source.name }}</div>
              <NButton type="primary" size="small" @click="bindSsoAccount(source.key)">绑定</NButton>
            </div>
          </template>
        </NCard>
      </div>
    </div>
  </NSpin>
</template>

<style scoped>
.border-primary {
  border-color: var(--primary-color);
}
</style>

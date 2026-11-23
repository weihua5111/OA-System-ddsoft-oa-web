<script setup lang="ts">
import { computed } from 'vue';
import type { VNode } from 'vue';
import { useBoolean } from '@sa/hooks';
import { useAuthStore } from '@/store/modules/auth';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouterPush } from '@/hooks/common/router';
import { useSvgIcon } from '@/hooks/common/icon';
import defaultMaleAvatar from '@/assets/imgs/im-avatar-male.svg';
import defaultFemaleAvatar from '@/assets/imgs/im-avatar-female.svg';
import soybeanAvatar from '@/assets/imgs/soybean.jpg';
import { $t } from '@/locales';
// 20261123-技术支持入口：与登录页页脚「技术支持」同源，读取登录页设置里的
// techSupportText / techSupportLink，保证菜单文案与点击行为和登录页完全一致
import { useLoginSettings } from '@/views/_common/svc-login-settings/composables/useLoginSettings';
import { openTechSupportDialog } from '@/views/_common/svc-login-settings/tech-support-dialog';

defineOptions({
  name: 'UserAvatar'
});

const authStore = useAuthStore();
const appStore = useAppStore();
const themeStore = useThemeStore();
const { routerPushByKey, toLogin } = useRouterPush();
const { SvgIconVNode } = useSvgIcon();

// 20261123-登录页设置：settings 在创建时已从 localStorage 同步初始化（与登录页
// 读取的是同一份缓存），无需再发请求，菜单打开即拿到最新已保存的配置
const { settings: loginSettings } = useLoginSettings();

/** 当前启用的登录模板配置：技术支持菜单项的文案与链接均取自这里 */
const activeLoginConfig = computed(() => loginSettings.value.templates[loginSettings.value.activeTemplate]);

const { bool: avatarError, setTrue: setError, setFalse: clearError } = useBoolean(false);

const displayAvatar = computed(() => {
  const avatar = authStore.userInfo.user?.avatar as string | undefined;
  if (avatar) return avatar;

  // 后端 sex: 0=女, 1=男
  const sex = Number(authStore.userInfo.user?.sex ?? -1);
  if (sex === 1) return defaultMaleAvatar;
  if (sex === 0) return defaultFemaleAvatar;
  return soybeanAvatar;
});

function loginOrRegister() {
  toLogin();
}

function handleAvatarLoad() {
  clearError();
}

function handleAvatarError() {
  setError();
}

type DropdownKey = 'user-center' | 'switch-lang' | 'switch-theme' | 'theme-config' | 'tech-support' | 'logout';

type DropdownOption =
  | {
      key: DropdownKey;
      label: string;
      icon?: () => VNode;
    }
  | {
      type: 'divider';
      key: string;
    };

const langLabelMap: Record<string, string> = {
  'zh-CN': '简体中文',
  'en-US': 'English'
};

const themeSchemaIconMap: Record<UnionKey.ThemeScheme, string> = {
  light: 'material-symbols:sunny',
  dark: 'material-symbols:nightlight-rounded',
  auto: 'material-symbols:hdr-auto'
};

const options = computed(() => {
  const currentLangLabel = langLabelMap[appStore.locale] || appStore.locale;
  const currentThemeIcon = themeSchemaIconMap[themeStore.themeScheme];
  // 20261022-chenweihua-原来直接显示 themeScheme 的原始值（light / dark / auto），
  // 中文界面里夹着三个英文枚举值。这里改走语言包，显示「浅色 / 深色 / 跟随系统」，
  // 与桌面端 oa-electron 头像菜单的显示保持一致。
  const currentThemeLabel = $t(`theme.appearance.themeSchema.${themeStore.themeScheme}`);

  const opts: DropdownOption[] = [
    {
      label: $t('common.userCenter'),
      key: 'user-center',
      icon: SvgIconVNode({ icon: 'ph:user-circle', fontSize: 18 })
    },
    {
      type: 'divider',
      key: 'd1'
    },
    {
      label: `${$t('icon.lang')}  ${currentLangLabel}`,
      key: 'switch-lang',
      icon: SvgIconVNode({ icon: 'heroicons:language', fontSize: 18 })
    },
    {
      label: `${$t('icon.themeSchema')}  ${currentThemeLabel}`,
      key: 'switch-theme',
      icon: SvgIconVNode({ icon: currentThemeIcon, fontSize: 18 })
    },
    {
      label: $t('icon.themeConfig'),
      key: 'theme-config',
      icon: SvgIconVNode({ icon: 'majesticons:color-swatch-line', fontSize: 18 })
    },
    {
      // 20261123-技术支持：文案取登录页设置（与登录页页脚同源）；
      // 配置文案为空时兜底显示「技术支持」（许可条款要求该入口不得移除）
      label: activeLoginConfig.value?.techSupportText?.trim() || '技术支持',
      key: 'tech-support',
      icon: SvgIconVNode({ icon: 'ph:headset', fontSize: 18 })
    },
    {
      type: 'divider',
      key: 'd2'
    },
    {
      label: $t('common.logout'),
      key: 'logout',
      icon: SvgIconVNode({ icon: 'ph:sign-out', fontSize: 18 })
    }
  ];
  return opts;
});

function logout() {
  window.$dialog?.info({
    title: $t('common.tip'),
    content: $t('common.logoutConfirm'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: () => {
      authStore.logout();
    }
  });
}

function handleDropdown(key: DropdownKey) {
  if (key === 'tech-support') {
    // 20261123-与登录页页脚行为完全一致（见 template-1-default.vue）：
    // 配置了链接 → 新标签页打开（noopener/noreferrer 与登录页 <a> 属性一致）；
    // 未配置链接 → 弹出共用的「技术支持」弹框
    const link = activeLoginConfig.value?.techSupportLink?.trim();
    if (link) {
      window.open(link, '_blank', 'noopener,noreferrer');
    } else {
      openTechSupportDialog();
    }
    return;
  }
  if (key === 'logout') {
    logout();
    return;
  }
  if (key === 'switch-theme') {
    themeStore.toggleThemeScheme();
    return;
  }
  if (key === 'theme-config') {
    appStore.themeDrawerVisible = !appStore.themeDrawerVisible;
    return;
  }
  if (key === 'switch-lang') {
    const locales = appStore.localeOptions.map(o => o.key);
    const idx = locales.indexOf(appStore.locale);
    const next = locales[(idx + 1) % locales.length];
    appStore.changeLocale(next as App.I18n.LangType);
    return;
  }
  routerPushByKey(key as any);
}
</script>

<template>
  <NButton v-if="!authStore.isLogin" quaternary @click="loginOrRegister">
    {{ $t('page.login.common.loginOrRegister') }}
  </NButton>
  <NDropdown v-else placement="bottom" trigger="click" :options="options" @select="handleDropdown">
    <div class="flex cursor-pointer items-center rounded-md px-2 py-1 transition-colors duration-300 hover:bg-black/6">
      <div class="flex items-center gap-2" :class="{ 'opacity-50': avatarError }">
        <NAvatar :size="32" round :src="displayAvatar" @load="handleAvatarLoad" @error="handleAvatarError" />
        <span class="max-w-120px truncate text-14px font-medium">
          {{ authStore.userInfo.user?.nickName }}
        </span>
      </div>
    </div>
  </NDropdown>
</template>

<style lang="scss" scoped>
.avatar-wrapper {
  display: flex;
  align-items: center;
  padding: 4px 8px;
  border-radius: 6px;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  cursor: pointer;

  &:hover {
    background-color: rgba(0, 0, 0, 0.06);
  }
}

.avatar-container {
  display: flex;
  align-items: center;
  gap: 8px;

  &.avatar-error {
    opacity: 0.5;
  }
}

.user-name {
  font-size: 14px;
  max-width: 120px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>

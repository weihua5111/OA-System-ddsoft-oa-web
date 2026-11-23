<script setup lang="ts">
/**
 * 企业微信 - 侧边导航栏（专业版）
 * SVG 线性图标 + 柔和渐变背景 + 未读动画 + hover/active 状态
 */
import { computed, ref } from 'vue';
import type { VNode } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/store/modules/auth';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouterPush } from '@/hooks/common/router';
import { useSvgIcon } from '@/hooks/common/icon';
import { $t } from '@/locales';
import { resolveImStaticUrl } from '@/views/_business/im/im/utils/media-url';
import WecomIcon from './WecomIcon.vue';

const props = defineProps<{
  activeTab: string;
  totalUnread: number;
}>();

const emit = defineEmits<{
  (e: 'change', tab: string): void;
}>();

const authStore = useAuthStore();
const appStore = useAppStore();
const themeStore = useThemeStore();
const { routerPushByKey } = useRouterPush();
const { SvgIconVNode } = useSvgIcon();
const router = useRouter();
const hasAvatar = computed(() => Boolean(authStore.userInfo?.user?.avatar));
const userAvatar = computed(() => {
  const photo = authStore.userInfo?.user?.avatar;
  if (!photo) return '';
  return resolveImStaticUrl(photo);
});
const userInitial = computed(() => {
  const name = authStore.userInfo?.user?.nickName || authStore.userInfo?.user?.userName || '';
  return name.charAt(0) || 'U';
});
const avatarLoadError = ref(false);

// ========== 顶部头像下拉菜单（与全局头部 user-avatar 下拉效果一致） ==========
type DropdownKey = 'user-center' | 'switch-lang' | 'switch-theme' | 'theme-config' | 'logout';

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
  'zh-CN': $t('wecom.langLabelZhCN'),
  'en-US': 'English'
};

const themeSchemaIconMap: Record<UnionKey.ThemeScheme, string> = {
  light: 'material-symbols:sunny',
  dark: 'material-symbols:nightlight-rounded',
  auto: 'material-symbols:hdr-auto'
};

const avatarDropdownOptions = computed<DropdownOption[]>(() => {
  const currentLangLabel = langLabelMap[appStore.locale] || appStore.locale;
  const currentThemeIcon = themeSchemaIconMap[themeStore.themeScheme];
  const currentThemeLabel = themeStore.themeScheme;

  return [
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
      type: 'divider',
      key: 'd2'
    },
    {
      label: $t('common.logout'),
      key: 'logout',
      icon: SvgIconVNode({ icon: 'ph:sign-out', fontSize: 18 })
    }
  ];
});

function avatarLogout() {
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

function handleAvatarDropdown(key: DropdownKey) {
  if (key === 'logout') {
    avatarLogout();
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

interface NavItem {
  key: string;
  label: string;
  icon: string;
}

const navItems: NavItem[] = [
  { key: 'chat', label: $t('wecom.navMessages'), icon: 'message' },
  { key: 'workai', label: $t('wecom.navAgent'), icon: 'ai-agent' },
  { key: 'contact', label: $t('wecom.navContacts'), icon: 'contacts' },
  { key: 'workbench', label: $t('wecom.navApps'), icon: 'grid' },
  // 20261119-按要求隐藏「服务」导航入口（注释保留，便于恢复）
  // { key: 'service', label: $t('wecom.navServices'), icon: 'briefcase' },
  { key: 'profile', label: $t('wecom.navMine'), icon: 'profile' }
];

/** 导航项点击：智能体与其他 Tab 统一走 emit('change') 切换策略（页内右侧承载） */
function handleNavClick(key: string) {
  emit('change', key);
}
</script>

<template>
  <div class="wecom-side-nav">
    <!-- 顶部 Logo 区域：点击头像弹出与全局头部一致的下拉菜单 -->
    <div class="nav-header">
      <NDropdown
        placement="bottom-start"
        trigger="click"
        :options="avatarDropdownOptions"
        @select="handleAvatarDropdown"
      >
        <div class="logo-area">
          <img
            v-if="hasAvatar && !avatarLoadError"
            :src="userAvatar"
            alt="avatar"
            class="logo-avatar"
            @error="avatarLoadError = true"
          />
          <span v-else class="logo-fallback">{{ userInitial }}</span>
        </div>
      </NDropdown>
    </div>

    <!-- 导航图标列表 -->
    <div class="nav-body">
      <div
        v-for="item in navItems"
        :key="item.key"
        class="nav-item"
        :class="{ active: activeTab === item.key }"
        role="button"
        tabindex="0"
        @click="handleNavClick(item.key)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <!-- 图标 -->
        <WecomIcon
          :name="item.icon"
          :size="22"
          :color="activeTab === item.key ? 'rgb(var(--primary-color))' : '#5a6270'"
        />

        <!-- 未读红点 / 数字 -->
        <span
          v-if="item.key === 'chat' && totalUnread > 0"
          class="unread-badge"
          :class="{ 'is-many': totalUnread > 99 }"
        >
          {{ totalUnread > 99 ? '99+' : totalUnread }}
        </span>
        <span v-else-if="item.key === 'chat' && totalUnread === 0" class="unread-dot"></span>

        <!-- 标签 -->
        <span class="nav-label">{{ item.label }}</span>
      </div>
    </div>

    <!--
 底部设置入口：进入原服务设置页（wecom-services.vue 那页 9 个系统管理应用的列表）
         之前误改成了跳 /svc/basic，已还原用户要求的原始行为。 
-->
    <div class="nav-footer">
      <div
        class="nav-item setting-btn"
        :class="{ active: activeTab === 'service-settings' }"
        :title="$t('wecom.navServiceSettings')"
        role="button"
        tabindex="0"
        @click="emit('change', 'service-settings')"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <WecomIcon
          name="settings"
          :size="20"
          :color="activeTab === 'service-settings' ? 'rgb(var(--primary-color))' : '#9ca3af'"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ─── 容器：左侧固定窄栏，卡片化（上、左、下留白 + 独立圆角阴影） ─── */
.wecom-side-nav {
  /* 20261020-chenweihua-用户要求整条侧栏再窄一点：72px → 60px。
     同步收窄 .nav-item（56→48）与 .nav-body 横向 padding（8→6），
     保证 60 - 6*2 = 48 正好容纳导航项，不会因为容器变窄而出现横向溢出/裁切。
     导航项内是 22px 图标 + 最长 3 个汉字的标签，48px 宽度实测不折行。 */
  width: 60px;
  min-width: 60px;
  /* 20261019-chenweihua-卡片化改造：上、左、下各留 12px 间距（与右侧 .wecom-main 的 padding 对齐），
     高度同步减去上下间距，避免 100vh 加外边距后溢出父容器 .wecom-app。
     20261022-改为四周各 12px：右侧也要留出与内容卡片之间的 12px「桌面」间隙，
     否则左卡与右卡直接贴在一起，浅灰画布的层次感就建立不起来。 */
  height: calc(100vh - 24px);
  margin: 12px;
  background-color: rgb(var(--container-bg-color));
  /* 圆角跟随全局主题变量 --app-radius，与页面其它卡片保持一致 */
  border-radius: var(--app-radius, 8px);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 0;
  box-sizing: border-box;
  user-select: none;
  position: relative;
  z-index: 10;
  /*
   * 20261022-阴影层级收敛为「卡片 1 级」：单层 12px 的大模糊阴影偏重，
   * 改成「近距 2px 接触影 + 远距 16px 环境影」的双层结构，
   * 这是大厂卡片的标准写法 —— 影子分层后卡片才有「浮起但贴地」的体积感。
   */
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 6px 16px rgba(15, 23, 42, 0.06);
}

/* 暗色主题：投影不可见，用内描边交代卡片边界（与右侧内容卡片同一套处理） */
html.dark .wecom-side-nav {
  box-shadow:
    inset 0 0 0 1px var(--line-color),
    0 6px 16px rgba(0, 0, 0, 0.35);
}

/* ─── 顶部 Logo（用户头像，纯圆） ─── */
.nav-header {
  margin-bottom: 20px;
}
.logo-area {
  position: relative;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: linear-gradient(
    135deg,
    rgb(var(--primary-color)) 0%,
    color-mix(in srgb, rgb(var(--primary-color)) 80%, black) 100%
  );
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  box-shadow: 0 3px 10px color-mix(in srgb, rgb(var(--primary-color)) 35%, transparent);
  transition: transform 0.2s ease;
  cursor: pointer;
}
.logo-area:hover {
  transform: scale(1.05);
}
.logo-avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
  display: block;
}
.logo-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 600;
  color: #fff;
  letter-spacing: 0;
}

/* ─── 导航主体区域 ─── */
.nav-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  /* 20261020-chenweihua-随容器 72→60 收窄：左右 padding 8px → 6px，可用宽度 48px */
  padding: 0 6px;
}

/* ─── 单个导航项 ─── */
.nav-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  /* 20261020-chenweihua-56px → 48px，与 .nav-body 收窄后的可用宽度一致 */
  width: 48px;
  height: 64px;
  /* 20261022-圆角跟随主题（--app-radius 默认 8px），与侧栏卡片、面板容器统一 */
  border-radius: var(--app-radius, 8px);
  cursor: pointer;
  /*
   * 20261022-过渡属性精简：transform / opacity / border-color / box-shadow
   * 在本元素上从未变化（位移在图标上），多声明只会在每次状态切换时多做一轮样式比对。
   */
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
  margin: 0 auto;
  gap: 4px;
}

/* 默认态 */
/*
 * 20261022：hover 底色改用全局 token --hover-bg-color。
 * 原值写死 rgba(0,0,0,0.04)，在暗色主题下几乎等于「没有 hover」——
 * 而 --hover-bg-color 已经为明暗两套主题各准备了一档（亮色 4% 黑 / 暗色 6% 白）。
 */
.nav-item:hover {
  background-color: var(--hover-bg-color);
}

/*
 * 激活态：主色淡染圆角块
 *
 * 20261022-修正：原实现是 background-color: rgb(var(--container-bg-color))（纯白），
 * 而侧栏容器 .wecom-side-nav 的背景也是 rgb(var(--container-bg-color))（纯白）——
 * 两者同色，激活项的白底等于「没有底色」，选中反馈只剩一条 3px 竖条，
 * 在浅色主题下几乎看不出来。改成主色淡染块后，选中态在明暗两套主题下都能明确识别。
 */
.nav-item.active {
  background-color: color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent);
  /* 原选中态用 0 1px 4px 投影做「浮起白卡片」，与淡染块语义冲突（要么浮起、要么染色） */
  box-shadow: none;
}

/* 激活态：左侧绿色竖条 */
.nav-item.active::before {
  content: '';
  position: absolute;
  /*
   * 20261022-修正越界：侧栏 72→60 收窄时 .nav-body 横向 padding 从 8px 改成了 6px，
   * 而这里的 left 仍按旧的 8px 写 —— 导航项左边缘在卡片内 6px 处，
   * 再往左 8px 就落到卡片外面 2px，竖条会溢出到页面背景上。
   * 改成 -6px 后正好贴在卡片左内边缘。
   */
  left: -6px;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 22px;
  background: linear-gradient(
    180deg,
    rgb(var(--primary-color)),
    color-mix(in srgb, rgb(var(--primary-color)) 80%, black)
  );
  border-radius: 0 3px 3px 0;
}

/* 图标容器 */
.nav-item > :deep(.wecom-icon) {
  transition: transform 0.2s ease;
}
.nav-item:hover > :deep(.wecom-icon) {
  transform: scale(1.08);
}

/* 文字标签 */
.nav-label {
  font-size: 12px;
  color: var(--text-3);
  font-weight: 500;
  letter-spacing: 0.5px;
  line-height: 1.2;
  transition: color 0.2s ease;
}
.nav-item.active .nav-label {
  color: rgb(var(--primary-color));
  font-weight: 600;
}

/* ─── 未读数字徽章 ─── */
.unread-badge {
  position: absolute;
  top: 4px;
  right: 2px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #ff4d4f, #e03e3f);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  border-radius: 9px;
  line-height: 1;
  box-shadow: 0 2px 5px rgba(255, 77, 79, 0.35);
  /*
   * 20261022-去掉无限脉冲动画：
   * 原 badge-pulse 2s infinite 让侧栏最显眼的位置永不停歇地缩放，
   * 一是长期占用 GPU，二是页面其它元素都是静止的，只有它在动 —— 反而廉价。
   * 未读信息本身已经是「红色 + 数字 + 投影」的强信号，不需要再靠动画强调。
   */
  z-index: 2;
}
.unread-badge.is-many {
  min-width: auto;
  padding: 0 4px;
  font-size: 9px;
}

/* ─── 未读小红点（无未读时显示小绿点表示在线） ─── */
.unread-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 8px;
  height: 8px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
  /* 20261022：描边跟随卡片底色 —— 原来写死 #f7f8fc（接近白的浅灰），
     暗色主题下会在深色卡片上留一圈亮边。这里取卡片自身的底色，环才「扣」在卡片上。 */
  border: 2px solid rgb(var(--container-bg-color));
}

/* ─── 底部设置按钮 ─── */
.nav-footer {
  /* 20261020-chenweihua-侧栏 72→60px 后必须同步收窄：原 10px 横向 padding 配 44px 按钮
     合计 64px，比容器宽 4px，会被 overflow 裁掉一角。60 - 8*2 = 44 正好放下。 */
  padding: 0 8px;
  margin-top: auto;
  margin-bottom: 8px;
}
.nav-footer .nav-item {
  width: 44px;
  height: 44px;
}
.nav-footer .nav-item:hover {
  background-color: var(--hover-bg-color);
  /* 20261022-圆角跟随主题，与导航项统一 */
  border-radius: var(--app-radius, 8px);
}
.setting-btn > :deep(.wecom-icon) {
  opacity: 0.55;
  transition: opacity 0.15s;
}
.setting-btn:hover > :deep(.wecom-icon) {
  opacity: 0.85;
}
</style>

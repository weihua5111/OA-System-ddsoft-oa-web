<template>
  <div class="right-operate-area">
    <NSpace align="center">
      <!-- 语言切换 -->
      <NDropdown
        :options="languageOptions"
        @select="handleLanguageChange"
        trigger="click"
      >
        <NButton quaternary size="small" :aria-label="$t('common.ariaLabel.notification')">
          <template #icon>
            <NIcon aria-hidden="true"><LanguageOutline /></NIcon>
          </template>
          {{ currentLanguageLabel }}
        </NButton>
      </NDropdown>

      <!-- 消息中心 -->
      <NBadge v-if="showMessage" :value="unreadCount" :max="99">
        <NButton quaternary size="small" @click="handleMessageClick" :aria-label="$t('common.ariaLabel.notification')">
          <template #icon>
            <Icon icon="ion:-notifications-outline" aria-hidden="true" />
          </template>
        </NButton>
      </NBadge>

      <!-- 主题菜单 -->
      <NDropdown
        v-if="showTheme"
        :options="themeOptions"
        @select="handleThemeClick"
        trigger="click"
      >
        <NButton quaternary size="small">
          <template #icon>
            <NIcon aria-hidden="true"><AppsOutline /></NIcon>
          </template>
          应用
        </NButton>
      </NDropdown>

      <!-- 用户信息 -->
      <NButton v-if="showUserInfo" quaternary size="small" @click="handleUserClick">
        <template #icon>
          <NAvatar :size="24" round :src="userAvatar" fallback-src="/image/touxiang.svg">
            <NIcon aria-hidden="true"><PersonOutline /></NIcon>
          </NAvatar>
        </template>
        <span class="user-name">{{ userName }}</span>
      </NButton>
    </NSpace>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  NSpace, NButton, NIcon, NDropdown, NAvatar, NBadge,
  useMessage
} from 'naive-ui';
import {
  PersonOutline,
  AppsOutline,
  LanguageOutline
} from '@vicons/ionicons5';;;

import { useAuthStore } from '@/store/modules/auth';

defineOptions({ name: 'RightOperateArea' });

const props = defineProps<{
  roleButton?: string;
  showMessage?: boolean;
  showTheme?: boolean;
  showUserInfo?: boolean;
}>();

const message = useMessage();
const authStore = useAuthStore();

// 状态
const unreadCount = ref(0);
const currentLanguage = ref('zh-cn');

// 语言选项
const languageOptions = [
  { label: '中文(简体)', key: 'zh-cn' },
  { label: 'English', key: 'en-us' },
  { label: '日语', key: 'ja' }
];

// 主题选项
const themeOptions = [
  { label: '我的收藏', key: 'favorite' },
  { label: '浏览历史', key: 'history' },
  { label: '帮助中心', key: 'help' },
  { label: '在线客服', key: 'service' }
];

// 当前语言标签
const currentLanguageLabel = computed(() => {
  const option = languageOptions.find(opt => opt.key === currentLanguage.value);
  return option?.label || '中文(简体)';
});

// 用户信息
const userName = computed(() => authStore.userInfo.user?.name || authStore.userInfo.user?.username || '用户');
const userAvatar = computed(() => authStore.userInfo.user?.avatar || '');

// 是否显示按钮
const canShowMessage = computed(() => !props.roleButton || props.roleButton.indexOf('3') !== -1);
const canShowTheme = computed(() => !props.roleButton || props.roleButton.indexOf('1') !== -1);
const canShowUserInfo = computed(() => !props.roleButton || props.roleButton.indexOf('2') !== -1);

// 是否显示各功能
const showMessage = computed(() => props.showMessage !== false && canShowMessage.value);
const showTheme = computed(() => props.showTheme !== false && canShowTheme.value);
const showUserInfo = computed(() => props.showUserInfo !== false && canShowUserInfo.value);

// 初始化
onMounted(() => {
  const storedLang = localStorage.getItem('language') || 'zh-cn';
  currentLanguage.value = storedLang;
});

// 语言切换
function handleLanguageChange(key: string) {
  if (currentLanguage.value === key) return;

  currentLanguage.value = key;
  localStorage.setItem('language', key);

  // 通知i18n更新
  // window.$vueApp.config.globalProperties.$i18n.locale = key;

  message.success('语言切换成功');
}

// 消息中心点击
function handleMessageClick() {
  // 跳转到消息中心
  // window.location.href = '/notification';
}

// 主题菜单点击
function handleThemeClick(key: string) {
  switch (key) {
    case 'favorite':
      message.info('我的收藏');
      break;
    case 'history':
      message.info('浏览历史');
      break;
    case 'help':
      window.open('/help', '_blank');
      break;
    case 'service':
      message.info('在线客服');
      break;
  }
}

// 用户信息点击
function handleUserClick() {
  // 跳转到个人设置
  // window.location.href = '/profile';
}
</script>

<style scoped lang="scss">
.right-operate-area {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.user-name {
  margin-left: 8px;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

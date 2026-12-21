<script setup lang="ts">
// 20261122-chenweihua：APP 下载页，是 app-update 版本配置的展示端。
// 数据只读自版本配置的同一份数据源（../app-update/store），只展示已发布版本。
// 平台卡一行一个、占满内容宽度；版本记录收进弹框，避免小卡片里堆历史版本。
import { computed, ref } from 'vue';
import type { Component } from 'vue';
import { useRouter } from 'vue-router';
import {
  DownloadOutline,
  LaptopOutline,
  LogoAndroid,
  LogoWindows,
  PhonePortraitOutline,
  SettingsOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import { publishedVersions } from '../app-update/store';
import type { AppPlatform, AppVersionConfig } from '../app-update/data';

defineOptions({ name: 'AppDownload' });

const router = useRouter();
const authStore = useAuthStore();

/** 版本维护入口只对超级管理员角色（roleKey = superadmin）开放 */
const isSuperAdmin = computed(() => authStore.userInfo.roles.includes('superadmin'));

const goMaintain = () => {
  router.push('/app-update');
};

const platformInfo: Record<AppPlatform, { name: string; kind: string; ext: string; icon: Component }> = {
  windows: { name: 'Windows', kind: '桌面客户端', ext: '.exe', icon: LogoWindows },
  mac: { name: 'macOS', kind: '桌面客户端', ext: '.dmg', icon: LaptopOutline },
  android: { name: 'Android', kind: '移动客户端', ext: '.apk', icon: LogoAndroid },
  ios: { name: 'iOS', kind: '移动客户端', ext: '.ipa', icon: PhonePortraitOutline }
};

const groups: Array<{ title: string; platforms: AppPlatform[] }> = [
  { title: '桌面端', platforms: ['windows', 'mac'] },
  { title: '移动端', platforms: ['android', 'ios'] }
];

const sections = computed(() =>
  groups.map(group => {
    const items = group.platforms.map(platform => {
      const versions = publishedVersions(platform);
      return { platform, ...platformInfo[platform], versions, latest: versions[0] as AppVersionConfig | undefined };
    });
    return {
      title: group.title,
      items,
      versionCount: items.reduce((total, item) => total + item.versions.length, 0)
    };
  })
);

const versionsVisible = ref(false);
const activePlatform = ref<AppPlatform | null>(null);

/** 弹框宽度跟着视口收缩，窄屏不横向溢出 */
const modalStyle = { width: 'min(680px, calc(100vw - 32px))' };

const activeSection = computed(() => {
  if (!activePlatform.value) return null;
  return sections.value.flatMap(section => section.items).find(item => item.platform === activePlatform.value) ?? null;
});

const modalTitle = computed(() => {
  if (!activeSection.value) return '版本记录';
  return `${activeSection.value.name} 版本记录（${activeSection.value.versions.length}）`;
});

const openVersions = (platform: AppPlatform) => {
  activePlatform.value = platform;
  versionsVisible.value = true;
};

const handleDownload = (version: AppVersionConfig) => {
  if (!version.downloadUrl) return;
  window.open(version.downloadUrl, '_blank', 'noopener,noreferrer');
};

/** 卡片与版本行都用同一口径拼“大小 · 时间”，避免模板里换行被编译器吞掉空格 */
const fileMeta = (version: AppVersionConfig) => {
  const size = version.fileSize || '大小未知';
  return version.minVersion ? `${size} · 最低版本 v${version.minVersion}` : size;
};

const latestMeta = (version: AppVersionConfig) =>
  `${version.fileSize || '大小未知'} · ${version.createTime.slice(0, 10)} 更新`;
</script>

<template>
  <div class="app-download-page">
    <header class="page-head">
      <div class="page-head-text">
        <h1 class="page-title">应用下载</h1>
        <p class="page-desc">选择对应平台下载 OA 客户端；历史版本点「版本记录」查看。</p>
      </div>
      <NButton v-if="isSuperAdmin" type="primary" secondary @click="goMaintain">
        <template #icon><NIcon :component="SettingsOutline" aria-hidden="true" /></template>
        维护版本
      </NButton>
    </header>

    <section v-for="section in sections" :key="section.title" class="platform-group">
      <div class="group-head">
        <h2 class="group-title">{{ section.title }}</h2>
        <span class="group-extra">共 {{ section.versionCount }} 个版本</span>
      </div>

      <div class="platform-list">
        <article v-for="item in section.items" :key="item.platform" class="platform-card">
          <div class="platform-head">
            <div class="platform-icon">
              <NIcon :component="item.icon" :size="22" aria-hidden="true" />
            </div>
            <div class="platform-text">
              <h3 class="platform-name">{{ item.name }}</h3>
              <p class="platform-kind">{{ item.kind }} · {{ item.ext }} 安装包</p>
            </div>
          </div>

          <template v-if="item.latest">
            <div class="latest">
              <div class="latest-row">
                <span class="latest-version">v{{ item.latest.versionName }}</span>
                <NTag v-if="item.latest.isForce" size="small" :bordered="false" type="error">强制更新</NTag>
              </div>
              <p class="latest-meta">{{ latestMeta(item.latest) }}</p>
            </div>

            <div class="card-actions">
              <NButton size="small" @click="openVersions(item.platform)">
                <template #icon><NIcon :component="TimeOutline" aria-hidden="true" /></template>
                版本记录（{{ item.versions.length }}）
              </NButton>
              <NButton
                type="primary"
                size="small"
                :disabled="!item.latest.downloadUrl"
                @click="handleDownload(item.latest)"
              >
                <template #icon><NIcon :component="DownloadOutline" aria-hidden="true" /></template>
                下载安装包
              </NButton>
            </div>
          </template>

          <NEmpty v-else size="small" description="该平台暂未发布可下载版本" class="card-empty" />
        </article>
      </div>
    </section>

    <NModal v-model:show="versionsVisible" preset="card" :title="modalTitle" :style="modalStyle">
      <div v-if="activeSection" class="modal-body">
        <div v-for="(version, index) in activeSection.versions" :key="version.id" class="version-row">
          <div class="version-line">
            <span class="version-no">v{{ version.versionName }}</span>
            <NTag v-if="index === 0" size="small" :bordered="false" type="success">当前最新</NTag>
            <NTag v-if="version.isForce" size="small" :bordered="false" type="error">强制更新</NTag>
            <span class="version-date">{{ version.createTime }}</span>
          </div>
          <p v-if="version.changelog" class="version-changelog">{{ version.changelog }}</p>
          <div class="version-foot">
            <span>{{ fileMeta(version) }}</span>
            <NButton text type="primary" size="small" :disabled="!version.downloadUrl" @click="handleDownload(version)">
              下载
            </NButton>
          </div>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.app-download-page {
  /* 撑满内容区、最宽 1400px 居中；窄屏时随容器收缩，不横向溢出 */
  width: 100%;
  max-width: 1400px;
  min-height: calc(100vh - 120px);
  margin: 0 auto;
  padding: 16px;
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.page-head-text {
  min-width: 0;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.page-desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-2);
}

.platform-group {
  margin-bottom: 16px;
}

.group-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.group-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.group-extra {
  font-size: 12px;
  color: var(--text-3);
}

.platform-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.platform-card {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  padding: 16px 20px;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.platform-head {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
  width: 260px;
  min-width: 0;
}

.platform-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.1);
}

.platform-text {
  min-width: 0;
}

.platform-name {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.platform-kind {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-3);
}

.latest {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  min-width: 0;
  text-align: right;
}

.latest-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.latest-version {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.latest-meta {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}

.card-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.card-empty {
  flex: none;
  margin-left: auto;
}

.modal-body {
  max-height: 60vh;
  overflow-y: auto;
}

.version-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 0;
}

.version-row:first-child {
  padding-top: 0;
}

.version-row:last-child {
  padding-bottom: 0;
}

.version-row + .version-row {
  border-top: 1px solid var(--line-color);
}

.version-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.version-no {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.version-date {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.version-changelog {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
  white-space: pre-line;
}

.version-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--text-3);
}

@media (max-width: 960px) {
  .platform-card {
    flex-wrap: wrap;
    gap: 12px;
  }

  .platform-head {
    flex: 1 1 100%;
    width: auto;
  }

  .latest {
    flex: 1 1 auto;
    align-items: flex-start;
    text-align: left;
  }

  .card-actions {
    flex: 1 1 100%;
    justify-content: flex-end;
  }

  .card-empty {
    flex: 1 1 100%;
    margin-left: 0;
  }
}
</style>

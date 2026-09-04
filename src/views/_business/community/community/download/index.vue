<script setup lang="ts">
/**
 * 客户端下载页面
 * 支持 PC 端和移动端下载引导
 * @author chenweihua
 */
import { ref } from 'vue';
import { NIcon } from 'naive-ui';


defineOptions({ name: 'DownloadClient' });

const activePlatform = ref<'pc' | 'mobile' | 'mac' | 'linux'>('pc');

const platforms = [
  {
    key: 'pc',
    label: 'Windows',
    icon: 'windows',
    arch: 'x64',
    latestVersion: '3.2.0',
    latestDate: '2026-03-28',
    downloadUrl: '#',
    md5: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6',
    size: '128 MB',
    features: [
      '完整功能支持',
      'Windows 10 及以上',
      '支持 ARM64 架构',
      '自动更新',
      '深色模式'
    ],
    whatsNew: [
      '性能优化：启动速度提升 30%',
      '新增工作流草稿自动保存',
      '修复文件上传中断问题',
      '社区模块全面升级'
    ]
  },
  {
    key: 'mac',
    label: 'macOS',
    icon: 'apple',
    arch: 'Universal',
    latestVersion: '3.2.0',
    latestDate: '2026-03-28',
    downloadUrl: '#',
    md5: 'b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7',
    size: '156 MB',
    features: [
      'M 系列芯片原生支持',
      '支持 macOS 12 Monterey 及以上',
      'Apple Silicon 优化',
      '自动更新',
      '深色模式'
    ],
    whatsNew: [
      '适配 macOS Sequoia',
      '新增通知中心小组件',
      '性能优化：内存占用降低 20%'
    ]
  },
  {
    key: 'linux',
    label: 'Linux',
    icon: 'linux',
    arch: 'x64 / ARM64',
    latestVersion: '3.2.0',
    latestDate: '2026-03-28',
    downloadUrl: '#',
    md5: 'c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
    size: '98 MB',
    features: [
      'Ubuntu 20.04+ / Debian 11+ / CentOS 8+',
      '支持 x64 和 ARM64',
      'AppImage 便携版',
      'DEB / RPM 包'
    ],
    whatsNew: [
      '新增 AppImage 便携版',
      '修复 Wayland 下的显示问题'
    ]
  },
  {
    key: 'mobile',
    label: '移动端',
    icon: 'mobile',
    arch: 'Android / iOS',
    latestVersion: '3.2.0',
    latestDate: '2026-03-28',
    downloadUrl: '#',
    md5: '',
    size: 'Android 68 MB / iOS 85 MB',
    features: [
      'Android 8.0+',
      'iOS 14.0+',
      '原生应用体验',
      '扫码登录 PC 端',
      '消息推送通知'
    ],
    whatsNew: [
      '全新 UI 界面',
      '支持 Face ID / 指纹解锁',
      '新增工作流审批快捷操作',
      '离线缓存支持'
    ]
  }
];

const qrCodeData = ref([
  { label: 'Android', url: 'https://www.example.com/download/android' },
  { label: 'iOS', url: 'https://www.example.com/download/ios' }
]);

const currentPlatform = ref(platforms[0]);

function selectPlatform(key: 'pc' | 'mobile' | 'mac' | 'linux') {
  activePlatform.value = key;
  currentPlatform.value = platforms.find(p => p.key === key) || platforms[0];
}

function copyLink(url: string) {
  navigator.clipboard.writeText(url).then(() => {
    window.$message.success('下载链接已复制');
  });
}

function openDownload(url: string) {
  window.open(url, '_blank');
}

function getPlatformIcon(icon: string) {
  const iconMap: Record<string, string> = {
    windows: 'Windows',
    apple: 'Apple',
    linux: 'Linux',
    mobile: 'Mobile'
  };
  return iconMap[icon] || icon;
}

const systemRequirements = {
  pc: [
    { label: '操作系统', value: 'Windows 10 或更高版本（64位）' },
    { label: '处理器', value: 'Intel Core i5 或同等处理器' },
    { label: '内存', value: '8 GB RAM' },
    { label: '存储', value: '2 GB 可用空间' },
    { label: '显卡', value: '支持 DirectX 11' },
    { label: '网络', value: '宽带互联网连接' }
  ],
  mac: [
    { label: '操作系统', value: 'macOS 12 Monterey 或更高版本' },
    { label: '芯片', value: 'Intel 或 Apple Silicon' },
    { label: '内存', value: '8 GB RAM' },
    { label: '存储', value: '2 GB 可用空间' },
    { label: '网络', value: '宽带互联网连接' }
  ],
  linux: [
    { label: '操作系统', value: 'Ubuntu 20.04+ / Debian 11+ / CentOS 8+' },
    { label: '处理器', value: 'x64 或 ARM64' },
    { label: '内存', value: '4 GB RAM' },
    { label: '存储', value: '2 GB 可用空间' }
  ]
};
</script>

<template>
  <div class="download-page">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-content">
        <h1 class="page-title">
          <NIcon class="title-icon" aria-hidden="true"><i class="i-icon-park-outline-download-four" /></NIcon>
          客户端下载
        </h1>
        <p class="page-desc">FlowEngine 全平台客户端 | 随时随地，高效办公</p>
      </div>
    </div>

    <!-- 平台切换 -->
    <div class="platform-tabs">
      <div
        v-for="p in platforms"
        :key="p.key"
        class="platform-tab"
        :class="{ active: activePlatform === p.key }"
        @click="selectPlatform(p.key as any)"
       role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <span class="tab-label">{{ p.label }}</span>
        <span class="tab-arch">{{ p.arch }}</span>
      </div>
    </div>

    <div class="download-content">
      <!-- 左侧：版本信息 -->
      <div class="left-panel">
        <n-card class="version-card">
          <div class="version-header">
            <div class="version-title">
              <h2>{{ currentPlatform.label }} 客户端</h2>
              <n-tag type="success" size="small">v{{ currentPlatform.latestVersion }}</n-tag>
            </div>
            <p class="version-date">更新日期：{{ currentPlatform.latestDate }}</p>
          </div>

          <div class="download-buttons">
            <n-button type="primary" size="large" block @click="openDownload(currentPlatform.downloadUrl)">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-download-four" /></NIcon>
              </template>
              立即下载 ({{ currentPlatform.size }})
            </n-button>
            <n-button size="large" block @click="copyLink(currentPlatform.downloadUrl)">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-copy" /></NIcon>
              </template>
              复制下载链接
            </n-button>
          </div>

          <!-- MD5 校验 -->
          <div v-if="currentPlatform.md5" class="md5-info">
            <span class="md5-label">MD5:</span>
            <span class="md5-value">{{ currentPlatform.md5 }}</span>
            <n-button text size="tiny" @click="copyLink(currentPlatform.md5)">
              <NIcon aria-hidden="true"><i class="i-icon-park-outline-copy" /></NIcon>
            </n-button>
          </div>

          <!-- 功能特性 -->
          <div class="features-section">
            <h3 class="section-title">
              <NIcon aria-hidden="true"><i class="i-icon-park-outline-check-one" /></NIcon>
              功能特性
            </h3>
            <ul class="feature-list">
              <li v-for="f in currentPlatform.features" :key="f">
                <NIcon class="feature-icon" aria-hidden="true"><i class="i-icon-park-outline-check-circle" /></NIcon>
                {{ f }}
              </li>
            </ul>
          </div>

          <!-- 更新日志 -->
          <div class="whats-new-section">
            <h3 class="section-title">
              <NIcon aria-hidden="true"><i class="i-icon-park-outline-history" /></NIcon>
              本次更新
            </h3>
            <ul class="whats-new-list">
              <li v-for="item in currentPlatform.whatsNew" :key="item">
                <NIcon class="whats-new-icon" aria-hidden="true"><i class="i-icon-park-outline-sparkle" /></NIcon>
                {{ item }}
              </li>
            </ul>
          </div>
        </n-card>

        <!-- 系统要求 -->
        <n-card class="sys-req-card">
          <template #header>
            <span>系统要求</span>
          </template>
          <n-descriptions :column="1" label-placement="left" size="small">
            <n-descriptions-item
              v-for="req in (systemRequirements[currentPlatform.key as keyof typeof systemRequirements] || systemRequirements.pc)"
              :key="req.label"
              :label="req.label"
            >
              {{ req.value }}
            </n-descriptions-item>
          </n-descriptions>
        </n-card>
      </div>

      <!-- 右侧：移动端二维码 -->
      <div class="right-panel">
        <n-card class="qr-card">
          <template #header>
            <span>扫码下载移动端</span>
          </template>
          <div class="qr-list">
            <div v-for="qr in qrCodeData" :key="qr.label" class="qr-item">
              <div class="qr-placeholder">
                <NIcon class="qr-icon" aria-hidden="true"><i class="i-icon-park-outline-qr-code" /></NIcon>
                <p>{{ qr.label }}</p>
              </div>
              <p class="qr-label">{{ qr.label }} 扫码下载</p>
              <n-button text size="small" @click="copyLink(qr.url)">
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-copy" /></NIcon> 复制链接
              </n-button>
            </div>
          </div>
        </n-card>

        <!-- 其他下载方式 -->
        <n-card class="other-download-card">
          <template #header>
            <span>其他下载方式</span>
          </template>
          <n-space vertical>
            <n-button block @click="openDownload('#')">
              <template #icon><NIcon aria-hidden="true"><i class="i-icon-park-outline-cloud-download" /></NIcon></template>
              官网下载页
            </n-button>
            <n-button block @click="openDownload('#')">
              <template #icon><NIcon aria-hidden="true"><i class="i-icon-park-outline-shopping-bag" /></NIcon></template>
              应用商店搜索
            </n-button>
            <n-button block @click="openDownload('#')">
              <template #icon><NIcon aria-hidden="true"><i class="i-icon-park-outline-link-circle" /></NIcon></template>
              镜像站下载（海外用户）
            </n-button>
          </n-space>
        </n-card>

        <!-- 联系方式 -->
        <n-card class="contact-card">
          <template #header>
            <span>遇到问题？</span>
          </template>
          <n-space vertical>
            <p class="contact-text">
              如遇下载或安装问题，请联系技术支持：
            </p>
            <n-space>
              <n-tag>📧 support@flowengine.com</n-tag>
              <n-tag>📞 400-888-8888</n-tag>
            </n-space>
            <n-button type="primary" text @click="openDownload('#')">
              <NIcon aria-hidden="true"><i class="i-icon-park-outline-help" /></NIcon> 查看常见问题
            </n-button>
          </n-space>
        </n-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.download-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea22 0%, #764ba222 100%);
  padding: 0 16px 32px;
}

.page-header {
  text-align: center;
  padding: 48px 16px 32px;
  margin-bottom: 24px;
}

.header-content {
  max-width: 600px;
  margin: 0 auto;
}

.title-icon {
  font-size: 40px;
  vertical-align: middle;
  margin-right: 12px;
}

.page-title {
  font-size: 36px;
  font-weight: 700;
  margin: 0 0 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.page-desc {
  font-size: 16px;
  color: var(--n-text-color-3);
  margin: 0;
}

.platform-tabs {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-bottom: 24px;
  flex-wrap: wrap;
}

.platform-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 24px;
  border-radius: 12px;
  cursor: pointer;
  border: 2px solid var(--n-border-color);
  background: var(--n-color);
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  min-width: 100px;
}

.platform-tab:hover {
  border-color: var(--n-primary-color);
  transform: translateY(-2px);
}

.platform-tab.active {
  border-color: var(--n-primary-color);
  background: var(--n-primary-color-suppl);
}

.tab-label {
  font-size: 15px;
  font-weight: 600;
}

.tab-arch {
  font-size: 11px;
  color: var(--n-text-color-3);
  margin-top: 2px;
}

.download-content {
  display: grid;
  grid-template-columns: 1fr 360px;
  gap: 20px;
  max-width: 1000px;
  margin: 0 auto;
}

@media (max-width: 768px) {
  .download-content {
    grid-template-columns: 1fr;
  }
}

.left-panel,
.right-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.version-card {
  border-radius: 16px;
}

.version-header {
  margin-bottom: 20px;
}

.version-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}

.version-title h2 {
  font-size: 22px;
  font-weight: 700;
  margin: 0;
}

.version-date {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin: 0;
}

.download-buttons {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
}

.md5-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  background: var(--n-color-target);
  padding: 6px 10px;
  border-radius: 6px;
  margin-bottom: 16px;
}

.md5-label {
  font-weight: 600;
  color: var(--n-text-color-2);
}

.md5-value {
  font-family: monospace;
  color: var(--n-text-color-3);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  margin: 20px 0 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.feature-list,
.whats-new-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.feature-list li,
.whats-new-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--n-text-color-2);
}

.feature-list li .feature-icon {
  color: #52c41a;
}

.whats-new-list li .whats-new-icon {
  color: var(--n-primary-color);
}

.features-section,
.whats-new-section {
  border-top: 1px solid var(--n-border-color);
}

.qr-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
  align-items: center;
}

.qr-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.qr-placeholder {
  width: 140px;
  height: 140px;
  background: var(--n-color-target);
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px solid var(--n-border-color);
}

.qr-icon {
  font-size: 48px;
  color: var(--n-text-color-3);
}

.qr-label {
  font-size: 13px;
  font-weight: 600;
  margin: 0;
}

.contact-text {
  font-size: 14px;
  color: var(--n-text-color-2);
  margin: 0 0 8px;
}

.sys-req-card {
  border-radius: 12px;
}
</style>

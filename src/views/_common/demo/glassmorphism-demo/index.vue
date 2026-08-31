<script setup lang="ts">
/**
 * GlassmorphismDemoPage — 玻璃拟态主题演示页面
 *
 * 展示内容：
 * 1. 玻璃卡片效果（GlassCard 组件）
 * 2. 玻璃弹窗（NModal + 玻璃样式）
 * 3. 玻璃抽屉（NDrawer + 玻璃样式）
 * 4. 亮/暗双主题切换
 * 5. 不同模糊度和圆角的对比
 *
 * 20260831-陈伟华-初始版本
 */
import { ref, computed } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import GlassCard from '@/components/business/glass-card/GlassCard.vue';

defineOptions({
  name: 'GlassmorphismDemo'
});

const themeStore = useThemeStore();
const isDark = computed(() => themeStore.darkMode);

const showModal = ref(false);
const showDrawer = ref(false);

/** 页面渐变背景（亮色/暗色不同） */
const pageBg = computed(() =>
  isDark.value
    ? 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)'
    : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
);

/** 玻璃弹窗/抽屉的样式 */
const glassOverlayStyle = computed(() => ({
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  background: isDark.value ? 'rgba(30, 41, 59, 0.55)' : 'rgba(255, 255, 255, 0.65)',
  border: `1px solid ${isDark.value ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.2)'}`,
  boxShadow: '0 8px 32px rgba(31, 38, 135, 0.25)',
  borderRadius: '16px'
}));
</script>

<template>
  <div class="glass-demo-page" :style="{ background: pageBg }">
    <div class="glass-demo-content">
      <h1 class="glass-demo-title">Glassmorphism UI 玻璃拟态演示</h1>
      <p class="glass-demo-subtitle">backdrop-filter: blur(12px) · 自动降级 · 亮暗双主题</p>

      <!-- 基础卡片展示 -->
      <div class="glass-demo-row">
        <GlassCard :dark="isDark" :blur="12" radius="16px" padding="24px">
          <h3>标准玻璃卡片</h3>
          <p>blur: 12px · radius: 16px</p>
          <p>这是 GlassCard 组件的标准效果，使用 backdrop-filter 实现毛玻璃模糊。</p>
        </GlassCard>

        <GlassCard :dark="isDark" :blur="8" radius="20px" padding="20px">
          <h3>柔和模糊卡片</h3>
          <p>blur: 8px · radius: 20px</p>
          <p>减小模糊半径，增加圆角，营造更柔和的视觉效果。</p>
        </GlassCard>

        <GlassCard :dark="isDark" :blur="20" radius="12px" padding="28px">
          <h3>强模糊卡片</h3>
          <p>blur: 20px · radius: 12px</p>
          <p>增大模糊半径，适合需要强隔离感的场景。</p>
        </GlassCard>
      </div>

      <!-- 交互按钮区 -->
      <div class="glass-demo-actions">
        <NButton type="primary" @click="showModal = true">打开玻璃弹窗</NButton>
        <NButton @click="showDrawer = true">打开玻璃抽屉</NButton>
        <NButton quaternary @click="themeStore.toggleThemeScheme">
          切换{{ isDark ? '亮色' : '暗色' }}主题
        </NButton>
      </div>

      <!-- 玻璃弹窗 -->
      <NModal v-model:show="showModal" :style="glassOverlayStyle" preset="card" :title="'玻璃弹窗'">
        <div style="padding: 16px">
          <p>这是一个使用毛玻璃效果的弹窗。</p>
          <p>背景使用 backdrop-filter: blur(12px) 实现模糊。</p>
          <p>当浏览器不支持时，会自动降级为半透明纯色背景。</p>
        </div>
      </NModal>

      <!-- 玻璃抽屉 -->
      <NDrawer v-model:show="showDrawer" :width="420" :style="glassOverlayStyle">
        <NDrawerContent title="玻璃抽屉" :style="{ background: 'transparent' }">
          <p>这是一个使用毛玻璃效果的抽屉。</p>
          <p>背景模糊让抽屉背后的内容依然可见，但不会干扰阅读。</p>
          <p>适合需要保持上下文感知的场景。</p>
        </NDrawerContent>
      </NDrawer>
    </div>
  </div>
</template>

<style scoped>
.glass-demo-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
}

.glass-demo-content {
  max-width: 960px;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 32px;
}

.glass-demo-title {
  color: #fff;
  font-size: 28px;
  font-weight: 700;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  margin: 0;
}

.glass-demo-subtitle {
  color: rgba(255, 255, 255, 0.8);
  font-size: 14px;
  margin: 0;
}

.glass-demo-row {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  justify-content: center;
}

.glass-demo-row > * {
  flex: 1;
  min-width: 260px;
  max-width: 300px;
}

.glass-demo-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: center;
}
</style>

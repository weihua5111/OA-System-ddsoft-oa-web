<!--
  20261006-chenweihua
  SolidBannerViewer — 纯色横幅（问候/公告）
  支持渐变背景 + 用户信息问候
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * SolidBannerViewer — 纯色/渐变横幅
 */
import { computed } from 'vue';
import Avatar from '../shared/Avatar.vue';
import { useGreeter, useUser } from '../../../composables/biz/useUser';
import type { BusinessComponentConfig } from '../../../types/business';

interface Props {
  config: BusinessComponentConfig & {
    gradient?: { from: string; to: string };
    subtitle?: string;
    showUser?: boolean;
  };
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 800,
  height: 120
});

const { greeting } = useGreeter();
const { displayName } = useUser({ userName: '用户' });

const userName = computed(() => displayName.value);
const userAvatar = computed(() => '');
const showUser = computed(() => props.config.showUser ?? true);

const bannerStyle = computed(() => {
  const g = props.config.gradient;
  const background = g ? `linear-gradient(135deg, ${g.from}, ${g.to})` : '#3b82f6';
  return { width: `${props.width}px`, height: `${props.height}px`, background };
});
</script>

<template>
  <div class="solid-banner-viewer" :style="bannerStyle">
    <div class="solid-banner-viewer__content">
      <h3>{{ greeting }}</h3>
      <p v-if="config.subtitle">{{ config.subtitle }}</p>
    </div>
    <div v-if="showUser" class="solid-banner-viewer__user">
      <Avatar :name="userName" :src="userAvatar" size="lg" />
      <span>{{ userName }}</span>
    </div>
  </div>
</template>

<style scoped>
.solid-banner-viewer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 100%;
  padding: 24px 32px;
  border-radius: 12px;
  color: #fff;
}
.solid-banner-viewer__content h3 {
  margin: 0 0 6px;
  font-size: 22px;
  font-weight: 600;
}
.solid-banner-viewer__content p {
  margin: 0;
  font-size: 14px;
  opacity: 0.85;
}
.solid-banner-viewer__user {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
  font-weight: 500;
}
</style>

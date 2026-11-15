<script setup lang="ts">
/**
 * FlowEngine IM 位置消息组件
 * 展示名称/地址，点击用系统地图或高德 URI 打开
 */
import { computed } from 'vue';
import type { Message } from '../types/im';
import { parseImLocationPayload } from '../utils/message-normalize';

interface Props {
  message: Message | any;
  isMine?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isMine: false
});

const location = computed(() => parseImLocationPayload(props.message));

const title = computed(() => location.value?.name || '位置');
const subtitle = computed(() => {
  const loc = location.value;
  if (!loc) return '';
  if (loc.address) return loc.address;
  return `${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)}`;
});

function openInMap() {
  const loc = location.value;
  if (!loc) return;
  const name = encodeURIComponent(loc.name || '位置');
  // 高德 URI（手机/桌面都能开）；失败时浏览器仍可回落到 OSM
  const amap = `https://uri.amap.com/marker?position=${loc.lng},${loc.lat}&name=${name}`;
  window.open(amap, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div
    class="location-message"
    :class="{ 'is-mine': isMine }"
    role="button"
    tabindex="0"
    title="点击在地图中查看"
    @click="openInMap"
    @keydown.enter.prevent="openInMap"
    @keydown.space.prevent="openInMap"
  >
    <div class="location-map-preview" aria-hidden="true">
      <i class="location-pin i-carbon-location-filled" />
      <span v-if="location" class="location-coords">{{ location.lat.toFixed(4) }}, {{ location.lng.toFixed(4) }}</span>
    </div>
    <div class="location-meta">
      <div class="location-title">{{ title }}</div>
      <div class="location-sub">{{ subtitle }}</div>
    </div>
  </div>
</template>

<style scoped>
.location-message {
  width: 220px;
  max-width: 70vw;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  background: var(--fill-2, #f5f5f5);
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.06));
}

.location-message.is-mine {
  background: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.2);
}

.location-map-preview {
  height: 88px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background:
    radial-gradient(circle at 30% 40%, rgba(24, 144, 255, 0.18), transparent 55%),
    linear-gradient(160deg, #e8f4ff 0%, #f0f7f2 100%);
}

.is-mine .location-map-preview {
  background:
    radial-gradient(circle at 30% 40%, rgba(255, 255, 255, 0.22), transparent 55%),
    linear-gradient(160deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.05) 100%);
}

.location-pin {
  font-size: 28px;
  color: rgb(var(--primary-color));
}

.is-mine .location-pin {
  color: #fff;
}

.location-coords {
  font-size: 11px;
  color: var(--text-3, #999);
}

.is-mine .location-coords {
  color: rgba(255, 255, 255, 0.75);
}

.location-meta {
  padding: 8px 10px 10px;
}

.location-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1, #222);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-mine .location-title {
  color: #fff;
}

.location-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-3, #888);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-mine .location-sub {
  color: rgba(255, 255, 255, 0.72);
}
</style>

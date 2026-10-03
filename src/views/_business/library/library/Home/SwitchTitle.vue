<script setup lang="ts">
import { ref } from 'vue';
import { NIcon } from 'naive-ui';

interface SwitchItem {
  id?: string;
  name: string;
  [key: string]: any;
}

const props = defineProps<{
  titleName: string;
  switchList?: SwitchItem[];
  activeIndex?: number;
  moreLink?: string;
}>();

const emit = defineEmits<{
  (e: 'tabChange', index: number, item: SwitchItem): void;
  (e: 'moreClick'): void;
}>();

const activeIndex = ref(props.activeIndex ?? 0);

const switchTab = (index: number, item: SwitchItem) => {
  activeIndex.value = index;
  emit('tabChange', index, item);
};

const goMore = () => {
  emit('moreClick');
};
</script>

<template>
  <div class="switch-title">
    <div class="title-left">
      <span class="line"></span>
      <span class="title-text">{{ titleName }}</span>
    </div>
    <div class="title-right">
      <div
        v-for="(item, i) in switchList"
        :key="i"
        class="title-right-box"
        :class="[{ active: activeIndex === i }]"
        role="button"
        tabindex="0"
        @click="switchTab(i, item)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        {{ item.name }}
      </div>
      <div
        class="title-right-more"
        role="button"
        tabindex="0"
        @click="goMore"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        更多
        <NIcon size="14" aria-hidden="true"><ChevronForward /></NIcon>
      </div>
    </div>
  </div>
</template>

<style scoped>
.switch-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.title-left {
  display: flex;
  align-items: center;
}

.line {
  width: 6px;
  height: 22px;
  background: #4e80fd;
  border-radius: 3px;
}

.title-text {
  font-size: 22px;
  font-weight: 600;
  color: #222222;
  margin-left: 12px;
}

.title-right {
  display: flex;
  align-items: center;
}

.title-right-box {
  padding: 6px 16px;
  font-size: 14px;
  color: #666666;
  cursor: pointer;
  border-radius: 16px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.title-right-box:hover {
  color: #4e80fd;
}

.title-right-box.active {
  background: #4e80fd;
  color: #ffffff;
}

.title-right-more {
  display: flex;
  align-items: center;
  margin-left: 12px;
  font-size: 14px;
  color: #999999;
  cursor: pointer;
}

.title-right-more:hover {
  color: #4e80fd;
}
</style>

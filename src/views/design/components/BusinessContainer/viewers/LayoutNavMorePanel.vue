<script lang="ts" setup>
import { computed, ref } from 'vue';
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
import type { LayoutNavMoreStyle } from '@/views/design/types/businessContainer';
import LayoutNavMenuTree, { type LayoutNavNode } from './LayoutNavMenuTree.vue';

const props = withDefaults(
  defineProps<{
    items: LayoutNavNode[];
    moreStyle?: LayoutNavMoreStyle;
    moreIconUrl?: string;
    activeIndex?: string;
    /** 顶栏 bottom-start；侧栏 right-start */
    placement?: 'bottom-start' | 'right-start';
    /** 侧栏时触发图标水平居中 */
    side?: boolean;
  }>(),
  {
    moreStyle: 'normal',
    moreIconUrl: '',
    activeIndex: '',
    placement: 'bottom-start',
    side: false
  }
);

const emit = defineEmits<{
  (e: 'select', index: string): void;
}>();

const open = ref(false);

/** 应用样式：一级=分类，卡片=子节点（无子则自身） */
const appGroups = computed(() =>
  (props.items || []).map(root => {
    const cards = root.children && root.children.length > 0 ? root.children : [root];
    return {
      id: root.id,
      name: root.name,
      icon: root.icon || '',
      cards
    };
  })
);

function cardIconStyle(card: LayoutNavNode) {
  if (card.icon) return {};
  return { background: '#409eff' };
}

function onSelect(index: string) {
  open.value = false;
  emit('select', index);
}

defineOptions({ name: 'LayoutNavMorePanel' });
</script>

<template>
  <!-- 20260914-chenweihua-更多：仅图标；常规树 / 应用面板 -->
  <ElPopover
    v-model:visible="open"
    :placement="placement"
    :width="moreStyle === 'app' ? 560 : 220"
    trigger="click"
    :teleported="true"
    popper-class="lc-nav-more-popper"
    :class="{ 'lc-more-pop--side': side }"
  >
    <template #reference>
      <button type="button" class="lc-more-trigger" :class="{ 'lc-more-trigger--side': side }" title="更多" @click.stop>
        <img v-if="moreIconUrl" class="lc-more-trigger__img" :src="moreIconUrl" alt="" />
        <span v-else class="lc-more-trigger__dots" aria-hidden="true">⋯</span>
      </button>
    </template>

    <!-- 常规：嵌套菜单树 -->
    <div v-if="moreStyle === 'normal'" class="lc-more-normal">
      <ElMenu class="lc-more-el-menu" :default-active="activeIndex" @select="onSelect">
        <LayoutNavMenuTree :items="items" />
      </ElMenu>
    </div>

    <!-- 应用：一级=分类，子级=卡片 -->
    <div v-else class="lc-more-app">
      <section v-for="cat in appGroups" :key="cat.id" class="lc-more-app__section">
        <div class="lc-more-app__head">
          <span v-if="cat.icon" class="lc-more-app__head-icon">
            <SmartIcon :icon="cat.icon" />
          </span>
          <span class="lc-more-app__head-title">{{ cat.name }}</span>
          <span class="lc-more-app__head-count">{{ cat.cards.length }}个</span>
        </div>
        <div class="lc-more-app__grid">
          <button
            v-for="card in cat.cards"
            :key="card.id"
            type="button"
            class="lc-more-app__card"
            @click="onSelect(card.id)"
          >
            <div class="lc-more-app__card-icon" :style="cardIconStyle(card)">
              <SmartIcon v-if="card.icon" :icon="card.icon" />
              <span v-else>{{ (card.name || '?').slice(0, 1) }}</span>
            </div>
            <div class="lc-more-app__card-text">
              <div class="lc-more-app__card-title">{{ card.name }}</div>
              <div v-if="card.intro" class="lc-more-app__card-intro">{{ card.intro }}</div>
            </div>
          </button>
        </div>
      </section>
      <div v-if="!appGroups.length" class="lc-more-empty">暂无更多菜单</div>
    </div>
  </ElPopover>
</template>

<style scoped>
.lc-more-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin: 0 4px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  border-radius: 4px;
  color: inherit;
  flex-shrink: 0;
}

/* 20260914-chenweihua-侧栏更多：整行居中，图标左右居中 */
.lc-more-trigger--side {
  width: 100%;
  margin: 4px 0;
  box-sizing: border-box;
}

.lc-more-trigger:hover {
  background: var(--lc-menu-hover-bg, var(--fill-2, rgb(247, 248, 250)));
}

.lc-more-trigger__img {
  width: 20px;
  height: 20px;
  object-fit: contain;
}

.lc-more-trigger__dots {
  font-size: 22px;
  line-height: 1;
  font-weight: 700;
  letter-spacing: 1px;
}

.lc-more-normal {
  max-height: 360px;
  overflow: auto;
}

.lc-more-el-menu {
  border-right: none;
}

.lc-more-app {
  max-height: 420px;
  overflow: auto;
  padding: 4px 0;
}

.lc-more-app__section + .lc-more-app__section {
  margin-top: 16px;
}

.lc-more-app__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  padding: 0 4px;
}

.lc-more-app__head-icon {
  display: inline-flex;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  overflow: hidden;
}

.lc-more-app__head-icon :deep(img),
.lc-more-app__head-icon :deep(.iconify-wrap),
.lc-more-app__head-icon :deep(svg) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.lc-more-app__head-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}

.lc-more-app__head-count {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}

.lc-more-app__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.lc-more-app__card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  text-align: left;
  padding: 10px;
  border: 0;
  border-radius: 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  box-shadow: 0 0 0 1px #ebeef5 inset;
}

.lc-more-app__card:hover {
  background: #ecf5ff;
}

.lc-more-app__card-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: #fff;
  font-weight: 600;
  font-size: 16px;
}

.lc-more-app__card-icon img,
.lc-more-app__card-icon :deep(img),
.lc-more-app__card-icon :deep(.iconify-wrap),
.lc-more-app__card-icon :deep(svg) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.lc-more-app__card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  line-height: 1.3;
}

.lc-more-app__card-intro {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.lc-more-empty {
  padding: 24px;
  text-align: center;
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 13px;
}
</style>

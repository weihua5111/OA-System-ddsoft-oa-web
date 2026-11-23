/** * 菜单样式组件 * 用于预览和显示菜单的样式效果 * 参考前端路由 menuAdmin/components/menuStyle.vue 实现 */
<script setup lang="ts">
import { computed, watch } from 'vue';
import { NCarousel } from 'naive-ui';

// 20260830-陈伟华-统一图标渲染：支持 upload/library/iconify 三种类型
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';

const props = defineProps<{
  /** 菜单数据列表 */
  menuData?: any[];
  /** 更多设置样式 */
  moreCss?: string | number;
  /** 菜单配置信息 */
  menuConfig?: any;
}>();

const emit = defineEmits<{
  (e: 'checkMenuClick', data: any): void;
}>();

defineOptions({
  name: 'MenuStyle'
});

// 图片列表
const imageList = computed(() => {
  if (!props.menuConfig?.imgList) return [];
  return props.menuConfig.imgList.split(',').filter((url: string) => url);
});

// 判断是否有子菜单
function hasChildren(item: any): boolean {
  return item.children && item.children.length > 0;
}

// 判断是否为叶子节点
function isLeaf(item: any): boolean {
  return !item.children || item.children.length === 0;
}

function isImageMenuStyle(): boolean {
  return [4, 5, 6, 7, 8].includes(Number(props.moreCss));
}

function isCategoryMenuStyle(): boolean {
  return [4, 5, 6, 8].includes(Number(props.moreCss));
}

// 处理菜单点击
function handleClick(data: any) {
  emit('checkMenuClick', data);
}

/**
 * 获取图标URL
 * 处理路径格式兼容问题
 */
function getIconUrl(iconPath: string): string {
  if (!iconPath) return '';

  // 如果已经是完整URL，直接返回
  if (iconPath.startsWith('http')) return iconPath;

  // 确保路径以 / 开头
  const normalizedPath = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;

  // 特殊处理：去除 /api 前缀
  if (normalizedPath.startsWith('/api/upload/')) {
    return normalizedPath.replace('/api', '');
  }
  if (normalizedPath.startsWith('/api/userfiles/')) {
    return normalizedPath.replace('/api', '');
  }

  return normalizedPath;
}
</script>

<template>
  <div class="menu-style">
    <!-- 样式3: 卡片式 -->
    <template v-if="moreCss == 3">
      <div v-for="item in menuData" :key="item.id" style="display: inline-block">
        <div
          v-if="isLeaf(item)"
          class="more-menu-3"
          role="button"
          tabindex="0"
          @click="handleClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="menu-img">
            <SmartIcon :icon="item.structureValue" :fallback="item.name?.charAt(0) || '?'" />
          </div>
          <div class="menu-info">
            <span class="menu-info-title">{{ item.name }}</span>
            <br />
            <span class="menu-info-desc">{{ item.subNameOne }}</span>
          </div>
        </div>
      </div>
    </template>

    <!-- 其他样式: 带轮播图 -->
    <template v-else>
      <!-- 轮播图 -->
      <NCarousel v-if="imageList.length > 0 && isImageMenuStyle()" autoplay style="margin-bottom: 14px">
        <div v-for="(src, is) in imageList" :key="is" class="banner-img">
          <img :src="src" alt="" style="width: 100%; border-radius: 12px" />
        </div>
      </NCarousel>

      <!-- 菜单标题 -->
      <div v-if="imageList.length > 0 && moreCss != 2" style="position: absolute; top: 40px; left: 80px">
        <div :style="{ fontSize: (menuConfig?.fontSize || '14') + 'px', color: menuConfig?.color || '#000' }">
          {{ menuConfig?.name }}
        </div>
        <div :style="{ color: menuConfig?.subNameOneColor || '#666', width: '600px', marginTop: '10px' }">
          {{ menuConfig?.subNameOne }}
        </div>
      </div>

      <!-- 样式7: 卡片式（与样式3相同） -->
      <template v-if="moreCss == 7">
        <div v-for="item in menuData" :key="item.id" style="display: inline-block">
          <div
            v-if="isLeaf(item)"
            class="more-menu-3"
            role="button"
            tabindex="0"
            @click="handleClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="menu-img">
              <SmartIcon :icon="item.structureValue" :fallback="item.name?.charAt(0) || '?'" />
            </div>
            <div class="menu-info">
              <span class="menu-info-title">{{ item.name }}</span>
              <br />
              <span class="menu-info-desc">{{ item.subNameOne }}</span>
            </div>
          </div>
        </div>
      </template>

      <!-- 标准菜单样式 -->
      <template v-else>
        <div v-for="item in menuData" :key="item.id">
          <div v-if="hasChildren(item)">
            <!-- 父级标题 -->
            <div class="menu-category-title">{{ item.name }}</div>
            <div v-if="isCategoryMenuStyle()" class="menu-category-subtitle">
              {{ item.subNameOne }}
            </div>

            <!-- 样式1: 横排列表 -->
            <div v-if="moreCss == 1" class="more-menu-list">
              <div
                v-for="child in item.children"
                :key="child.id"
                class="more-menu-1"
                role="button"
                tabindex="0"
                @click="handleClick(child)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <SmartIcon
                  v-if="child.structureValue && child.structure != 0"
                  :icon="child.structureValue"
                  :size="18"
                  :fallback="child.name?.charAt(0) || ''"
                />
                <span v-if="child.structure != 1" class="more-menu-1-name">
                  {{ child.name }}
                </span>
              </div>
            </div>

            <!-- 样式2: 简洁列表 -->
            <div v-else-if="moreCss == 2" class="more-menu-list">
              <div
                v-for="child in item.children"
                :key="child.id"
                class="more-menu-2"
                role="button"
                tabindex="0"
                @click="handleClick(child)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div style="width: 169px; overflow: hidden">{{ child.name }}</div>
              </div>
            </div>

            <!-- 样式4: 卡片网格 -->
            <div v-else-if="moreCss == 4" class="more-menu-grid">
              <div
                v-for="child in item.children"
                :key="child.id"
                class="more-menu-3"
                role="button"
                tabindex="0"
                @click="handleClick(child)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="menu-img">
                  <SmartIcon :icon="child.structureValue" :fallback="child.name?.charAt(0) || '?'" />
                </div>
                <div class="menu-info">
                  <span class="menu-info-title">{{ child.name }}</span>
                  <br />
                  <span class="menu-info-desc">{{ child.subNameOne }}</span>
                </div>
              </div>
            </div>

            <!-- 样式5: 带颜色列表 -->
            <div v-else-if="moreCss == 5" class="more-menu-list">
              <div
                v-for="child in item.children"
                :key="child.id"
                class="more-menu-5"
                role="button"
                tabindex="0"
                @click="handleClick(child)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <SmartIcon
                  v-if="child.structureValue && child.structure != 0"
                  :icon="child.structureValue"
                  :size="18"
                  :fallback="child.name?.charAt(0) || ''"
                />
                {{ child.name }}
              </div>
            </div>

            <!-- 样式6: 大图网格 -->
            <div v-else-if="moreCss == 6" class="more-menu-grid">
              <div
                v-for="child in item.children"
                :key="child.id"
                class="more-menu-6"
                role="button"
                tabindex="0"
                @click="handleClick(child)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                >
                <SmartIcon :icon="child.structureValue" :size="50" :fallback="child.name?.charAt(0) || '?'" />
                <div class="menu-info6">
                  <div class="menu-info-title">{{ child.name }}</div>
                </div>
              </div>
            </div>

            <!-- 样式8: 大卡片 -->
            <div v-else-if="moreCss == 8" class="more-menu-grid">
              <div
                v-for="child in item.children"
                :key="child.id"
                class="more-menu-8"
                role="button"
                tabindex="0"
                @click="handleClick(child)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <SmartIcon
                  :icon="child.structureValue"
                  :fallback="child.subNameOne?.charAt(0) || child.name?.charAt(0) || '?'"
                  style="width: 100%; height: 150px; border-radius: 8px 8px 0 0"
                />
                <div class="menu-info8">
                  <div
                    class="menu-info-title"
                    :style="{ color: child.color, fontSize: (child.fontSize || '14') + 'px' }"
                  >
                    {{ child.subNameOne }}
                  </div>
                  <div class="menu-info-desc">{{ child.name }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.menu-style {
  position: relative;
}

.more-menu-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.more-menu-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.menu-category-title {
  font-weight: 700;
  margin-bottom: 14px;
  font-size: 18px;
}

.menu-category-subtitle {
  margin-bottom: 14px;
  color: var(--text-2);
}

/* 样式1 */
.more-menu-1 {
  display: inline-block;
  width: 160px;
  margin-right: 8px;
  margin-left: 8px;
  margin-bottom: 16px;
  border-radius: 4px;
  background: rgba(247, 247, 247, 1);
  padding: 8px 0;
  text-align: center;
  color: #101010;
  cursor: pointer;
}

.more-menu-1:hover {
  background: #e8f4ff;
}

.more-menu-1-name {
  font-size: 16px;
  display: inline-block;
  white-space: unset;
  width: 127px;
  overflow: hidden;
  white-space: nowrap;
  position: relative;
  top: 5px;
}

/* 样式2 */
.more-menu-2 {
  display: inline-block;
  width: 200px;
  background: #f1f5fb;
  margin-right: 8px;
  margin-left: 8px;
  margin-bottom: 16px;
  padding: 8px 0;
  padding-left: 16px;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
}

.more-menu-2:hover {
  background: #e0e8f5;
}

/* 样式3/4 */
.more-menu-3 {
  display: flex;
  align-items: center;
  padding: 16px;
  margin-right: 20px;
  margin-bottom: 20px;
  width: 220px;
  border-radius: 12px;
  cursor: pointer;
  box-shadow: 0px 0px 10px 0px rgba(215, 215, 215, 0.5);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.more-menu-3:hover {
  background: rgb(var(--container-bg-color));
  box-shadow: 0px 2px 9px 1px rgba(0, 122, 255, 0.2);
}

/* 样式5 */
.more-menu-5 {
  display: inline-block;
  width: 200px;
  background: #f1f5fb;
  margin-right: 8px;
  margin-left: 8px;
  margin-bottom: 16px;
  padding: 8px 0;
  padding-left: 16px;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  color: #0078ff;
}

.more-menu-5:hover {
  background: #e0e8f5;
}

/* 样式6 */
.more-menu-6 {
  display: inline-block;
  width: 120px;
  text-align: center;
  margin-bottom: 10px;
  cursor: pointer;
}

.more-menu-6:hover {
  opacity: 0.8;
}

.menu-info6 {
  margin-top: 10px;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 400;
}

.menu-info-title {
  color: #34365f;
  display: inline-block;
  width: 103px;
}

/* 样式8 */
.more-menu-8 {
  position: relative;
  display: inline-block;
  width: 300px;
  margin-bottom: 20px;
  margin-right: 20px;
  cursor: pointer;
}

.more-menu-8 img {
  border-radius: 8px 8px 0 0;
}

.menu-info8 {
  position: absolute;
  top: 30px;
  left: 30px;
}

.menu-info8 .menu-info-desc {
  padding-left: 8px;
  line-height: 44px;
  font-size: 16px;
  border: 1px solid #f3f3f3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  background: rgb(var(--container-bg-color));
}

/* 通用 */
.menu-icon {
  width: 18px;
  height: 18px;
  margin-right: 8px;
  margin-top: -1px;
  vertical-align: middle;
}

.menu-img {
  width: 50px;
  height: 50px;
  border-radius: 6px;
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
}

.menu-info {
  margin-left: 20px;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 400;
}

.menu-info-title {
  color: #34365f;
}

.menu-info-desc {
  color: var(--text-3);
}

.banner-img {
  height: 150px;
}

.banner-img img {
  height: 150px;
}

/* 轮播样式 */
:deep(.slick-dots-bottom) {
  bottom: 24px;
}
</style>

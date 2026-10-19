<script setup lang="ts">
/**
 * WorkAi +号弹出菜单组件
 * 包含主菜单和各级子菜单（专家/技能/连接器）
 */
import { computed, ref } from 'vue';
import { Icon } from '@iconify/vue';
import { CONNECTOR_LIST, EXPERT_LIST, PLUS_MENU_ITEMS, SKILL_LIST } from '../mock-data';
import type { ConnectorItem, ExpertItem, PlusMenuType, SkillItem } from '../types';

/** 当前展开的子菜单类型：null 表示只显示主菜单 */
const activeSubmenu = ref<PlusMenuType | null>(null);

/** 搜索关键词 */
const searchKeyword = ref('');

/** 过滤后的专家列表 */
const filteredExperts = computed<ExpertItem[]>(() => {
  if (!searchKeyword.value) return EXPERT_LIST;
  const kw = searchKeyword.value.toLowerCase();
  return EXPERT_LIST.filter(item => item.name.toLowerCase().includes(kw));
});

/** 过滤后的技能列表 */
const filteredSkills = computed<SkillItem[]>(() => {
  if (!searchKeyword.value) return SKILL_LIST;
  const kw = searchKeyword.value.toLowerCase();
  return SKILL_LIST.filter(item => item.name.toLowerCase().includes(kw) || item.description.toLowerCase().includes(kw));
});

/** 过滤后的连接器列表 */
const filteredConnectors = computed<ConnectorItem[]>(() => {
  if (!searchKeyword.value) return CONNECTOR_LIST;
  const kw = searchKeyword.value.toLowerCase();
  return CONNECTOR_LIST.filter(item => item.name.toLowerCase().includes(kw));
});

/** 从专家名称获取首字母 */
function getInitial(name: string): string {
  return name.charAt(0);
}

/** 菜单项点击：打开子菜单或执行操作 */
function handleMenuClick(key: PlusMenuType) {
  // 所有项都有子菜单
  activeSubmenu.value = key;
  searchKeyword.value = '';
}

/** 专家项点击 */
function handleExpertClick(expert: ExpertItem) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // TODO: 选择专家
}

/** 技能项点击 */
function handleSkillClick(skill: SkillItem) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // TODO: 选择技能
}

/** 连接器"连接"按钮点击 */
function handleConnectorConnect(conn: ConnectorItem) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // TODO: 连接第三方服务
}

/** 返回主菜单 */
function handleBack() {
  activeSubmenu.value = null;
  searchKeyword.value = '';
}

defineExpose({
  handleBack
});
</script>

<template>
  <!-- ========== 主菜单（+号点击后） ========== -->
  <div v-if="!activeSubmenu" class="plus-menu-popover">
    <div
      v-for="item in PLUS_MENU_ITEMS"
      :key="item.key"
      class="plus-menu-popover__item"
      role="button"
      tabindex="0"
      @click="handleMenuClick(item.key)"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
    >
      <div class="item-left">
        <span class="item-icon">
          <Icon :icon="item.icon" aria-hidden="true" />
        </span>
        <span class="item-label">{{ item.label }}</span>
      </div>
      <span v-if="item.hasChildren" class="item-arrow">
        <Icon icon="ion:chevron-forward-outline" aria-hidden="true" />
      </span>
    </div>

    <div class="plus-menu-popover__divider" />

    <div class="plus-menu-popover__close">
      <span class="close-btn" title="关闭">
        <Icon icon="ion:close-outline" aria-hidden="true" />
      </span>
    </div>
  </div>

  <!-- ========== 子菜单：专家 ========== -->
  <div v-else-if="activeSubmenu === 'expert'" class="submenu-popover">
    <div class="submenu-popover__search">
      <span class="search-icon">
        <Icon icon="ion:search-outline" aria-hidden="true" />
      </span>
      <input v-model="searchKeyword" type="text" placeholder="搜索专家" />
    </div>

    <div class="submenu-popover__list">
      <div
        v-for="expert in filteredExperts"
        :key="expert.key"
        class="submenu-popover__item"
        role="button"
        tabindex="0"
        @click="handleExpertClick(expert)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        >
        <div class="item-avatar" :style="{ background: expert.color || '#666' }">
          {{ getInitial(expert.name) }}
        </div>
        <div class="item-content">
          <div class="item-name">{{ expert.name }}</div>
        </div>
      </div>
    </div>

    <div class="submenu-popover__footer">
      <div
        class="footer-btn"
        role="button"
        tabindex="0"
        @click="handleBack"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <span class="footer-icon">
          <Icon icon="ion:add-outline" aria-hidden="true" />
        </span>
        <span>召唤更多专家</span>
      </div>
    </div>
  </div>

  <!-- ========== 子菜单：技能 ========== -->
  <div v-else-if="activeSubmenu === 'skill'" class="submenu-popover">
    <div class="submenu-popover__search">
      <span class="search-icon">
        <Icon icon="ion:search-outline" aria-hidden="true" />
      </span>
      <input v-model="searchKeyword" type="text" placeholder="搜索技能" />
    </div>

    <div class="submenu-popover__list">
      <div
        v-for="skill in filteredSkills"
        :key="skill.key"
        class="submenu-popover__item"
        role="button"
        tabindex="0"
        @click="handleSkillClick(skill)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <div class="item-color-dot" :style="{ background: skill.color || '#666' }">A</div>
        <div class="item-content">
          <div class="item-name">{{ skill.name }}</div>
          <div class="item-desc">{{ skill.description }}</div>
        </div>
      </div>
    </div>

    <div class="submenu-popover__footer">
      <div class="footer-btn">
        <span class="footer-icon">
          <Icon icon="ion:arrow-up-outline" aria-hidden="true" />
        </span>
        <span>从本地添加技能</span>
      </div>
      <div class="footer-btn">
        <span class="footer-icon">
          <Icon icon="ion:settings-outline" aria-hidden="true" />
        </span>
        <span>管理技能</span>
      </div>
    </div>
  </div>

  <!-- ========== 子菜单：连接器 ========== -->
  <div v-else-if="activeSubmenu === 'connector'" class="submenu-popover">
    <div class="submenu-popover__search">
      <span class="search-icon">
        <Icon icon="ion:search-outline" aria-hidden="true" />
      </span>
      <input v-model="searchKeyword" type="text" placeholder="搜索连接器" />
    </div>

    <div class="submenu-popover__list">
      <div v-for="conn in filteredConnectors" :key="conn.key" class="submenu-popover__item">
        <span class="item-icon">{{ conn.icon }}</span>
        <div class="item-content">
          <div class="item-name">{{ conn.name }}</div>
        </div>
        <span
          class="item-action"
          role="button"
          tabindex="0"
          @click.stop="handleConnectorConnect(conn)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
        >
          {{ conn.connected ? '已连接' : '连接' }}
        </span>
      </div>
    </div>

    <div class="submenu-popover__footer">
      <div class="footer-btn">
        <span class="footer-icon">
          <Icon icon="ion:construct-outline" aria-hidden="true" />
        </span>
        <span>管理连接器</span>
      </div>
    </div>
  </div>

  <!-- ========== 子菜单：模式（占位，与顶部 ModeTabs 对应） ========== -->
  <div v-else-if="activeSubmenu === 'mode'" class="submenu-popover">
    <div class="submenu-popover__list">
      <div
        class="submenu-popover__item"
        role="button"
        tabindex="0"
        @click="handleBack"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <span class="item-icon">
          <Icon icon="ion:briefcase-outline" aria-hidden="true" />
        </span>
        <div class="item-content">
          <div class="item-name">日常办公</div>
        </div>
      </div>
      <div
        class="submenu-popover__item"
        role="button"
        tabindex="0"
        @click="handleBack"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <span class="item-icon">
          <Icon icon="ion:code-slash-outline" aria-hidden="true" />
        </span>
        <div class="item-content">
          <div class="item-name">代码开发</div>
        </div>
      </div>
      <div
        class="submenu-popover__item"
        role="button"
        tabindex="0"
        @click="handleBack"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <span class="item-icon">
          <Icon icon="ion:color-palette-outline" aria-hidden="true" />
        </span>
        <div class="item-content">
          <div class="item-name">设计创意</div>
        </div>
      </div>
    </div>
  </div>

  <!-- ========== 子菜单：添加文件（占位） ========== -->
  <div v-else-if="activeSubmenu === 'file'" class="submenu-popover">
    <div class="submenu-popover__list">
      <div class="submenu-popover__item">
        <span class="item-icon">
          <Icon icon="ion:document-outline" aria-hidden="true" />
        </span>
        <div class="item-content">
          <div class="item-name">从本地选择文件</div>
          <div class="item-desc">支持 Word / PDF / Excel / PPT 等</div>
        </div>
      </div>
      <div class="submenu-popover__item">
        <span class="item-icon">
          <Icon icon="ion:cloud-outline" aria-hidden="true" />
        </span>
        <div class="item-content">
          <div class="item-name">从云文档导入</div>
          <div class="item-desc">腾讯文档 / 飞书 / 钉钉</div>
        </div>
      </div>
      <div class="submenu-popover__item">
        <span class="item-icon">
          <Icon icon="ion:image-outline" aria-hidden="true" />
        </span>
        <div class="item-content">
          <div class="item-name">添加图片</div>
          <div class="item-desc">拖拽或选择本地图片</div>
        </div>
      </div>
    </div>
  </div>
</template>

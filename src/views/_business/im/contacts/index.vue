<script setup lang="ts">
/**
 * FlowEngine IM 联系人页面
 * 完整实现：左侧组织架构 + 右侧用户信息面板
 * @author chenweihua
 */
import { ref, computed, watch } from 'vue';
import { NLayout, NLayoutSider, NScrollbar } from 'naive-ui';

import OrgCollapse from '../im/components/OrgCollapse.vue';
import UserInfoPanel from '../im/components/UserInfoPanel.vue';

interface Props {
  /** 是否全屏模式 */
  fullscreen?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  fullscreen: false,
});

// ========== 响应式数据 ==========

/** 选中的用户 */
const selectedUser = ref<any>(null);

/** 是否全屏模式 */
const isFullscreen = computed(() => props.fullscreen);

// ========== 事件处理 ==========

/** 选择用户 */
function handleSelectUser(user: any) {
  selectedUser.value = user;
}

/** 关闭用户信息面板 */
function handleClosePanel() {
  selectedUser.value = null;
}
</script>

<template>
  <NLayout has-sider class="contacts-page" :class="{ 'is-fullscreen': isFullscreen }">
    <!-- 左侧：组织架构 -->
    <NLayoutSider
      bordered
      :width="300"
      :native-scrollbar="false"
      style="background: rgb(var(--container-bg-color));"
    >
      <NScrollbar style="height: 100%">
        <OrgCollapse @select="handleSelectUser" />
      </NScrollbar>
    </NLayoutSider>

    <!-- 右侧：用户信息 -->
    <NLayoutContent style="background: var(--surface-bg-color);">
      <UserInfoPanel
        v-if="selectedUser"
        :user-info="selectedUser"
        @close="handleClosePanel"
      />
      <div v-else class="empty-panel">
        <div class="empty-tip">
          <i class="i-carbon-user-avatar" />
          <p>选择一个联系人查看详情</p>
        </div>
      </div>
    </NLayoutContent>
  </NLayout>
</template>

<style scoped>
.contacts-page {
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
}

.contacts-page.is-fullscreen {
  height: 100vh;
  border-radius: 0;
}

.empty-panel {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-tip {
  text-align: center;
  color: #999;
}

.empty-tip i {
  font-size: 64px;
  display: block;
  margin-bottom: 16px;
  opacity: 0.3;
}

.empty-tip p {
  font-size: 14px;
}
</style>

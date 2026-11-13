<script setup lang="ts">
/**
 * WorkAi 企业级办公 Agent 平台主页面
 *
 * 双模式访问（遵循项目独立访问页规范，判据为路由 meta.standalone）：
 *   - 通过菜单导航进入（携带 _nav=1）→ 使用 layout.base 完整框架
 *   - 直接访问 URL（无 _nav）→ 全屏独立页面（隐藏系统布局）
 *
 * 组件结构：
 *   <Sidebar />     左侧导航栏（新建任务/助理/项目/专家… + 任务列表 + 用户区）
 *   <MainArea />    中间聊天主区域（欢迎语/模式切换/技能标签/输入框 + +号菜单）
 */
import './workbuddy.scss';

import { onMounted, ref } from 'vue';
import { addCollection } from '@iconify/vue';
import ionIcons from '@iconify-json/ion/icons.json';
import MainArea from './components/MainArea.vue';
import Sidebar from './components/Sidebar.vue';
import { provideSessionStore } from './use-session-store';
// 直接加载本地 @iconify-json/ion 离线图标数据（解决开发环境 /iconify-api 代理未配置或断网时 SVG 为空）
// 注：@iconify-json/* 包默认导出的 JSON 字段结构符合 Iconify addCollection() 参数（prefix/icons/width/height）

// 注册 ion 集合到 @iconify/vue 运行时（一次注册，全页面组件可用）
addCollection(ionIcons as never);

defineOptions({
  name: 'WorkAiAgent'
});

/** 侧边栏是否收起（由 Sidebar 组件内部触发） */
const sidebarCollapsed = ref(false);

/** 提供会话列表共享状态（Sidebar 渲染会话、MainArea 发送时新建会话） */
provideSessionStore();

/**
 * 20261112-chenweihua：进入智能体页面时的「模型未配置」提示弹窗
 * 页面当前跑的是演示数据，真实模型要用户在输入框下方的模型下拉列表里
 * 选「配置自定义模型」自行填写 API Key。这里只负责提示，不改动任何数据与交互。
 */
const modelTipVisible = ref(false);

onMounted(() => {
  // 每次进入页面提示一次（独立路由 / 企业微信「智能体」子 Tab 均走这里）
  modelTipVisible.value = true;
});
</script>

<template>
  <div class="workbuddy-page" :class="{ 'is-sidebar-collapsed': sidebarCollapsed }">
    <!-- 左侧导航栏 -->
    <Sidebar v-model:collapsed="sidebarCollapsed" />

    <!-- 主聊天区域 -->
    <MainArea />

    <!-- 20261112-chenweihua：进入页面的模型配置提示（点「知道了」或遮罩关闭，不做任何业务动作） -->
    <NModal
      v-model:show="modelTipVisible"
      preset="card"
      title="模型配置提示"
      :style="{ width: '440px', maxWidth: '92vw' }"
      :mask-closable="true"
    >
      <div class="model-tip">
        <p>当前智能体展示的是演示数据，回复并非真实模型生成。</p>
        <p>
          接入自己的模型：点击输入框下方的模型下拉按钮，在列表底部选择「配置自定义模型」，填写提供商、API Key
          与模型名称后保存，如有不详请联系管理员。
        </p>
      </div>
      <template #footer>
        <!-- <NButton type="primary" @click="modelTipVisible = false">知道了</NButton>-->
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.model-tip p {
  margin: 0 0 0px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-2);
}

.model-tip p:last-child {
  margin-bottom: 0;
}

.model-tip p:first-child {
  font-weight: 500;
  color: var(--text-1);
}
</style>

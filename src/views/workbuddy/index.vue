<script setup lang="ts">
/**
 * WorkAi 企业级办公 Agent 平台主页面
 *
 * 双模式访问（遵循项目独立访问页规范，判据为路由 meta.standalone）：
 *   - 通过菜单导航进入（携带 _nav=1）→ 使用 layout.base 完整框架
 *   - 直接访问 URL（无 _nav）→ 全屏独立页面（隐藏系统布局）
 *
 * 组件结构：
 *   <Sidebar />     左侧导航栏（新建会话/助理/常用模板 + 会话列表 + 用户区）
 *   <MainArea />    中间聊天主区域（欢迎语/模式切换/技能标签/输入框 + +号菜单）
 */
import './workbuddy.scss';

import { ref } from 'vue';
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

// 20261123：原「进页面弹模型配置提示」已删除。
// 原因：提示内容说「演示数据、请自己填 API Key」，与当前真实链路不符——
// 对话已接入真实模型，且 API Key 只允许 admin 在后台配置，
// 普通用户页面里已经没有任何填 Key 的入口，再弹这个框只会误导。
</script>

<template>
  <div class="workbuddy-page" :class="{ 'is-sidebar-collapsed': sidebarCollapsed }">
    <!-- 左侧导航栏 -->
    <Sidebar v-model:collapsed="sidebarCollapsed" />

    <!-- 主聊天区域 -->
    <MainArea />
  </div>
</template>

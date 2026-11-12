<script setup lang="ts">
/**
 * 20261112-chenweihua：企业微信「消息」独立页（无左侧导航，与 /wecom 外壳零耦合）
 *
 * 为什么要单独一层薄页：
 *   /wecom 是「左侧导航 + main 内容区」的整套外壳，消息面板只是外壳里 activeTab==='chat'
 *   的那一块。地址栏直达 /wecom/chat 时若仍挂 view.wecom，就等于连带把整个外壳（导航栏、
 *   WebSocket、其它六个模块）一起拉起来 —— 用户要的是「只看聊天」，不是「看企业微信」。
 *   这里参照 wecom-apps-standalone.vue 的做法：一层薄页直接挂同一个业务组件
 *   components/wecom-chat.vue，只保留外壳中「驱动聊天必需」的两件初始化，其余一概不搬。
 *
 * 复用而非复制：
 *   wecom-chat.vue 的会话列表 / 对话窗口 / 撤回 / 转发 / 回复 / 多选 / 已读回执全部原样复用，
 *   数据仍走共享 Pinia Store（useSystemDesignStore），与 /wecom 里的消息面板是同一份实现，
 *   以后改聊天功能只改组件，两个入口同时生效，不存在第二份要同步维护的代码。
 *
 * 必须显式补的初始化（原来由外壳 index.vue 承担）：
 *   1. im.initialize() —— 拉会话/群/用户映射/联系人 + 建 WebSocket。
 *      组件自身 onMounted 只取收藏列表，不会建连，漏掉这页就只剩空列表且收不到实时消息。
 *   2. im.disconnectWs() —— 卸载时断连，与外壳的收尾一致，避免离开本页后连接长期挂着。
 *   3. 敏感词配置 —— 发送消息前的本地过滤依赖它；不加载就是「不拦截」，属于功能缺失而非降级。
 *      只在已登录时拉，避免未登录场景触发 401（同外壳的处理）。
 */
import { onMounted, onUnmounted } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import { sensitiveWordFilter } from '@/views/_business/im/im/utils/sensitive-word-filter';
import { fetchSensitiveWordConfig } from '@/views/_business/im/im/api';
import { useWecomIm } from './composables/useWecomIm';
import WecomChat from './components/wecom-chat.vue';

defineOptions({ name: 'WecomChatStandalonePage' });

const im = useWecomIm();
const authStore = useAuthStore();

onMounted(async () => {
  await im.initialize();

  if (authStore.isLogin) {
    try {
      const res: any = await fetchSensitiveWordConfig();
      if (res?.data) sensitiveWordFilter.init(res.data);
    } catch (e) {
      console.warn('[SensitiveWord] 敏感词配置加载失败:', e);
    }
  }
});

onUnmounted(() => {
  im.disconnectWs();
});
</script>

<template>
  <div class="wecom-page">
    <!-- chatList 传空数组：会话列表数据由组件内部从共享 Store 读，外壳同样是 :chat-list="[]" -->
    <WecomChat class="chat-standalone-content" :chat-list="[]" />
  </div>
</template>

<style scoped>
.wecom-page {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* 与外壳内容卡片同一底色：本页是整屏铺满的独立应用视图，不再叠「灰画布 + 白卡片」层次 */
  background: rgb(var(--container-bg-color));
}

/*
 * .wecom-chat 自带 border-radius:12px（在外壳里要被白卡片裁进去才好看），
 * 独立页四周贴边，圆角会在屏幕四角露出一圈背景缝，这里归零。
 */
.chat-standalone-content {
  flex: 1;
  min-height: 0;
  border-radius: 0 !important;
}
</style>

<script lang="ts" setup>
/**
 * 20260328-——测试——, soybean 集成，design/* 使用 BlankLayout 不挂载 design/App.vue
 * Home 等页面 dispatch show-login-dialog 无需监听。本组件接收全局 LoginDialog + 自动登录。
 */
import { defineAsyncComponent, onBeforeUnmount, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useDesignLoginBootstrap } from '@/views/design/composables/useDesignLoginBootstrap';

defineOptions({ name: 'DesignLoginBridge', inheritAttrs: false });

const LoginDialog = defineAsyncComponent(() => import('@/views/design/components/LoginDialog/index.vue'));

const route = useRoute();
const {
  messages,
  loginDialogVisible,
  targetRoute,
  handleLoginDialogClose,
  handleDesignLoginSuccess,
  doLoginCheck,
  setBrowserTitleAndIcon
} = useDesignLoginBootstrap();

function onShowLoginDialog() {
  targetRoute.value = route.fullPath;
  loginDialogVisible.value = true;
}

onMounted(async () => {
  window.addEventListener('show-login-dialog', onShowLoginDialog);
  setBrowserTitleAndIcon();
  await doLoginCheck();
});

onBeforeUnmount(() => {
  window.removeEventListener('show-login-dialog', onShowLoginDialog);
});
</script>

<template>
  <el-config-provider :locale="messages.el">
    <LoginDialog
      :visible="loginDialogVisible"
      :target-route="targetRoute"
      @close="handleLoginDialogClose"
      @login-success="handleDesignLoginSuccess"
    />
  </el-config-provider>
</template>

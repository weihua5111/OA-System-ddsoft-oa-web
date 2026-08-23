<!--
 * @Author: June 1601745371@qq.com
 * @Date: 2024-03-08 09:06:56
 * @LastEditors: June 1601745371@qq.com
 * @LastEditTime: 2024-03-11 12:00:19
 * @FilePath: \github\yft-design\src\App.vue
 * @Description: 这是默认设置,请设置成customMade，打开koroFileHeader查看配置 进行设置: https://github.com/OBKoro1/koro1FileHeader/wiki/%E9%85%8D%E7%BD%AE
-->
<template>
  <el-config-provider :locale="elLocale">
    <router-view />

    <LoginDialog
      :visible="loginDialogVisible"
      :target-route="targetRoute"
      @close="handleLoginDialogClose"
      @login-success="handleDesignLoginSuccess"
    />
  </el-config-provider>
</template>

<script lang="ts" setup>
import { defineAsyncComponent, onBeforeUnmount, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useDesignLoginBootstrap } from '@/views/design/composables/useDesignLoginBootstrap';
import useI18n from '@/views/design/hooks/useI18n';

const LoginDialog = defineAsyncComponent(() => import('@/views/design/components/LoginDialog/index.vue'));

const route = useRoute();
const { elLocale } = useI18n();
const {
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

<style lang="scss">
#app {
  height: 100%;
}
</style>
<style scoped>
:deep(#app .el-divider .el-divider--horizontal) {
  margin: 12px 0;
}
</style>

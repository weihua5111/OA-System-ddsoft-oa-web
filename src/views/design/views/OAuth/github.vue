<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { oauthCallbackGithub } from '@/views/design/api/oauth';
import { useUserStore } from '@/views/design/store';

const getQueryParams = (name: string) => {
  const reg = new RegExp(`(^|&)${name}=([^&]*)(&|$)`, 'i');
  const r = window.location.search.substr(1).match(reg);
  if (r != null) {
    return decodeURI(r[2]);
  }
  return null;
};

const oauthCallback = async (code: string) => {
  const res = await oauthCallbackGithub({ code });
  if (res.data && res.data.data) {
    // 20261016 安全修复：回调数据含登录态信息，禁用 '*' 通配符。
    // OAuth 弹窗由本站设计页打开，opener 与本站同源，固定为当前源即可。
    // 既防止弹窗被第三方页面嵌套时令牌类数据外泄，也避免误发给非预期窗口。
    if (window.opener) {
      window.opener.postMessage(res.data.data, window.location.origin);
    }
  }
};

onMounted(() => {
  const code = getQueryParams('code');
  if (!code) return;
  oauthCallback(code);
});
</script>

<template>
  <div class="oauth-container"></div>
</template>

<style lang="scss" scoped></style>

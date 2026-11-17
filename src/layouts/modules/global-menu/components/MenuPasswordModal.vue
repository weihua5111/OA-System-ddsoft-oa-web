<script setup lang="ts">
/**
 * 菜单访问密码弹框
 *
 * 依赖：global-menu/composables/use-menu-password-verify 的模块级状态与提交动作。
 * 被依赖：App.vue 挂载一次，覆盖所有布局与独立访问页。
 * 约束：遮罩/ESC 关闭等同取消（不放行导航），避免误触后静默跳过校验。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NInput, NModal, NSpace, NText } from 'naive-ui';
import { cancelMenuPassword, menuPasswordState, submitMenuPassword } from '../composables/use-menu-password-verify';

const password = ref('');

/** 每次弹出自增都要清空输入，避免复用上一次的口令 */
watch(
  () => menuPasswordState.tick,
  () => {
    password.value = '';
  }
);

const title = computed(() => (menuPasswordState.menuName ? `访问验证 - ${menuPasswordState.menuName}` : '访问验证'));

function handleSubmit() {
  submitMenuPassword(password.value);
}

function handleShowChange(show: boolean) {
  if (!show) {
    cancelMenuPassword();
  }
}

/** 固定宽度：与访问弹框保持一致的观感 */
const dialogStyle = { width: '420px' };
</script>

<template>
  <NModal
    :show="menuPasswordState.visible"
    preset="card"
    :title="title"
    :style="dialogStyle"
    :mask-closable="false"
    :close-on-esc="false"
    @update:show="handleShowChange"
  >
    <div class="menu-password__body">
      <NText depth="3">该菜单需要访问密码，请输入后继续。</NText>
      <NInput
        v-model:value="password"
        type="password"
        show-password-on="click"
        placeholder="请输入访问密码"
        :disabled="menuPasswordState.loading"
        @keyup.enter="handleSubmit"
      />
      <NText v-if="menuPasswordState.errorText" type="error">{{ menuPasswordState.errorText }}</NText>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton :disabled="menuPasswordState.loading" @click="cancelMenuPassword">取消</NButton>
        <NButton type="primary" :loading="menuPasswordState.loading" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.menu-password__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>

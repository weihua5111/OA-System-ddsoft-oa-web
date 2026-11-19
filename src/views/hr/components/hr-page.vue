<script setup lang="ts">
// 20261115-chenweihua：HR 页框。统一完成数据装载、演示开关、角色切换、提示与后台未就绪空态提示。
// 依赖：demo/source、demo/store、demo/mode。被依赖：全部 hr 页面。
import { inject, onMounted, provide, ref } from 'vue';
import { ensureHrData } from '../demo/source';
import { backendReady, demoMode, demoRole, setDemoRole } from '../demo/mode';
import { dismissToast, toasts } from '../demo/store';
import HrDemoSwitch from './hr-demo-switch.vue';

defineProps<{ title: string }>();
// 20261119-chenweihua：工作台嵌入态（workspace provide hrEmbedded）下，演示开关/角色由全局顶栏接管，
// 页框隐藏自带 chrome 避免重复；深链独立访问（无 provider）保持原样。
const embedded = inject<boolean>('hrEmbedded', false);
// 20261119-chenweihua：标题行作为单行工具条锚点下发，列表引擎搜索行/页面筛选行
// 通过 Teleport 汇入此行，实现标题、筛选、搜索、按钮同行（窄屏自动换行）。
const headEl = ref<HTMLElement | null>(null);
provide('hrPageHead', headEl);
const roleOptions = [
  { label: 'HR 管理员', value: 'hrAdmin' },
  { label: '部门负责人', value: 'deptManager' },
  { label: '普通员工', value: 'employee' }
];
onMounted(() => {
  ensureHrData();
});
</script>

<template>
  <div class="hr-page">
    <div ref="headEl" class="hr-page__head">
      <h2 class="hr-page__title">{{ title }}</h2>
      <NSpace align="center" :size="12">
        <slot name="toolbar" />
        <NSelect
          v-if="demoMode && !embedded"
          :value="demoRole"
          :options="roleOptions"
          size="small"
          style="width: 130px"
          @update:value="(v: any) => setDemoRole(v)"
        />
        <HrDemoSwitch v-if="!embedded" />
      </NSpace>
    </div>
    <NAlert v-if="!demoMode && !backendReady" type="warning" :bordered="false" class="hr-page__alert">
      后台模式：人事后端接口未就绪，当前显示空态；接通后自动展示真实数据。
    </NAlert>
    <div class="hr-page__body">
      <slot />
    </div>
    <div class="hr-toasts">
      <div v-for="t in toasts" :key="t.id" class="hr-toast" :class="`hr-toast--${t.type}`" @click="dismissToast(t.id)">
        {{ t.text }}
        <button
          v-if="t.undo"
          class="hr-toast__undo"
          @click.stop="
            t.undo();
            dismissToast(t.id);
          "
        >
          撤销
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hr-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
}
/* 20261119-chenweihua：单行工具条布局，标题/按钮/筛选/搜索依次排布，放不下时换行 */
.hr-page__head {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 12px;
}
.hr-page__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}
.hr-page__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.hr-toasts {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 4000;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hr-toast {
  padding: 10px 14px;
  border-radius: var(--app-radius, 6px);
  background: var(--container-bg-color, #fff);
  box-shadow: 0 4px 16px rgb(0 0 0 / 12%);
  cursor: pointer;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  border-left: 3px solid rgb(var(--primary-color));
}
.hr-toast--error {
  border-left-color: var(--error-color, #d03050);
}
.hr-toast--warning {
  border-left-color: var(--warning-color, #f0a020);
}
.hr-toast--success {
  border-left-color: var(--success-color, #18a058);
}
.hr-toast__undo {
  margin-left: 10px;
  border: none;
  background: none;
  color: rgb(var(--primary-color));
  cursor: pointer;
}
</style>

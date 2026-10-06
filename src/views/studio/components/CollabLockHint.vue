<script setup lang="ts">
/**
 * 本页被他人占用时的顶部横幅：告知协同编辑已停用，并给出「刷新查看最新」的动作。
 *
 * 只提示、不阻断：用户仍可浏览画布内容，只是不能写入。这样切去别的页编辑不会被卡住，
 * 而停在被占页上时也能明确知道原因、知道下一步做什么。20261006-chenweihua
 */
import { computed, ref, watch } from 'vue';
// 从协作发送口引而不是 useOnlineCollab：状态放在 bus.ts 才能避免
// stores/document.ts → composable → stores 的循环依赖。20261006-chenweihua
import { collabReadonlyPages, isCollabPageReadonly } from '../core/collab/bus';

const props = defineProps<{
  /** 当前所在页 id；该页被占用时显示横幅 */
  pageId: string;
}>();

const dismissedFor = ref('');

/** 被占用且本用户还没就这一页关掉过横幅时才显示 */
const visible = computed(() => isCollabPageReadonly(props.pageId) && dismissedFor.value !== props.pageId);

/** 占用者名可能为空（服务端取不到会话属性），此时退化成通用文案 */
const holder = computed(() => collabReadonlyPages.value[props.pageId] || '');

function dismiss() {
  dismissedFor.value = props.pageId;
}

// 换页重置关闭态：否则「在 A 页关掉横幅」会把 B 页的横幅也一起吞掉
watch(
  () => props.pageId,
  (id, prev) => {
    if (id !== prev) dismissedFor.value = '';
  }
);

// 占用解除后重置关闭态：这一页可能稍后再次被别人占用，而 dismissedFor 仍记着它，
// 那时横幅就再也不出现了 —— 用户表现为「提示偶尔不显示」。20261006-chenweihua
watch(
  () => isCollabPageReadonly(props.pageId),
  (locked, wasLocked) => {
    if (wasLocked && !locked) dismissedFor.value = '';
  }
);

/**
 * 整页重载以取最新内容。
 *
 * 用 reload 而不是重新走一遍加载流程：本页内容此刻在服务端协作房间里、编辑者也还在改，
 * 只有整页重载能拿到最新状态，没有更轻的获取方式。
 * location.reload 而不是 router 跳转 —— 目标就是当前这个编辑器地址。20261006-chenweihua
 */
function reloadPage() {
  location.reload();
}
</script>

<template>
  <p v-if="visible" class="studio-canvas__notice is-collab-lock" role="status">
    <span class="i-lucide-lock" />
    <template v-if="holder">{{ holder }} 正在编辑本页</template>
    <template v-else>他人正在编辑本页</template>
    <span>，协同编辑已停用，本页暂不能编辑</span>
    <button class="studio-text-btn" type="button" @click="dismiss">知道了</button>
    <button class="studio-text-btn" type="button" @click="reloadPage">刷新查看最新</button>
  </p>
</template>

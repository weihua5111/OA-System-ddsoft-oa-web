<script setup lang="ts">
/**
 * 本页被他人占用时的顶部横幅：告知协同编辑已停用，并给出「刷新查看最新」的动作。
 *
 * 只提示、不阻断：用户仍可浏览画布内容，只是不能写入。这样切去别的页编辑不会被卡住，
 * 而停在被占页上时也能明确知道原因、知道下一步做什么。20261006-chenweihua
 *
 * 20261030-chenweihua：加「抢占编辑权」。口径是房间成员皆可抢（含只读角色），抢到了
 * 本人取得这一页的编辑权、对方立即转为只读。这个动作会把正在编辑的同事顶掉，所以走
 * 二次确认；请求在飞期间禁用按钮，免得连点几条 claim 帧、也免得用户以为没点上又去刷新。
 */
import { computed, ref, watch } from 'vue';
// 从协作发送口引而不是 useOnlineCollab：状态放在 bus.ts 才能避免
// stores/document.ts → composable → stores 的循环依赖。20261006-chenweihua
import { collabClaimPending, collabReadonlyPages, isCollabPageReadonly, requestCollabClaim } from '../core/collab/bus';
import { confirmStudioDanger } from '../core/confirmDanger';

const props = defineProps<{
  /** 当前所在页 id；该页被占用时显示横幅 */
  pageId: string;
}>();

const dismissedFor = ref('');

/** 被占用且本用户还没就这一页关掉过横幅时才显示 */
const visible = computed(() => isCollabPageReadonly(props.pageId) && dismissedFor.value !== props.pageId);

/** 占用者名可能为空（服务端取不到会话属性），此时退化成通用文案 */
const holder = computed(() => collabReadonlyPages.value[props.pageId] || '');

/**
 * 抢占请求是否在飞。
 * 标记由 bus 在 claim 真的写进 socket 时置上，在 claimed / readonly / 换项目三个收口点撤销，
 * 这里只读不写 —— 组件不该自己判「什么时候算有结果」，否则漏一条收口就是永久禁用。
 */
const claiming = computed(() => collabClaimPending.value[props.pageId] === true);

function dismiss() {
  dismissedFor.value = props.pageId;
}

/** 确认后再发抢占帧。取消或连接不可用都不改状态，横幅保持原样可再点。 */
function claim() {
  confirmStudioDanger({
    title: '抢占本页编辑权',
    content: `${holder.value || '对方'} 正在编辑本页。抢占后本页归你编辑、对方立即转为只读，其已同步的改动会保留。`,
    positiveText: '抢占编辑'
  }).then(ok => {
    if (ok) requestCollabClaim(props.pageId);
  });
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
    <button
      class="studio-text-btn"
      type="button"
      title="把本页编辑权从对方手里接过来，对方随即转为只读"
      :disabled="claiming"
      @click="claim"
    >
      {{ claiming ? '抢占中…' : '抢占编辑权' }}
    </button>
    <button class="studio-text-btn" type="button" @click="reloadPage">刷新查看最新</button>
    <button class="studio-text-btn" type="button" @click="dismiss">知道了</button>
  </p>
</template>

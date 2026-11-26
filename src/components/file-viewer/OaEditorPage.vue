<script setup lang="ts">
/**
 * 20261113-chenweihua：文档编辑主区页（路由 /file-editor/:fileId）。
 *
 * <p><b>为什么要有这一页</b>：oa-office 原来只作为「预览弹层里的一条通道」存在 ——
 * 用户点开一份 docx，得到的是一个盖住全屏的 iframe，关掉就没了，与 OA 的页签、
 * 面包屑、前进后退全无关系。这一页把它变成主布局里的一等页面：占用内容区、
 * 参与多页签、随 vue-router 前进后退，宿主外壳（顶栏/侧栏/页签）继续由 oa-web 渲染，
 * 编辑器只负责编辑区本身。</p>
 *
 * <p><b>为什么不干脆把编辑器内核搬进 oa-web</b>：oa-office 是零构建的 vanilla
 * 静态站点，自带严格 CSP 与独立许可证审查，与 Vite / Naive UI 的构建前提相冲突；
 * 合并源码的代价远大于价值。这里继续用同源 iframe 承载内核，只在宿主侧把
 * 路由、页签、鉴权、脏数据保护这些「外壳职责」收回来 —— 两侧各自演进，边界不混。</p>
 *
 * <p><b>引擎判定为什么仍以后端为准</b>：写死「docx 一定用 oa-office」会在后端把
 * flowengine.office.engine 换成 mini-office / OnlyOffice 时立刻失效。这里照样先问
 * {@code /fe/file/office/route}，只有答复是 oa-office 且可用时才把编辑器放进主区；
 * 其余情况直接交回兼容预览（即改造前那条级联链），行为不会比现在更差。</p>
 */
import { computed, nextTick, onActivated, onDeactivated, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { NButton, NSpin, NTag } from 'naive-ui';
import { fetchOfficeRoute } from '@/service/api/office/mini';
import { useTabStore } from '@/store/modules/tab';
import OaOfficePreview from './OaOfficePreview.vue';
import OnlyOfficePreview from './OnlyOfficePreview.vue';
import {
  isOnlyOfficeEditable,
  isOnlyOfficePreviewable,
  syncOnlyOfficeStatusFromBackend
} from './onlyoffice-availability';

/**
 * 组件名必须与路由名一致：主布局的 KeepAlive 用 include=[路由名] 匹配组件 name。
 * 名字对不上时这一页每次切页签都会被销毁 —— 而销毁 iframe 等于把未保存的编辑丢掉，
 * 所以这个名字不是装饰，是「切页签不丢内容」的前提。
 */
// eslint-disable-next-line vue/component-definition-name-casing -- 故意用路由名，KeepAlive include 靠它匹配
defineOptions({ name: 'file-editor' });

/** oa-office 内核只管这三种；其余类型不该被这条路打开 */
const OA_ENGINE_EXTS = new Set(['docx', 'xlsx', 'pptx']);

const route = useRoute();
const router = useRouter();
const tabStore = useTabStore();

function queryText(key: string): string {
  const raw = route.query[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return String(value ?? '').trim();
}

const fileId = computed(() => String(route.params.fileId ?? '').trim());
const fileName = computed(() => queryText('fileName'));
/** 打开模式：调用方显式要编辑才给 edit，默认只读（与 openFilePreview 的口径一致） */
const mode = computed<'edit' | 'view'>(() => (queryText('mode') === 'edit' ? 'edit' : 'view'));

const ext = computed(() => {
  const dot = fileName.value.lastIndexOf('.');
  return dot >= 0 ? fileName.value.slice(dot + 1).toLowerCase() : '';
});

const displayName = computed(() => fileName.value || `文档 ${fileId.value}`);

/**
 * 当前承载方式：
 * - loading    还在等后端路由答复
 * - oa-office  oa-office 编辑器在主区，脏数据保护与主动刷盘可用
 * - onlyoffice OnlyOffice 编辑器在主区（20261114：oa-office 不可用时的下一档）
 * - fallback   所有在线引擎都不可用，交回兼容预览
 */
const engine = ref<'loading' | 'oa-office' | 'onlyoffice' | 'fallback'>('loading');
/** 降级原因：既写进页面提示，也留给排查时看 */
const fallbackReason = ref('');
/** 兼容预览只唤起一次：多个失败回调并发时不重复跳转 */
const compatOpened = ref(false);
/** OnlyOffice 这一档只试一次，避免「起不来→再失败→再试」来回绕圈 */
const onlyofficeTried = ref(false);

/** 编辑器暴露的两个入口：问脏、主动刷盘（见 OaOfficePreview 的 defineExpose） */
const editorRef = ref<{ isDirty: () => boolean; saveDocument: () => Promise<void> } | null>(null);

/**
 * 20261126-chenweihua：用户已在「关闭」流程里明确选择不保存离开。
 * window.close 被浏览器拒绝后退回站内导航会再触发 leave 守卫，
 * 不该把同一个问题追问第二遍 —— 守卫见此标记直接放行。
 */
let leaveConfirmed = false;

/**
 * 关闭编辑页（2026-11-26 chenweihua）
 *
 * 20261126-chenweihua：本页现在由 openOfficeDocument 用 window.open 开在独立浏览器
 * 标签页里（没有站内来路，history.state.back 为空），「关闭」= 关掉这个浏览器标签。
 * window.close() 不经过 vue-router 的 leave 守卫，oa-office 的未保存确认必须在这里
 * 显式先做（与守卫同一套 askLeave / saveDocument，语义一致）；浏览器只允许关闭
 * 脚本开出的窗口，地址栏直链等场景 close 会被拒绝，稍后检测窗口仍在就退回站内导航。
 *
 * 站内导航兜底（原逻辑）：按本页路由显式移除自己的页签（有则移，移除成功会顺带切到
 * 相邻页签）；若走完仍停留在编辑页，自行导航离开 —— 有来路就回退，没有则回首页。
 */
async function closePage() {
  if (!window.history.state?.back) {
    // 与 leave 守卫同口径：只兜 oa-office iframe 的未落库修改，OnlyOffice 自己负责保存
    if (engine.value === 'oa-office' && editorRef.value?.isDirty()) {
      const choice = await askLeave();
      if (choice === 'cancel') return;
      if (choice === 'save') {
        try {
          await editorRef.value.saveDocument();
        } catch (err: any) {
          window.$message?.error(err?.message || '文档保存失败，已停留在当前页面');
          return;
        }
      } else {
        // 用户已明确「不保存」：兜底导航若触发 leave 守卫，不再重复追问
        leaveConfirmed = true;
      }
    }
    window.close();
    // close 被拒绝（非脚本开出的窗口）时页面仍在，退回站内导航，保证「关闭」永远有反应
    window.setTimeout(() => {
      if (!window.closed) removeTabAndLeave();
    }, 120);
    return;
  }
  await removeTabAndLeave();
}

/** 站内关闭兜底：移除本页页签，仍停留在编辑页则导航离开 */
async function removeTabAndLeave() {
  const tabId = tabStore.getTabIdByRoute(route);
  if (tabStore.tabs.some(tab => tab.id === tabId)) {
    await tabStore.removeTab(tabId);
  }
  if (route.name === 'file-editor') {
    if (window.history.state?.back) {
      router.back();
    } else {
      router.push({ name: 'root' });
    }
  }
}

/**
 * 唤起兼容预览（改造前那条级联链：oa-office 让位 → OnlyOffice → … → 下载）。
 *
 * <p>页面自己不重写一遍级联：引擎选择、失败回落、过大文件判定在
 * CascadeFilePreviewModal 里已有一份权威实现，重复实现必然漂移。</p>
 *
 * <p>20261126-chenweihua-修复同一份文件被打开两次：本页已经是点文件时新开的
 * 独立浏览器标签页，原先这里调 openFilePreview —— 引擎判定是异步回调、已丢失
 * 用户手势，window.open 被拦截后走站内弹层兜底，等于在本标签页里又弹一层预览
 * 弹框（文件打开了二次）。改为直接在本标签页内 replace 到 /file-preview 独立
 * 预览页（byId=1 由该页按 fileId 走鉴权接口取真实字节），不弹框、也不再开
 * 第二个窗口；replace 而非 push，回退不会回到这页失败的编辑器外壳。</p>
 */
function openCompatiblePreview() {
  if (compatOpened.value) return;
  compatOpened.value = true;
  router
    .replace({
      name: 'file-preview',
      query: {
        mode: mode.value,
        fileId: fileId.value,
        byId: '1',
        fileName: displayName.value
      }
    })
    .then(failure => {
      // 编辑态点「兼容预览」会先过未保存确认守卫，用户取消时导航被拦下：
      // 复位标记，保证之后还能再点，而不是按钮永久失效
      if (failure) compatOpened.value = false;
    });
}

/**
 * 第二档：把 OnlyOffice 直接挂到主区，而不是绕回兼容预览。
 *
 * <p><b>为什么要有这一段</b>：本页原来只有 oa-office / fallback 两态，失败后统一调
 * {@link openCompatiblePreview} 把文件交回弹层，由弹层从头跑一遍级联 —— 而级联首档仍是
 * oa-office，那份已经确定坏掉的引擎又要空等一次 900ms 预检才让位。用户看到的就是
 * 「后端明明说 OnlyOffice 可用，我却停在一句『预检失败』」。</p>
 *
 * <p><b>判定顺序</b>：先问引擎状态（{@link syncOnlyOfficeStatusFromBackend} 会顺带刷新后端口径，
 * 同步没完成前一律按不可用处理），可用再按当前模式确认这份类型归它管（edit 用
 * isOnlyOfficeEditable，view 用 isOnlyOfficePreviewable）—— 与弹层级联的条件保持同一口径，
 * 避免「编辑页说能开、点进去只有只读」这类两侧不一致。</p>
 */
async function tryOnlyOffice(): Promise<boolean> {
  if (onlyofficeTried.value) return false;
  onlyofficeTried.value = true;

  let available = false;
  try {
    available = await syncOnlyOfficeStatusFromBackend();
  } catch {
    available = false;
  }
  if (!available) return false;

  const owned =
    mode.value === 'edit' ? isOnlyOfficeEditable(displayName.value) : isOnlyOfficePreviewable(displayName.value);
  if (!owned) return false;

  engine.value = 'onlyoffice';
  return true;
}

/** OnlyOffice 也没起来：到这一步才交回兼容预览，剩下的档位（mini-office / open-file-viewer / kk / 下载）由弹层继续让位 */
function handleOnlyOfficeError(reason: string) {
  engine.value = 'fallback';
  fallbackReason.value = reason || 'OnlyOffice 未能就绪';
  openCompatiblePreview();
}

/** 问一次后端：这份文件该由哪个引擎打开 */
async function decideEngine() {
  engine.value = 'loading';
  fallbackReason.value = '';
  compatOpened.value = false;
  onlyofficeTried.value = false;

  if (!fileId.value || !OA_ENGINE_EXTS.has(ext.value)) {
    // 入口只对 docx/xlsx/pptx 跳转；手拼 URL 闯进来的按兼容预览处理，不白屏也不白弹
    engine.value = 'fallback';
    fallbackReason.value = '该文件类型不由 oa-office 编辑器承载';
    return;
  }

  // 后端答复异常（网络/鉴权）时不能让页面停在「确认打开方式」的转圈上：
  // 一律往下走降级链，交给下一档或兼容预览去暴露真实错误
  let decision: { engine?: string; available?: boolean } | null = null;
  try {
    decision = (await fetchOfficeRoute({ fileId: fileId.value, mode: mode.value })).data;
  } catch {
    decision = null;
  }

  if (decision && decision.engine === 'oa-office' && decision.available) {
    engine.value = 'oa-office';
    return;
  }

  // 后端说 oa-office 用不了（指向别的引擎 / 不可用 / 没答复）：直接在主区试 OnlyOffice，
  // 不再绕回弹层重跑一遍 oa-office 预检
  if (await tryOnlyOffice()) return;

  engine.value = 'fallback';
  fallbackReason.value = decision ? `后端路由指向 ${decision.engine}` : '后端未答复引擎路由';
  // 在线引擎都不可用：直接交回兼容预览，页面只留降级说明
  openCompatiblePreview();
}

/**
 * oa-office 通道失败：先换 OnlyOffice，换不上才切兼容预览。
 *
 * <p>不自己重试 oa-office —— 探活失败（静态产物没部署）与文档读取失败，重试结果都一样。
 * 典型现场：oa-office 静态服务没起（/oa-office/* 全 500），此时 OnlyOffice 往往还活着，
 * 直接把用户留在这页用 OnlyOffice 打开，比让人对着错误页点「用兼容预览打开」有用。</p>
 */
async function handleEditorError(reason: string) {
  if (await tryOnlyOffice()) return;
  engine.value = 'fallback';
  fallbackReason.value = reason || 'oa-office 编辑器未能就绪';
  openCompatiblePreview();
}

/**
 * 离开本页前的脏数据保护。
 *
 * <p><b>为什么必须有这一段</b>：编辑器是 iframe，切页签会销毁页面（除非被 KeepAlive
 * 缓存住），未保存的编辑随之消失且没有任何提示 —— 弹层时代用户是「主动关闭」，
 * 有心理预期；页签时代切走是随手动作，静默丢失不可接受。</p>
 *
 * <p>三选一：保存并离开 / 不保存离开 / 取消（默认，含点遮罩与 ESC）。
 * 保存走宿主已有的 request-save 协议（文档字节 + 结构化值一次落库），
 * 失败就留在本页并给出原因，绝不「保存失败也照走」。</p>
 */
function askLeave(): Promise<'save' | 'discard' | 'cancel'> {
  return new Promise(resolve => {
    let settled = false;
    const done = (value: 'save' | 'discard' | 'cancel') => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const dialog = window.$dialog;
    if (!dialog) {
      // 全局对话框不可用（极少见）时按「取消」处理：不替用户决定是否丢修改
      done('cancel');
      return;
    }
    dialog.warning({
      title: '文档尚未保存',
      content: '这份文档里有未保存的修改，离开前要保存吗？',
      positiveText: '保存并离开',
      negativeText: '不保存离开',
      onPositiveClick: () => done('save'),
      onNegativeClick: () => done('discard'),
      onMaskClick: () => done('cancel'),
      onClose: () => done('cancel')
    });
  });
}

/**
 * KeepAlive 下「这一页还是不是当前页」。
 *
 * <p>组件被缓存住之后不会被卸载，而它的 leave 守卫会一直挂在路由上 ——
 * 于是「A 文档脏着没存，切到 B 文档再离开 B」时，A 的守卫也会被调用，
 * 弹出一个跟当前页毫无关系的保存确认。必须自己按激活状态挡掉。
 * 非缓存场景下 onDeactivated 不会触发，isActive 恒为 true，守卫行为不变。</p>
 */
const isActive = ref(true);
onActivated(() => {
  isActive.value = true;
});
onDeactivated(() => {
  isActive.value = false;
});

/**
 * 导航被拦下时把页签补回来。
 *
 * <p>tabStore.removeTab 是「先 splice 页签、再跳转」，跳转被守卫拦回来之后
 * 页签已经没了 —— 屏幕上还开着一份文档，页签栏里却没有它，用户再想切回来就找不到了。
 * 这里补一次，代价是一次 findIndex。</p>
 */
function ensureTabPresent() {
  nextTick(() => {
    const id = tabStore.getTabIdByRoute(route as any);
    if (!tabStore.tabs.some(tab => tab.id === id)) {
      tabStore.addTab(route as any, true);
      syncTabLabel();
    }
  });
}

onBeforeRouteLeave(async () => {
  // 不是当前页的守卫（被 KeepAlive 缓存着的旧文档），一律放行
  if (!isActive.value) return true;
  // 关闭流程里用户已明确「不保存离开」，不再重复追问
  if (leaveConfirmed) return true;
  // OnlyOffice 的保存由它自己的保存按钮 + 后端回调负责，这里只兜 oa-office iframe 的未落库修改
  if (engine.value !== 'oa-office') return true;
  const editor = editorRef.value;
  if (!editor?.isDirty()) return true;

  const choice = await askLeave();
  if (choice === 'cancel') {
    ensureTabPresent();
    return false;
  }
  if (choice === 'discard') return true;
  try {
    await editor.saveDocument();
    return true;
  } catch (err: any) {
    window.$message?.error(err?.message || '文档保存失败，已停留在当前页面');
    ensureTabPresent();
    return false;
  }
});

/**
 * 页签标题用文件名，而不是路由 meta 里的「文档编辑」。
 *
 * <p>多页签同时开着几份文档时，一水的「文档编辑」等于没有页签。
 * 主布局是在 route.fullPath 变化后异步 addTab 的，setup 阶段页签还不存在，
 * 所以这里重试两次；setTabLabel 找不到页签时是静默 no-op，重试无副作用。</p>
 */
function syncTabLabel(tries = 0) {
  const name = displayName.value;
  if (!name) return;
  // getTabIdByRoute 只读 path/query/meta，传当前路由对象即可拿到同一个 id
  tabStore.setTabLabel(name, tabStore.getTabIdByRoute(route as any));
  if (tries < 2) {
    window.setTimeout(() => syncTabLabel(tries + 1), 80);
  }
}

onMounted(() => {
  nextTick(() => syncTabLabel());
});

// 同一份文件换模式（只读 ↔ 编辑）不重建页面，但要重新问引擎并刷新页签名
watch(
  () => [fileId.value, fileName.value, mode.value] as const,
  () => {
    syncTabLabel();
    decideEngine();
  },
  { immediate: true }
);
</script>

<template>
  <div class="file-editor h-full min-h-0 flex flex-col bg-container">
    <!-- 极窄标题条：只交代「在编辑哪份文件」和出口，编辑器自己的工具栏在下方 -->
    <div class="file-editor__bar shrink-0">
      <span class="file-editor__name" :title="displayName">{{ displayName }}</span>
      <NTag v-if="engine === 'oa-office'" size="small" type="info" round>oa-office</NTag>
      <NTag v-else-if="engine === 'onlyoffice'" size="small" type="success" round>OnlyOffice</NTag>
      <NTag v-else-if="engine === 'fallback'" size="small" type="warning" round>兼容预览</NTag>
      <div class="file-editor__actions">
        <NButton
          v-if="engine === 'oa-office' || engine === 'onlyoffice'"
          size="small"
          data-no-file-preview
          @click="openCompatiblePreview"
        >
          兼容预览
        </NButton>
        <NButton size="small" data-no-file-preview @click="closePage">关闭</NButton>
      </div>
    </div>

    <div class="file-editor__body relative min-h-0 flex-1">
      <div v-if="engine === 'loading'" class="file-editor__center">
        <NSpin size="large" />
        <p class="file-editor__hint">正在确认打开方式…</p>
      </div>

      <!-- oa-office 内核：主区就是编辑区，高度交给 flex 分配，不用视口算式 -->
      <OaOfficePreview
        v-else-if="engine === 'oa-office'"
        ref="editorRef"
        :key="`${fileId}-${mode}`"
        :file-id="fileId"
        :file-name="fileName"
        :mode="mode"
        height="100%"
        @error="handleEditorError"
      />

      <!-- OnlyOffice：oa-office 不可用时的第二档，同样吃满主区，不绕回弹层 -->
      <OnlyOfficePreview
        v-else-if="engine === 'onlyoffice'"
        :key="`oo-${fileId}-${mode}`"
        :file-id="fileId"
        :file-name="fileName"
        :mode="mode"
        height="100%"
        @error="handleOnlyOfficeError"
      />

      <div v-else class="file-editor__center">
        <p class="file-editor__title">这份文档没能用在线编辑器打开</p>
        <p class="file-editor__hint">{{ fallbackReason }}</p>
        <NButton type="primary" size="small" @click="openCompatiblePreview">用兼容预览打开</NButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.file-editor__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--line-color);
}

.file-editor__name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.file-editor__actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.file-editor__body {
  /* iframe 要撑满内容区，overflow 必须收住，否则会被文档内部尺寸顶出滚动条 */
  overflow: hidden;
}

.file-editor__center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.file-editor__title {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.file-editor__hint {
  margin: 0;
  font-size: 13px;
  color: var(--text-2);
}
</style>

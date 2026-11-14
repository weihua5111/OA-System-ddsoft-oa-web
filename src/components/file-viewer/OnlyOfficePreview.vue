<script setup lang="ts">
/**
 * 20261025-chenweihua：OnlyOffice 在线预览/编辑通道。
 *
 * <p>作为统一预览弹窗（{@code CascadeFilePreviewModal}）级联链的<b>第一道</b>：
 * 后台说 OnlyOffice 可用、且文件类型归它管时，就走这里；否则由级联链交给原来的引擎。</p>
 *
 * <p><b>为什么要分阶段提示</b>：「打开文档」其实是两件事 ——
 * 先把 DS 的编辑器程序拉下来并初始化（前端这侧），再让 DS 把文档转换好送上来（服务端那侧）。
 * 两段耗时加起来动辄好几秒，中间只转一个圈的话用户完全不知道系统在干什么，
 * 体验上就是「卡住了」。这里把两段分开提示，用户至少知道自己在等哪一步。</p>
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { NButton, NEmpty, NSpin } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { closeOfficeEditor, getOfficePreviewConfig } from '@/service/api/office/preview';
import { loadOnlyOfficeSdk } from './office-sdk';
import { fetchOfficePermission } from './onlyoffice-availability';

const props = withDefaults(
  defineProps<{
    /** 文件 ID（fe_file_manager 主键） */
    fileId: string | number;
    /** 文件名（展示 + 后端兜底取扩展名用） */
    fileName?: string;
    /** 打开模式：edit 可编辑 / view 只读 */
    mode?: 'edit' | 'view';
    /** 容器高度 */
    height?: string;
  }>(),
  {
    fileName: '',
    mode: 'view',
    height: 'calc(100vh - 120px)'
  }
);

const emit = defineEmits<{
  /** 通道失败，交给级联链的下一道引擎 */
  (e: 'error', reason: string): void;
  /** 文档已就绪 */
  (e: 'ready'): void;
}>();

defineOptions({ name: 'OnlyOfficePreview' });

/** 加载阶段：sdk=拉编辑器程序 / opening=DS 在转换文档 / ready=完成 */
type Phase = 'idle' | 'sdk' | 'opening' | 'ready' | 'error';

const phase = ref<Phase>('idle');
const errorText = ref('');
/**
 * 20261025-chenweihua：实际使用的打开模式。
 *
 * <p>与 props.mode 分开，是因为可能需要<b>降级</b>：
 * 外部传的是 edit，但当前用户对这个文件只有只读权 —— 此时应当安静地按只读打开，
 * 而不是让用户撞一次 403 再看到「文档打开失败」。</p>
 *
 * <p>初值固定为 view：真正的取值在 initEditor 里按 props.mode 重新赋值，
 * 不在 setup 根作用域直接读 props（那样会丢掉响应性）。</p>
 */
const effectiveMode = ref<'edit' | 'view'>('view');
/** 是否因为权限不足被降级成了只读（用于给用户一个说明） */
const downgradedToReadonly = ref(false);

const editorContainerRef = ref<HTMLDivElement | null>(null);
const editorInstance = shallowRef<any>(null);
/**
 * 20261026-chenweihua：DS 的编辑器 iframe 是否已经插入 DOM。
 *
 * <p>DS 把编辑器的 iframe 插进来后，iframe 内部有<b>自己</b>的加载画面（转圈 + 正在加载文档）。
 * 此时若我们还盖着一层半透明的「正在打开文档…」提示，两层加载文案就会叠在一起，
 * 用户看到的是重影。所以 iframe 一旦就位，我们这层提示要立刻撤掉。</p>
 */
const editorMounted = ref(false);

/**
 * 20261026-chenweihua：编辑器占位元素的 id。
 *
 * <p><b>为什么必须是 id 而不是元素本身</b>：DS 的 {@code api.js} 里签名是
 * {@code DocsAPI.DocEditor = function (placeholderId, config)}，
 * 内部第一件事是 {@code document.getElementById(placeholderId)}。
 * 传元素进去会被 {@code getElementById} 转成字符串 {@code "[object HTMLDivElement]"}，
 * 查不到元素 ⇒ {@code target} 为 null ⇒ api.js 里整段
 * {@code if (target && _checkConfigParams()) { ... }} 被<b>静默跳过</b>：
 * 既不抛错、也不插 iframe、更不会回调 onError。
 * 表现就是「一直转圈到天荒地老，控制台一条错都没有」——
 * 本次卡住文件管理器预览的就是这个坑。</p>
 *
 * <p><b>为什么每次挂载都要新的 id</b>：DS 会把占位元素<b>替换</b>成 iframe
 * （{@code target.parentNode.replaceChild(iframe, target)}），
 * 并在 {@code destroyEditor()} 时用一个<b>同 id 的新 div</b> 把 iframe 换回去。
 * 所以 id 必须在一个组件实例的生命周期内保持稳定，
 * 否则重新初始化时 {@code getElementById} 又会找不到元素。</p>
 */
const placeholderId = `onlyoffice-editor-${Math.random().toString(36).slice(2, 10)}`;

/**
 * 20261026-chenweihua：打开文档的看门狗。
 *
 * <p><b>为什么要它</b>：DS 侧从「收到配置」到「文档就绪」如果永远不来
 * （DS 挂了、token 不被接受、文档回源 404……），前端就会一直显示转圈，
 * 用户既看不到原因、也没法判断是「慢」还是「坏了」。
 * 超时后直接把错误摆到界面上，并给出「重新加载」入口。</p>
 *
 * <p><b>为什么给 120 秒</b>：DS 冷启动要 2~4 分钟，首份文档还要做一次转换，
 * 但那是<b>服务端</b>的耗时；前端拿到配置后到文档就绪，正常在 10 秒内。
 * 120 秒足够宽松，又不至于让用户对着转圈发愣。</p>
 */
const OPEN_TIMEOUT_MS = 120_000;
let openTimer: ReturnType<typeof setTimeout> | null = null;

function clearOpenTimer() {
  if (openTimer) {
    clearTimeout(openTimer);
    openTimer = null;
  }
}

/** 阶段对应的提示文案 */
const phaseText = computed(() => {
  switch (phase.value) {
    case 'sdk':
      return '正在加载编辑器…';
    case 'opening':
      return '正在打开文档…';
    default:
      return '';
  }
});

/**
 * 20261025-chenweihua：释放编辑锁残留。
 *
 * <p>独占编辑已取消，服务端不再登记编辑锁；但旧锁可能还留在 Redis 里
 * （比如上一轮独占期间开的文档）。关掉预览时顺手让后端清一次，
 * 免得这些残留锁日后又被恢复独占模式时误伤。</p>
 */
async function releaseEditLock() {
  try {
    await closeOfficeEditor(props.fileId);
  } catch {
    // 释放失败不打扰用户：锁本身有 TTL 会自动过期
  }
}

/** 20261026-chenweihua：销毁编辑器实例。 */
function destroyEditor() {
  clearOpenTimer();
  editorMounted.value = false;
  if (editorInstance.value) {
    try {
      editorInstance.value.destroyEditor();
    } catch {
      // 销毁失败不影响下一次打开
    }
    editorInstance.value = null;
  }
}

/**
 * 20261025-chenweihua：初始化编辑器。
 *
 * <p>顺序：先判权限（可能把 edit 降级成 view）→ 再拿后台配置（含 document.key /
 * 回源签名 / 回调地址 / permissions / review）→ 再加载 DS 的 SDK → 最后把两者交给 DS。</p>
 *
 * <p><b>为什么先判权限</b>：只读权限的用户打开文件时，编辑器不该是编辑态。
 * 先降级再请求，用户就不会撞上后端的 403 —— 表现是「安静地只读打开」，
 * 而不是「转圈半天后报一句没有权限」。</p>
 */
async function initEditor() {
  if (!props.fileId) {
    phase.value = 'error';
    errorText.value = '缺少文件 ID';
    emit('error', errorText.value);
    return;
  }

  errorText.value = '';
  editorMounted.value = false;
  phase.value = 'sdk';

  try {
    // 20261025-chenweihua：按权限决定实际打开模式。
    // 只有明确查到「不能编辑」才降级；查不到（网络异常）时保持原模式，
    // 交给后端 /open 再判一次 —— 宁可多请求一次，也不要把有权限的用户挡在编辑门外。
    effectiveMode.value = props.mode;
    downgradedToReadonly.value = false;
    if (props.mode === 'edit') {
      const permission = await fetchOfficePermission(props.fileId);
      if (permission && permission.canEdit === false) {
        effectiveMode.value = 'view';
        downgradedToReadonly.value = true;
      }
    }

    const config = await getOfficePreviewConfig({
      fileId: String(props.fileId),
      mode: effectiveMode.value,
      fileName: props.fileName || undefined
    });

    if (!config || !config.document?.url) {
      throw new Error('后台未返回可用的编辑器配置');
    }

    // 20261025-chenweihua：配置到手后先记着，SDK 加载期间给用户看「加载编辑器」
    phase.value = 'sdk';
    await loadOnlyOfficeSdk();
    await nextTick();

    // 20261026-chenweihua：DocEditor 要的是**占位元素的 id**，不是元素本身。
    // 传错的话 api.js 会静默跳过（不报错、不插 iframe），界面就一直转圈。
    const placeholder = document.getElementById(placeholderId);
    if (!placeholder) {
      throw new Error('编辑器占位元素未找到');
    }

    const DocsAPI = (window as any).DocsAPI;
    if (!DocsAPI?.DocEditor) {
      throw new Error('OnlyOffice SDK 未正确加载');
    }

    phase.value = 'opening';

    // 20261026-chenweihua：把关键事实打到控制台，出问题时不用猜。
    // 只打可公开的字段：token 与回源签名都不打（它们是凭据）。
    // eslint-disable-next-line no-console
    console.info('[文件预览·OnlyOffice]', {
      文件: props.fileName,
      fileId: props.fileId,
      占位元素id: placeholderId,
      打开模式: effectiveMode.value,
      文档类型: config.documentType,
      文档key: config.document?.key,
      回源地址: config.document?.url ? String(config.document.url).split('?')[0] : '(无)'
    });

    const instance = new DocsAPI.DocEditor(placeholderId, {
      ...config,
      events: {
        ...(config as any).events,
        onDocumentReady: () => {
          clearOpenTimer();
          phase.value = 'ready';
          emit('ready');
        },
        onError: (event: any) => {
          clearOpenTimer();
          // 20261026-chenweihua：DS 两种错误形状都要认。
          // 新版：{ error: { errorCode, errorDescription } }；
          // 旧版/部分场景：{ errorCode, errorDescription } 或 { error: '文案' }。
          const err = event?.data?.error;
          const code = err?.errorCode ?? err?.code ?? event?.data?.errorCode;
          const desc =
            err?.errorDescription ??
            err?.description ??
            event?.data?.errorDescription ??
            event?.data?.description ??
            (typeof err === 'string' ? err : undefined);
          const detail = desc ? (code !== undefined ? `${desc}（错误码 ${code}）` : desc) : '未知错误';
          phase.value = 'error';
          errorText.value = `文档打开失败：${detail}`;
          emit('error', errorText.value);
        }
      }
    });
    editorInstance.value = instance;

    // 20261026-chenweihua：DS 是**替换**占位元素来插入 iframe 的。
    // 这里确认一下 iframe 真的进去了 —— 没进去就说明 api.js 静默跳过了整段逻辑，
    // 与其让用户对着转圈发愣，不如立刻把原因摆出来。
    await nextTick();
    const iframe = editorContainerRef.value?.querySelector('iframe');
    if (!iframe) {
      throw new Error('编辑器 iframe 未创建（DS SDK 未接受当前配置）');
    }
    // eslint-disable-next-line no-console
    console.info('[文件预览·OnlyOffice] 编辑器 iframe 已创建', {
      地址: iframe.getAttribute('src')
    });
    // 20261026-chenweihua：iframe 就位即撤掉本组件的加载提示，
    // 后续进度交给 DS 自己的 iframe 内部加载画面，避免两层提示叠字。
    editorMounted.value = true;

    // 看门狗：DS 一直没回话就别让用户一直等下去
    clearOpenTimer();
    openTimer = setTimeout(() => {
      if (phase.value === 'opening') {
        phase.value = 'error';
        errorText.value = '文档打开超时（120 秒未就绪），请检查 OnlyOffice 服务后重试';
        emit('error', errorText.value);
      }
    }, OPEN_TIMEOUT_MS);
  } catch (error) {
    // 20261025-chenweihua：不再有「别人正在编辑」这一说 ——
    // 独占编辑已取消，多人可以同时进入同一文档协同编辑。
    // 打不开的原因回到最朴素的两种：后端拒绝（权限/文件不存在）或 DS 侧出错，
    // 原样把后台的话带给用户即可。
    const reason = error instanceof Error ? error.message : '编辑器初始化失败';
    errorText.value = reason;
    phase.value = 'error';
    emit('error', errorText.value);
  }
}

/** 20261025-chenweihua：重试。 */
function retry() {
  destroyEditor();
  initEditor().catch(() => undefined);
}

onMounted(() => {
  initEditor().catch(() => undefined);
});

onBeforeUnmount(() => {
  destroyEditor();
  releaseEditLock().catch(() => undefined);
});

watch(
  () => [props.fileId, props.mode] as const,
  () => {
    destroyEditor();
    initEditor().catch(() => undefined);
  }
);
</script>

<template>
  <div class="onlyoffice-preview" :style="{ height }">
    <!--
      20261026-chenweihua：占位元素必须带 id，且必须由 Vue 渲染出来。
      DS 的 api.js 会用 document.getElementById(id) 找到它，
      然后**把它替换成**编辑器 iframe —— 所以这里只管给个带 id 的空 div。
    -->
    <div ref="editorContainerRef" class="onlyoffice-preview__container">
      <div :id="placeholderId" class="onlyoffice-preview__placeholder" />
    </div>

    <!-- 分阶段提示：加载编辑器 / 打开文档 分开说，用户才知道在等哪一步 -->
    <!-- 20261026-chenweihua：iframe 一插入就撤掉，避免与 DS 自己的加载画面叠字 -->
    <div v-if="(phase === 'sdk' || phase === 'opening') && !editorMounted" class="onlyoffice-preview__overlay">
      <NSpin size="large" />
      <p class="onlyoffice-preview__phase">{{ phaseText }}</p>
      <p class="onlyoffice-preview__hint">首次打开需要下载编辑器组件，稍后会更快</p>
    </div>

    <div v-else-if="phase === 'error'" class="onlyoffice-preview__overlay onlyoffice-preview__overlay--error">
      <NEmpty :description="errorText || '文档打开失败'">
        <template #extra>
          <NButton size="small" @click="retry">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            重新加载
          </NButton>
        </template>
      </NEmpty>
    </div>

    <!--
      20261025-chenweihua：因权限不足被降级成只读时，给一个说明。
      不说的话，用户点了「编辑」却发现改不动，会以为系统坏了。
    -->
    <div v-if="phase === 'ready' && downgradedToReadonly" class="onlyoffice-preview__readonly-tip">
      该文档当前为只读权限，已按只读方式打开
    </div>
  </div>
</template>

<style scoped>
.onlyoffice-preview {
  position: relative;
  width: 100%;
  display: flex;
  /*
    20261114-chenweihua：必须是 stretch，不能是 center ——
    center 在容器高于包裹层时会把它垂直居中，顶部被顶到包裹层外面、被 overflow:hidden 裁掉，
    表现出来就是「编辑器最上面跑到 div 上面去了」。
  */
  align-items: stretch;
  justify-content: center;
  overflow: hidden;
  background: var(--hover-bg-color);
}

.onlyoffice-preview__container {
  /* iframe 是 DS 运行时插进来的，靠这一层做定位上下文，保证它从容器左上角开始铺满 */
  position: relative;
  width: 100%;
  /*
    20261114-chenweihua：不能再兜 min-height。外层高度由调用方给定（详情页是 flex 分出来的剩余空间），
    这里一旦兜 400px，窗口矮时容器就比外层高，多出的部分被 overflow:hidden 裁掉，
    看起来就是「编辑器跑出卡片」。100% 保证它与外层永远一样高。
  */
  height: 100%;
}

/*
  20261026-chenweihua：占位元素撑满容器。
  DS 会用 iframe 替换掉它，所以两者尺寸规则保持一致。
*/
.onlyoffice-preview__placeholder {
  width: 100%;
  height: 100%;
}

/*
  20261026-chenweihua：编辑器 iframe 撑满容器。
  必须用 :deep —— iframe 是 DS 运行时插进来的，
  它身上没有 Vue scoped 的 data-v-xxx 属性，
  普通 scoped 选择器会匹配不到。
*/
.onlyoffice-preview__container :deep(iframe) {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}

.onlyoffice-preview__overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(255, 255, 255, 0.92);
}

.onlyoffice-preview__overlay--error {
  background: var(--surface-bg-color);
}

.onlyoffice-preview__phase {
  margin: 0;
  font-size: 14px;
  color: var(--n-text-color-2);
}

.onlyoffice-preview__hint {
  margin: 0;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.onlyoffice-preview__readonly-tip {
  position: absolute;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  padding: 6px 14px;
  border-radius: 4px;
  font-size: 12px;
  color: var(--n-text-color-2);
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid var(--n-border-color);
  pointer-events: none;
}
</style>

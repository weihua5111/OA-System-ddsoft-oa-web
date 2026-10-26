<script setup lang="ts">
/**
 * 统一文件预览弹窗：图片原生 → OnlyOffice → open-file-viewer(@open-file-viewer/*) → Flyfish(@file-viewer/vue3) → kkFileView → 下载
 *
 * - OnlyOffice 为最优先通道：后台说它启用且可用、且文件类型归它管时，查看与编辑统一走它
 * - open-file-viewer 为次优先在线预览（纯前端，覆盖 office/pdf/文本/媒体/压缩包/邮件等宽泛类型）
 * - Flyfish 为第三通道（office preset），open-file-viewer 失败/关闭时接管
 * - 三者均失败：若 kk 可用则降级 kkFileView；kk 失败/不可用则仅下载
 * - kk 是否可用以后台 /file/preview/status/kk 为准（不前端狂探）
 *
 * 20261025-chenweihua：插入 OnlyOffice 通道。
 * 【为什么插在最前面】全站 35 处业务预览入口都汇到 openFilePreview() → 本弹窗，
 *   所以这里是「全局切换」唯一的必改点 —— 改这里，所有模块一次性接管，业务侧零改动。
 * 【为什么仍保留后面的通道】后台没启用 OnlyOffice、或 DS 不可用、或该文件类型
 *   不归 OnlyOffice 管时，必须原样回落到原来的链路，不能把功能改没了。
 */
import { computed, defineAsyncComponent, h, ref, watch } from 'vue';
import { NButton, NIcon, NImage, NModal, NSpin, NTag } from 'naive-ui';
import { DownloadOutline } from '@vicons/ionicons5';
import { fetchOfficeRoute } from '@/service/api/office/mini';
import type { OfficeRouteResult } from '@/service/api/office/mini';
import { cancelFlyfishPrefetch, startFlyfishPrefetch } from './flyfish-prefetch';
import { isKkLikelyAvailable, syncKkStatusFromBackend } from './kk-availability';
import {
  fetchOfficePermission,
  getOnlyOfficeUnavailableReason,
  isOnlyOfficeEditable,
  isOnlyOfficeLikelyAvailable,
  isOnlyOfficePreviewable,
  syncOnlyOfficeStatusFromBackend
} from './onlyoffice-availability';
import { prefetchFilePreviewEngines } from './prefetch-engines';
import {
  isFileViewerEnabled,
  isFlyfishOfficePreviewable,
  isOpenFileViewerEnabled,
  isOpenFileViewerPreviewable
} from './resolve-file-url';

const props = withDefaults(
  defineProps<{
    show: boolean;
    fileName?: string;
    fileHref?: string;
    viewerUrl?: string;
    fileId?: string | number | null;
    title?: string;
    /**
     * 20261025-chenweihua：打开模式。
     *
     * <p>view = 只读查看；edit = 可编辑。
     * 业务侧显式要求编辑时传 edit，弹窗底部会同时给出「编辑」入口。</p>
     */
    mode?: 'edit' | 'view';
    /** 前端已知过大：直接下载提示 */
    skipOnline?: boolean;
    skipReason?: string;
  }>(),
  {
    fileName: 'file',
    fileHref: '',
    viewerUrl: '',
    fileId: null,
    title: '文件预览',
    mode: 'view',
    skipOnline: false,
    skipReason: ''
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'download'): void;
}>();

const AsyncEngineLoading = {
  name: 'AsyncEngineLoading',
  setup() {
    return () => h('div', { class: 'cascade-preview__loading' }, [h(NSpin, { size: 'large' })]);
  }
};

const KkFileViewPreview = defineAsyncComponent({
  loader: () => import('./KkFileViewPreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});
const DeptFileViewer = defineAsyncComponent({
  loader: () => import('./DeptFileViewer.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});
const OpenFileViewerAdapter = defineAsyncComponent({
  loader: () => import('./OpenFileViewerAdapter.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});
/**
 * 20261025-chenweihua：OnlyOffice 通道。
 *
 * <p>用 async 组件而不是静态 import：这个组件会带上 OnlyOffice SDK 的加载逻辑，
 * 静态引入会让它在每个页面首屏都进依赖图 —— 而绝大多数页面并没有文件可看。</p>
 */
const OnlyOfficePreview = defineAsyncComponent({
  loader: () => import('./OnlyOfficePreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});

/**
 * 20261026-chenweihua：mini-office 通道（iframe 嵌入，双引擎路由的另一端）。
 */
const MiniOfficePreview = defineAsyncComponent({
  loader: () => import('./MiniOfficePreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});

defineOptions({ name: 'CascadeFilePreviewModal' });

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg']);

const kkFailed = ref(false);
const flyfishFailed = ref(false);
const openFileViewerFailed = ref(false);
/** 20261025-chenweihua：OnlyOffice 通道失败标记 */
const onlyOfficeFailed = ref(false);
const engineReady = ref(false);
/** 后端/前端判定过大或 download-only */
const downloadOnly = ref(false);
const downloadOnlyReason = ref('');
/**
 * 20261025-chenweihua：当前用户对这份文件的权限（可查看 / 可编辑）。
 *
 * <p>为 null 表示「还没查到」—— 此时不给编辑入口。
 * 这是刻意的保守取向：权限没拿到就先别给入口，
 * 等查到了再显示，用户最多晚看半秒按钮，不会拿到一个点了打不开的入口。</p>
 */
const filePermission = ref<{ canView?: boolean; canEdit?: boolean } | null>(null);

/**
 * 20261026-chenweihua：双引擎路由结果（后端 /fe/file/office/route 的答复）。
 *
 * <p>null = 还没问到 / 问不到（非 office 类型、fileId 缺失、接口异常）。
 * 引擎选择以它为准 —— 「这个文件该用 OnlyOffice 还是 mini-office」的权威在
 * 后端配置（flowengine.office.engine），前端不写死清单；
 * 拿不到路由时按旧行为走 OnlyOffice 优先的级联链，不能因为路由接口挂了就没法预览。</p>
 */
const officeRoute = ref<OfficeRouteResult | null>(null);
/** mini-office 通道失败标记（iframe 打不开 / 未授权），失败后回落级联链 */
const miniOfficeFailed = ref(false);

/** mini-office 能接的类型（与后端空白模板/解析器支持面一致）；其余类型不发起路由查询 */
const MINI_ROUTABLE_EXTS = new Set(['docx', 'xlsx', 'pptx']);

const displayName = computed(() => props.fileName || 'file');
const ext = computed(() => {
  const name = displayName.value;
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
});

const isImage = computed(() => IMAGE_EXTS.has(ext.value));
/** 当前文件是否归双引擎（mini-office 侧）管辖的类型 —— 决定要不要发路由查询 */
const isOfficeType = computed(() => MINI_ROUTABLE_EXTS.has(ext.value));
const imageSrc = computed(() => props.viewerUrl || props.fileHref || '');
const canFlyfish = computed(
  () =>
    !downloadOnly.value && !props.skipOnline && isFileViewerEnabled() && isFlyfishOfficePreviewable(displayName.value)
);
const canOpenFileViewer = computed(
  () =>
    !downloadOnly.value &&
    !props.skipOnline &&
    isOpenFileViewerEnabled() &&
    isOpenFileViewerPreviewable(displayName.value)
);
const fetchUrl = computed(() => props.viewerUrl || props.fileHref || '');

/**
 * 20261025-chenweihua：当前打开模式。
 *
 * <p>用「覆盖值 + props」两个来源合成，而不是直接把 props.mode 拷进 ref：
 * 直接拷贝会丢掉 props 后续的变化（弹窗复用同一个组件实例时，
 * 外部改了 mode 弹窗内部不会跟着变），而这里要的是
 * 「外部指定的模式是默认值，用户点『编辑』可以在本次打开期间覆盖它」。</p>
 */
const modeOverride = ref<'edit' | 'view' | null>(null);
const currentMode = computed<'edit' | 'view'>(() => modeOverride.value ?? props.mode);

/**
 * 20261025-chenweihua：OnlyOffice 通道是否可用。
 *
 * <p>几个条件缺一不可：
 * <ol>
 *   <li>后台说 OnlyOffice 已启用且 DS 当前可用；</li>
 *   <li>文件类型归 OnlyOffice 管（扩展名清单来自后台配置）；
 *       编辑模式还要求该类型在「可编辑」清单里 —— pdf 只能看不能改，
 *       给一个点进去改不了的入口比不给更糟；</li>
 *   <li>有 fileId —— 没有 ID 就拿不到文档标识，也没法做权限判定。</li>
 * </ol>
 * 图片走原生预览，不进这条通道。</p>
 */
/**
 * 20261025-chenweihua：真正交给 OnlyOffice 的打开模式。
 *
 * <p><b>为什么要在这里降级</b>：外部传进来的 mode 可能是 'edit'，
 * 但当前用户对这个文件只有只读权。此时若照传 edit，
 * 表现是「编辑器转圈 → 后端 403 → 用户看到一句『文档打开失败』」，
 * 而正确表现是「安静地以只读打开」—— 用户没点编辑，自然也不该被拦。</p>
 *
 * <p>注意这只是<b>前端</b>的降级；后端在 {@code /fe/file/office/open} 里还会再判一次权限，
 * 并把最终结论写进 {@code document.permissions.edit} 交给 DS 落死。</p>
 */
const effectiveMode = computed<'edit' | 'view'>(() => {
  if (currentMode.value === 'edit' && filePermission.value && filePermission.value.canEdit === false) {
    return 'view';
  }
  return currentMode.value;
});

const canOnlyOffice = computed(() => {
  if (downloadOnly.value || props.skipOnline || isImage.value) return false;
  if (props.fileId === null || props.fileId === undefined || props.fileId === '') return false;
  // 20261026：后端路由明确说这该给 mini-office 时，OnlyOffice 不抢通道；
  // 路由缺席（非 office 类型/接口未返回）时保持旧行为
  if (officeRoute.value?.engine === 'mini-office' && !miniOfficeFailed.value) return false;
  if (!isOnlyOfficeLikelyAvailable()) return false;
  // 20261025-chenweihua：用降级后的模式判断 —— 只读用户被降级成 view 后，
  // 即便该类型本来只读不可编辑（pdf），也应允许以只读方式预览。
  if (effectiveMode.value === 'edit') return isOnlyOfficeEditable(displayName.value);
  return isOnlyOfficePreviewable(displayName.value);
});

/**
 * 20261026-chenweihua：mini-office 通道（双引擎的另一端）。
 *
 * <p>成立条件全部来自后端路由答复：引擎=mini-office、可用、类型确实归它管、
 * 且当前用户至少可查看。iframe 自身失败（未部署/未授权）置 miniOfficeFailed
 * 后本通道让位，由级联链回落旧通道 —— 与 OnlyOffice 失败的降级哲学一致。</p>
 */
const showMiniOffice = computed(() => {
  if (downloadOnly.value || props.skipOnline || isImage.value) return false;
  if (props.fileId === null || props.fileId === undefined || props.fileId === '') return false;
  if (miniOfficeFailed.value) return false;
  const route = officeRoute.value;
  if (!route || route.engine !== 'mini-office' || !route.available) return false;
  // 权限兜底：查得到权限且明确不可查看时不打开（与 OnlyOffice 的保守口径一致）
  if (filePermission.value && filePermission.value.canView === false) return false;
  return true;
});

/**
 * 20261025-chenweihua：底部是否给「编辑」入口。
 *
 * <p>三个条件缺一不可：OnlyOffice 可用、该类型可编辑、<b>当前用户对这个文件有编辑权</b>。
 * 最后一条是本轮新增的 —— 文件系统里文件有只读/编辑之分，
 * 只读的用户不该看到「编辑」按钮（点了也只能被后端拒绝，白白挨一次 403）。</p>
 *
 * <p>权限没查到（filePermission 为 null）时不给入口：宁可晚半秒显示，
 * 也不给一个点了打不开的按钮。</p>
 */
const canEditInOnlyOffice = computed(() => {
  if (downloadOnly.value || props.skipOnline || isImage.value) return false;
  if (props.fileId === null || props.fileId === undefined || props.fileId === '') return false;
  if (officeRoute.value?.engine === 'mini-office' && !miniOfficeFailed.value) return false;
  if (!isOnlyOfficeLikelyAvailable() || !isOnlyOfficeEditable(displayName.value)) return false;
  return filePermission.value?.canEdit === true;
});

const showOnlyOffice = computed(() => canOnlyOffice.value && !onlyOfficeFailed.value);

/**
 * 20261025-chenweihua：当前用的到底是不是 OnlyOffice，在界面上说清楚。
 *
 * <p><b>为什么要显式告诉用户</b>：OnlyOffice 不可用时会静默回落到旧的预览链，
 * 用户看到的界面几乎一样，但功能差别很大（没有协同编辑、没有强制审阅）。
 * 不说的话，用户会以为「这系统就这样」，
 * 而实际上是 DS 没起来 —— 该找运维的事却没人知道。</p>
 *
 * <p>三种状态：
 * <ul>
 *   <li>OnlyOffice —— 正在用 DS 打开；</li>
 *   <li>兼容预览 —— DS 不可用，已回落到原有方案（带上原因，便于反馈）；</li>
 *   <li>不显示 —— 这个文件类型本来就不归 OnlyOffice 管，用哪条通道都正常。</li>
 * </ul>
 */
const engineTag = computed(() => {
  if (showMiniOffice.value) {
    return { text: 'mini-office', type: 'info' as const, tip: '' };
  }
  if (showOnlyOffice.value) {
    return { text: 'OnlyOffice', type: 'success' as const, tip: '' };
  }
  // 20261026：路由说该用 mini-office 但 iframe 失败回落了，如实说明
  if (officeRoute.value?.engine === 'mini-office' && miniOfficeFailed.value && isOfficeType.value) {
    return { text: '兼容预览', type: 'warning' as const, tip: 'mini-office 通道不可用，已回落到兼容预览' };
  }
  // 20261025-chenweihua：OnlyOffice 整体不可用才提示；
  // 「这个类型不归它管」是正常情况（比如图片），不该让用户以为出问题了。
  if (!isOnlyOfficeLikelyAvailable()) {
    const reason = getOnlyOfficeUnavailableReason();
    return {
      text: '兼容预览',
      type: 'warning' as const,
      tip: reason ? `OnlyOffice 当前不可用（${reason}），已使用兼容预览` : 'OnlyOffice 当前不可用，已使用兼容预览'
    };
  }
  return null;
});

const showOpenFileViewer = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  // 20261025-chenweihua：OnlyOffice 在最前面，它接管时后面的通道不并行占界面
  if (showOnlyOffice.value) return false;
  // 20261026：mini-office 按后端路由接管时同样让位
  if (showMiniOffice.value) return false;
  if (!canOpenFileViewer.value) return false;
  if (openFileViewerFailed.value) return false;
  return Boolean(fetchUrl.value);
});

const showFlyfish = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  // open-file-viewer 是次优先：它可用时 Flyfish 不并行占据界面
  if (showOpenFileViewer.value) return false;
  // 20261025-chenweihua：OnlyOffice 接管时 Flyfish 让位
  if (showOnlyOffice.value) return false;
  // 20261026：mini-office 按后端路由接管时让位
  if (showMiniOffice.value) return false;
  // Flyfish 不支持的类型（非 office preset 范围）直接跳过，交给 kk
  if (!canFlyfish.value) return false;
  if (flyfishFailed.value) return false;
  return Boolean(fetchUrl.value);
});

const showKk = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  if (kkFailed.value) return false;
  // open-file-viewer / Flyfish 前置通道可用时 kk 只作后备，不并行占据界面
  if (showFlyfish.value) return false;
  // 20261025-chenweihua：OnlyOffice 接管时 kk 让位
  if (showOnlyOffice.value) return false;
  // 20261026：mini-office 按后端路由接管时 kk 让位
  if (showMiniOffice.value) return false;
  if (!isKkLikelyAvailable()) return false;
  return Boolean(props.fileId != null && props.fileId !== '') || Boolean(props.fileHref || props.viewerUrl);
});

/**
 * 20261025-chenweihua：把「这次到底走了哪条通道、为什么」打到控制台。
 *
 * <p><b>为什么要加这一行</b>：OnlyOffice 不可用时会静默回落到旧预览链，
 * 界面看起来几乎一样，用户只能凭「这次好像不是 OnlyOffice」来描述，
 * 而排查的人拿不到任何证据 —— 「到底走了哪条通道、为什么没走 OnlyOffice」
 * 全靠猜。这里每次打开都打一份结论，包含通道、文件、OnlyOffice 的三个判定条件
 * （是否可用 / 该类型是否归它管 / 不可用的原因）。</p>
 *
 * <p>【位置】必须放在 showKk 之后：watch 的 getter 在 immediate 模式下会立即执行，
 * 而它要读的 showOpenFileViewer / showFlyfish / showKk 都是后面才声明的 const ——
 * 放在前面就是 TDZ 报错。</p>
 */
watch(
  () =>
    [
      engineReady.value,
      showOnlyOffice.value,
      showMiniOffice.value,
      showOpenFileViewer.value,
      showFlyfish.value,
      showKk.value
    ] as const,
  () => {
    if (!engineReady.value) return;
    const channel = showMiniOffice.value
      ? 'mini-office'
      : showOnlyOffice.value
        ? 'OnlyOffice'
        : showOpenFileViewer.value
          ? 'open-file-viewer'
          : showFlyfish.value
            ? 'Flyfish'
            : showKk.value
              ? 'kkFileView'
              : '仅下载/不支持在线预览';
    // eslint-disable-next-line no-console
    console.info('[文件预览·通道]', {
      文件: displayName.value,
      fileId: props.fileId,
      通道: channel,
      双引擎路由: officeRoute.value
        ? {
            engine: officeRoute.value.engine,
            配置: officeRoute.value.configuredEngine,
            可用: officeRoute.value.available
          }
        : '(非office类型或未查)',
      OnlyOffice: {
        可用: isOnlyOfficeLikelyAvailable(),
        该类型归它管: isOnlyOfficePreviewable(displayName.value),
        不可用原因: getOnlyOfficeUnavailableReason() || '(无)'
      }
    });
  },
  { immediate: true }
);

const unsupportedText = computed(() => {
  if (props.skipOnline || downloadOnly.value) {
    return props.skipReason || downloadOnlyReason.value || '文件过大，请下载后查看';
  }
  if (isImage.value && !imageSrc.value) return '图片地址无效';
  return '该文件类型暂不支持在线预览';
});

/**
 * 20261026-chenweihua：预览区高度改为撑满「卡片内容区」（第 1 项）。
 *
 * <p><b>为什么不再用 calc(100vh - 120px)</b>：原来给内容区写死一个基于视口的高度，
 * 而卡片头部、底部操作栏也各占一块 —— 三者相加必然超过 100vh，
 * 底部操作栏就被挤出屏幕，「编辑/下载/关闭」看不全。
 * 改为 100% 后由卡片自身分配剩余空间（见模板 style/footer-style），
 * 无论窗口多高、标题多长，操作栏都固定在卡片底部可见。</p>
 */
const contentHeight = '100%';

const engineKey = computed(
  () => `${props.fileId ?? ''}::${props.fileHref || ''}::${props.viewerUrl || ''}::${displayName.value}`
);

/** kk 是最后一道在线预览通道（open-file-viewer/Flyfish 已失败或类型不支持），超时给足 */
const kkTimeoutMs = 7000;

/** 打开世代号：避免 await 后写到已关闭/已换文件的状态 */
let openGen = 0;

function beginSpeculativePrefetch() {
  if (props.skipOnline || downloadOnly.value) return;
  // 预取池（URL→File）由 open-file-viewer 最优先消费，Flyfish 失败后复用
  if ((!canOpenFileViewer.value && !canFlyfish.value) || !fetchUrl.value) return;
  startFlyfishPrefetch(fetchUrl.value, displayName.value);
}

watch(
  () => [props.show, engineKey.value, props.skipOnline] as const,
  async ([show]) => {
    const gen = ++openGen;
    if (show) {
      downloadOnly.value = Boolean(props.skipOnline);
      downloadOnlyReason.value = props.skipReason || '';

      if (props.skipOnline) {
        kkFailed.value = true;
        flyfishFailed.value = true;
        openFileViewerFailed.value = true;
        onlyOfficeFailed.value = true;
        engineReady.value = true;
        cancelFlyfishPrefetch();
        return;
      }

      prefetchFilePreviewEngines({ urgent: true });
      // 20261025-chenweihua：先同步 OnlyOffice 状态，再决定用哪条通道。
      // 【为什么必须 await】引擎状态是「OnlyOffice 能不能用」的前提，
      //   不同步就渲染的话，第一次打开会先落到 open-file-viewer，
      //   等状态回来再切到 OnlyOffice —— 用户看到的是「界面跳了一下」，比等待更难受。
      // 20261026：双引擎路由查询与状态同步并行发起，同样必须在通道判定前落定。
      officeRoute.value = null;
      miniOfficeFailed.value = false;
      const [routeResult] = await Promise.all([
        isOfficeType.value && props.fileId != null && props.fileId !== ''
          ? fetchOfficeRoute({ fileId: props.fileId, mode: props.mode })
          : Promise.resolve({ data: null as OfficeRouteResult | null }),
        syncKkStatusFromBackend(),
        syncOnlyOfficeStatusFromBackend()
      ]);
      if (gen !== openGen || !props.show) return;
      officeRoute.value = routeResult.data;

      // 20261025-chenweihua：查当前用户对这份文件的权限。
      // 【为什么必须查】文件有只读/编辑之分，只读的用户不该拿到「编辑」入口，
      //   也不该被以外部传进来的 edit 模式打开。
      // 【为什么放在引擎状态之后】权限查不到就不给编辑入口，不影响预览本身，
      //   与引擎可用性是两条独立的判断。
      filePermission.value =
        props.fileId === null || props.fileId === undefined || props.fileId === ''
          ? null
          : await fetchOfficePermission(props.fileId);
      if (gen !== openGen || !props.show) return;

      const skipKk = !isKkLikelyAvailable();
      kkFailed.value = skipKk;
      flyfishFailed.value = false;
      openFileViewerFailed.value = false;
      onlyOfficeFailed.value = false;
      miniOfficeFailed.value = false;
      engineReady.value = true;
      if (
        (canFlyfish.value || canOpenFileViewer.value) &&
        !isImage.value &&
        !canOnlyOffice.value &&
        !showMiniOffice.value
      ) {
        beginSpeculativePrefetch();
      }
    } else {
      engineReady.value = false;
      downloadOnly.value = false;
      downloadOnlyReason.value = '';
      // 20261025-chenweihua：关掉时清掉权限，避免下次打开先渲染出上一个文件的权限
      filePermission.value = null;
      // 20261026：同理清掉路由结论，避免下一个文件先渲染出上一个引擎的通道
      officeRoute.value = null;
      cancelFlyfishPrefetch();
    }
  },
  { immediate: true }
);

watch(
  () => props.show,
  value => {
    // 20261025-chenweihua：每次重新打开时清掉上一次的手动覆盖。
    // 不清的话，上一次点过「编辑」之后，下次打开同一个文件会直接进编辑态 —— 那是错的。
    if (value) modeOverride.value = null;
  }
);

function close() {
  emit('update:show', false);
}

/**
 * 20261025-chenweihua：切到编辑模式。
 *
 * <p>只改模式，文件不变 —— OnlyOfficePreview 的 key 里带了模式，
 * Vue 会重建组件，DS 侧也会按不同 mode 开一个不同的会话（view 与 edit 不能共用 key）。</p>
 */
function switchToEditMode() {
  modeOverride.value = 'edit';
}

/**
 * kk 失败：kk 已是最后在线通道（open-file-viewer/Flyfish 前置已失败或类型不支持），
 * 失败后无再下一档 → 落下载提示。
 */
function handleKkFallback(_reason?: 'download' | 'client' | 'error') {
  kkFailed.value = true;
  downloadOnly.value = true;
  downloadOnlyReason.value = '文件过大或不支持在线预览，请下载后查看';
  flyfishFailed.value = true;
  cancelFlyfishPrefetch();
}

function handleKkLoad() {
  // kk（后备通道）成功：清理可能残留的 Flyfish 预取，省带宽（保留兼容）
  cancelFlyfishPrefetch(fetchUrl.value, displayName.value);
}

/** Flyfish 失败：置失败标记，由 showKk computed 自动接管 kk 通道 */
function handleFlyfishFallback() {
  flyfishFailed.value = true;
}

/** open-file-viewer 失败/不支持：置失败标记，由 showFlyfish computed 自动接管 Flyfish */
function handleOpenFileViewerFallback() {
  openFileViewerFailed.value = true;
}

/**
 * 20261025-chenweihua：OnlyOffice 失败：置失败标记，由级联链自动接管后面的引擎。
 *
 * <p>不直接给用户报错弹窗 —— OnlyOffice 只是这条链上的一道，
 * 它挂了还有 open-file-viewer / Flyfish / kk / 下载可以走。
 * 只有所有通道都不可用时，才由底部的「不支持在线预览」提示接手。</p>
 */
function handleOnlyOfficeFallback(_reason?: string) {
  onlyOfficeFailed.value = true;
}

/**
 * 20261026-chenweihua：mini-office 通道失败（未部署/未授权/iframe 异常）：
 * 置失败标记，级联链自动回落 open-file-viewer / Flyfish / kk / 下载。
 */
function handleMiniOfficeFallback(_reason?: string) {
  miniOfficeFailed.value = true;
}

function handleDownload() {
  emit('download');
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    display-directive="if"
    :style="{
      width: '100vw',
      height: '100vh',
      top: '0',
      left: '0',
      margin: '0',
      borderRadius: '0',
      maxWidth: '100vw',
      maxHeight: '100vh',
      // 20261026-chenweihua：卡片改为纵向 flex —— 头部/内容/底部三段各占所需，
      // 内容区 flex:1 吃掉剩余空间，底部操作栏从此不会溢出视口（第 1 项）
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }"
    :content-style="{ flex: 1, minHeight: '0', overflow: 'hidden', padding: '0' }"
    :header-style="{ flexShrink: 0 }"
    :bordered="false"
    :segmented="{ content: 'soft' }"
    :closable="true"
    :mask-closable="true"
    :close-on-esc="true"
    :auto-focus="false"
    transform-origin="center"
    @update:show="emit('update:show', $event)"
  >
    <!--
      20261026-陈伟华：操作栏并入头部标题右侧，底部整行去掉。
      【为什么】底部那行原本只有「文件名 + 操作按钮」，内容区下方白白占掉一整行；
      移到头部后，纵向空间全部还给预览内容，同时文件名不会因删除底栏而丢失。
    -->
    <template #header>
      <div class="cascade-preview__header">
        <span class="cascade-preview__title">{{ title }}</span>
        <span class="cascade-preview__name" :title="displayName">{{ displayName }}</span>
        <div class="cascade-preview__actions">
          <!--
            20261025-chenweihua：告诉用户当前走的是哪条通道。
            OnlyOffice 不可用时会静默回落，界面却几乎一样 ——
            不标出来，用户根本不知道协同编辑/强制审阅为什么「没有」。
          -->
          <NTag v-if="engineTag" :type="engineTag.type" size="small" :title="engineTag.tip" round>
            {{ engineTag.text }}
          </NTag>
          <!--
            20261025-chenweihua：编辑入口。只在 OnlyOffice 可用且该类型可编辑时出现。
            未启用 OnlyOffice 时不显示，保持原来的行为（原来的预览链没有编辑能力）。
          -->
          <NButton
            v-if="canEditInOnlyOffice && currentMode === 'view'"
            type="primary"
            data-no-file-preview
            @click="switchToEditMode"
          >
            编辑
          </NButton>
          <NButton data-no-file-preview @click="handleDownload">下载</NButton>
          <NButton type="primary" data-no-file-preview @click="close">关闭</NButton>
        </div>
      </div>
    </template>
    <div class="cascade-preview">
      <template v-if="engineReady">
        <template v-if="!skipOnline && !downloadOnly && isImage && imageSrc">
          <NImage :src="imageSrc" fit="contain" class="cascade-preview__image" />
        </template>

        <!-- 20261026：双引擎路由判定为 mini-office 时优先走它（后端配置权威） -->
        <MiniOfficePreview
          v-else-if="showMiniOffice"
          :key="`mo-${engineKey}-${effectiveMode}`"
          :file-id="fileId as string | number"
          :file-name="displayName"
          :mode="effectiveMode"
          :height="contentHeight"
          @error="handleMiniOfficeFallback"
        />

        <OnlyOfficePreview
          v-else-if="showOnlyOffice"
          :key="`oo-${engineKey}-${effectiveMode}`"
          :file-id="fileId as string | number"
          :file-name="displayName"
          :mode="effectiveMode"
          :height="contentHeight"
          @error="handleOnlyOfficeFallback"
        />

        <OpenFileViewerAdapter
          v-else-if="showOpenFileViewer"
          :key="`ofv-${engineKey}`"
          :url="fetchUrl"
          :file-name="displayName"
          :height="contentHeight"
          @error="handleOpenFileViewerFallback"
          @unsupported="handleOpenFileViewerFallback"
        />

        <DeptFileViewer
          v-else-if="showFlyfish"
          :key="`ff-${engineKey}`"
          :url="fetchUrl"
          :file-name="displayName"
          :height="contentHeight"
          @error="handleFlyfishFallback"
          @unsupported="handleFlyfishFallback"
        />

        <KkFileViewPreview
          v-else-if="showKk"
          :key="`kk-${engineKey}`"
          :file-id="fileId"
          :source-url="fileHref || viewerUrl"
          :file-info="{
            fileShowName: displayName,
            fileName: displayName,
            fileHref: fileHref || viewerUrl
          }"
          :height="contentHeight"
          :load-timeout-ms="kkTimeoutMs"
          :settle-ms="0"
          @fallback="handleKkFallback"
          @load="handleKkLoad"
        />

        <div v-else class="cascade-preview__unsupported">
          <p>{{ unsupportedText }}</p>
          <p class="cascade-preview__tip">可下载后在本地打开</p>
          <NButton type="primary" @click="handleDownload">
            <template #icon>
              <NIcon><DownloadOutline /></NIcon>
            </template>
            下载文件
          </NButton>
        </div>
      </template>
      <div v-else class="cascade-preview__loading">
        <NSpin size="large" />
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.cascade-preview {
  width: 100%;
  height: 100%;
  /* 20261026-chenweihua：父级（卡片内容区）已给 flex:1 + min-height:0，
     这里再兜一层 min-height:0，避免引擎内部超长内容把底部操作栏顶出视口 */
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.cascade-preview__image {
  max-width: 100%;
  max-height: 100%;
}

.cascade-preview__unsupported {
  text-align: center;
  color: var(--n-text-color-3);
}

.cascade-preview__tip {
  margin: 8px 0 16px;
  font-size: 13px;
}

.cascade-preview__loading {
  display: flex;
  align-items: center;
  justify-content: center;
}

/*
 * 20261026-陈伟华：头部一行 = 标题 + 文件名 + 操作栏。
 * 【为什么】操作栏已从底部整行并入头部；不显式设 flex，span/div 会按行内流排成多行，
 * 按钮就会掉到标题下面。文件名用 flex:1 + 省略号吃掉中间空档，把操作栏顶到最右边，
 * 文件名再长也只会截断自己，不会把按钮挤到下一行（actions 已 flex-shrink:0）。
 */
.cascade-preview__header {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}

/* 标题不参与压缩，避免「文件预览」被文件名挤成省略号 */
.cascade-preview__title {
  flex-shrink: 0;
  font-weight: 600;
  font-size: 16px;
  white-space: nowrap;
}

.cascade-preview__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--n-text-color-2);
  font-size: 13px;
}

.cascade-preview__actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
</style>

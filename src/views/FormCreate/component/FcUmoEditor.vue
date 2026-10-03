<!--
 20260629-陈伟华-专业编辑器（Umo Editor）运行时壳子组件

设计原则：
1. 把 Umo Editor 当作"非受控"的富文本 —— Umo 不支持 v-model，必须手动 watch props.value 调 setContent。
2. 用户键入通过 onChanged 事件触发 emit('input')，与 form-create 的 form[item.prop] 双向绑定衔接。
3. props.value 是 HTML 字符串，与其他编辑器（ckeditor/tiptap/tyeditor/ueditor）保持一致。

为什么不用 imports 直接 import UmoEditor 而是包裹一层：
- 我们的 form-create 协议要求组件接收 value / readonly / disabled / placeholder 这四个标配 props
- UmoEditor 接收的是 options（UmoEditorOptions）这一坨大对象，全部塞进一个 props 不利于类型提示
- 包裹层负责把"form-create 标准 props"翻译成 UmoEditorOptions，对 Umo 屏蔽差异

样式隔离：
- 所有自定义样式都用 :deep(.fc-umo-editor...) 限定作用域
- 不动 .umo-editor-container 的全局样式（Umo 自带 tdesign 皮肤）
-->
<script setup lang="ts">
// 20260629-陈伟华-调试：引入 Umo Editor 主包（已经装好在 node_modules 中，版本 9.0.1）
// 因为 UmoEditor 是 default export，必须用 default import
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Loading } from '@element-plus/icons-vue';
import UmoEditor from '@umoteam/editor';
import '@umoteam/editor/style';
// 20260629-陈伟华-OSS 上传接口，exportPdf 进度条
import { fetchUploadFileToUrl } from '@/service/api/system/oss';
import { ElMessage } from 'element-plus';

const props = defineProps({
  /** HTML 内容 */
  value: {
    type: String,
    default: ''
  },
  /** placeholder 文案 */
  placeholder: {
    type: String,
    default: '请输入文档内容...'
  },
  /** 高度模式 auto/fixed */
  heightMode: {
    type: String as () => 'auto' | 'fixed',
    default: 'auto'
  },
  /** 固定高度像素数 仅 heightMode=fixed 时生效 */
  height: {
    type: [Number, String],
    default: 500
  },
  /** 是否只读 */
  readonly: {
    type: Boolean,
    default: false
  },
  /** 是否禁用 退化生效为只读 */
  disabled: {
    type: Boolean,
    default: false
  },
  /** form-create 注入的当前字段配置（含 prop / label 等） */
  column: {
    type: Object as () => Record<string, any>,
    default: () => ({})
  },
  /** 20260629-陈伟华-禁止加载的 Umo 扩展名列表 */
  disableExtensions: {
    type: Array as () => string[],
    default: () => []
  },
  /** 20260629-陈伟华-私有化 CDN URL，留空用内置 */
  cdnUrl: {
    type: String,
    default: ''
  },
  /** 20260629-陈伟华-是否启用自定义 OSS 文件上传 */
  enableFileUpload: {
    type: Boolean,
    default: false
  },
  /** 20260629-陈伟华-文件上传后端接口路径 */
  fileUploadUrl: {
    type: String,
    default: ''
  },
  /** 20260629-陈伟华-允许上传的 MIME 类型 */
  allowedMimeTypes: {
    type: Array as () => string[],
    default: () => ['image/*', 'video/*', 'audio/*', '.pdf', '.doc', '.docx', '.xls', '.xlsx']
  },
  /** 20260629-陈伟华-单文件最大字节数 */
  maxFileSize: {
    type: Number,
    default: 10485760
  },
  /** 20260801-是否启用导出进度条 */
  enableExportPdfProgress: {
    type: Boolean,
    default: true
  },
  /**
   * 20260802-修复：form-create 通过 props.options 传递组件配置，
   * 之前因为没有声明为 prop，Vue 报 "Extraneous non-props attributes (options)" 警告。
   * 现在声明为 string（接收 JSON 字符串即可），什么都不做，只是吃掉这个属性。
   */
  options: {
    type: [String, Object],
    default: () => ({})
  }
});

const emit = defineEmits<{
  (e: 'input', val: string): void;
  (e: 'change', val: string): void;
}>();

// 20260801-修复：用户没传 cdnUrl 时默认指向本地 public 目录，避免 unpkg.com 外网不通
function resolveCdnUrl() {
  if (props.cdnUrl !== undefined && props.cdnUrl !== null && String(props.cdnUrl).trim() !== '') {
    return props.cdnUrl.trim();
  }
  return '/umoteam-editor-external/';
}

// 20260802-修复：UmoEditor 的 props 列表是 Qa 的 keys，没有名为 'options' 的顶层 prop，
// 之前 :options="editorOptions" 会让 Vue 报 "Extraneous non-props attributes (options)" 警告。
// 解法：
//   1) 自身 declare 一个 options prop 把 form-create 注入的属性吃掉，避免它走到 attrs；
//   2) 关闭自动 inheritAttrs，把不关心的外部 attrs 全部丢弃（防止误传给 UmoEditor）；
//   3) 模板里用 v-bind="editorOptions" 把内部配置平铺成 UmoEditor 的真实 props。
defineOptions({
  inheritAttrs: false
});

/** Umo 编辑器实例引用，用于调 setContent / getHTML / setReadOnly */
const editorRef = ref<any>(null);
/** 容器引用，用于 auto 模式下计算剩余高度 */
const containerRef = ref<HTMLElement | null>(null);
/**
 * 20260629-陈伟华-关键：Umo 不能在组件 mount 后立刻渲染。
 * 因为 Umo 内部依赖 tdesign-vue-next 的 t-config-provider，且要异步创建 tiptap 实例；
 * 如果 v-if=true 在 onMounted 之前，可能因为父组件尺寸还没确定导致 Umo 初次测量出错。
 * 用 onMounted + nextTick 切换 ready 标记，确保 layout 已稳定再渲染 Umo。
 */
const ready = ref(false);
/** 防抖锁：onChanged 触发的 emit('input') 会让 form-create 反向把 value 写回去，可能造成 setContent 循环 */
const internalUpdate = ref(false);

/**
 * 计算容器最终高度
 * auto：填满到视口底部
 * fixed：按 props.height
 */
const containerHeight = ref('500px');

function updateContainerHeight() {
  if (props.heightMode === 'auto') {
    if (containerRef.value) {
      const rect = containerRef.value.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      const bottomPadding = 20;
      containerHeight.value = `${Math.max(300, windowHeight - rect.top - bottomPadding)}px`;
    }
  } else {
    containerHeight.value = typeof props.height === 'number' ? `${props.height}px` : String(props.height || 500);
  }
}

/**
 * 翻译给 Umo 的 options 对象。
 *
 * 20260629-陈伟华-扩展点说明：
 * - locale: 'zh-CN' 强制中文
 * - theme: 'light' 强制亮色
 * - height: 由外层 div 控制，Umo 内部用 100%
 * - toolbar.defaultMode: 'classic' 经典模式（紧凑，节省画布空间）
 * - toolbar.menus: 默认全集（base/insert/table/tools/page/export）即可
 * - document.placeholder: 多语言对象
 * - document.readOnly: 受 props.readonly 控制
 * - document.autofocus: false 不自动抢焦点
 * - document.autoSave: 关掉，Umo 内置 autoSave 会调 localStorage，与"保存到后端"策略冲突
 *
 * 扩展点一 - disableExtensions：禁止特定扩展加载
 * 扩展点二 - cdnUrl：私有化 CDN 部署
 * 扩展点三 - file.onFileUpload：接项目 OSS 接口
 * 扩展点四 - onSave：导出 PDF/Word 时显示进度条
 */
const editorOptions = computed(() => {
  // 20260629-陈伟华-扩展点三：构建文件上传配置
  const fileConfig: Record<string, any> = {};
  if (props.enableFileUpload && props.fileUploadUrl) {
    fileConfig.allowedMimeTypes = Array.isArray(props.allowedMimeTypes)
      ? props.allowedMimeTypes
      : ['image/*', 'video/*', 'audio/*', '.pdf', '.doc', '.docx', '.xls', '.xlsx'];
    fileConfig.maxSize = props.maxFileSize || 10485760;
    fileConfig.preview = [{ extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf'] }];
    fileConfig.onFileUpload = async (file: File) => {
      // 20260629-陈伟华-走项目 OSS 接口上传，返回 { id, url } 供 Umo 插入到文档
      try {
        // 优先用用户配置的 uploadUrl，否则降级到内置 /resource/oss/upload
        const uploadUrl = props.fileUploadUrl || '/resource/oss/upload';
        const { error, data } = await fetchUploadFileToUrl(file, uploadUrl);
        if (error) {
          ElMessage.error(`文件上传失败：${error.message || '未知错误'}`);
          throw new Error(error.message || '上传失败');
        }
        return {
          id: String(data.ossId || data.id || ''),
          url: data.url || ''
        };
      } catch (err: any) {
        if (err.message !== 'canceled') {
          ElMessage.error(`文件上传失败：${err.message}`);
        }
        throw err;
      }
    };
    fileConfig.onFileDelete = (_id: string, url: string) => {
      // 20260629-陈伟华-删除文件时通知后端回收 OSS（目前 Umo 暂未暴露此回调，先留空）
      console.debug('[FcUmoEditor] 文件删除 URL:', url);
    };
  }

  return {
    editorKey: 'fc-umo-editor',
    locale: 'zh-CN',
    theme: 'light',
    // 20260802-修复：删除 skin。UmoEditor v9 不存在 skin 字段（node_modules/@umoteam/editor 内 0 处引用），
    // 透传到 <TConfigProvider> 后因该组件是 fragment 根节点，Vue 无法自动继承，
    // 触发 "Extraneous non-props attributes (skin)" 警告。
    // Umo 主题外观改由 theme + css variables 控制，theme:'light' 已生效。
    height: '100%',
    fullscreenZIndex: 9999,
    toolbar: {
      // 20260802-修复：showSaveLabel 不在 UmoEditor v9 toolbar.schema 中（只允许 defaultMode / menus），
      // 之前传 showSaveLabel:false 会触发 "Unexpected key 'showSaveLabel'" 错误并把 setup() 整个抛出，
      // 进而导致 "<UmoEditor> Component is missing template or render function" 二次报错。
      defaultMode: 'classic',
      // 20260802-修复：menus 必须在 UmoEditor v9 允许的 6 个白名单内：
      //   ["base","insert","table","tools","page","export"]
      // 之前传 ['base','insert','component','table','tools','page','view','operation','market']
      // 触发了 "the array items of toolbar.menus must contain only one or multiple of [...export]" 错误。
      // - 'import' 故意不传：含 mammoth 等需要从 CDN 加载的扩展，外网不通会报错
      // - 'component' / 'view' / 'operation' / 'market' 是旧文档里出现的名字，但 v9 schema 已删除它们，传了会被 schema 直接拒绝
      menus: ['base', 'insert', 'table', 'tools', 'page', 'export']
    },
    document: {
      title: '',
      content: props.value || '',
      placeholder: {
        en_US: 'Please enter the document content...',
        zh_CN: props.placeholder || '请输入文档内容...'
      },
      enableSpellcheck: false,
      enableMarkdown: true,
      enableBubbleMenu: true,
      enableBlockMenu: true,
      readOnly: props.readonly || props.disabled,
      autofocus: false,
      characterLimit: 0,
      autoSave: { enabled: false, interval: 600000 }
    },
    // 20260629-陈伟华-扩展点二：私有化 CDN URL（默认指向本地 public/umoteam-editor-external/）
    cdnUrl: resolveCdnUrl(),
    // 20260629-陈伟华-扩展点一：禁止特定扩展加载
    // 20260802-放开 mammoth / docx / xlsx / pdf：cDN 资源已随 public/umoteam-editor-external/libs/ 一起打进
    // 内网产物，由 cdnUrl: '/umoteam-editor-external/' 加载，不再走 unpkg.com。
    // 仍保留 import-pptx（依赖远程 pptxjs）的禁用，避免再次触发外网拉取失败。
    disableExtensions:
      Array.isArray(props.disableExtensions) && props.disableExtensions.length > 0
        ? props.disableExtensions
        : ['pptx', 'import-pptx'],
    /**
     * 20260802-修复：打开 importWord（"插入 → 导入 Word"）
     * 依赖 cdnUrl/libs/mammoth/mammoth.browser.min.js；cdnUrl 已指向本地路径，
     * 所以 setup() 里 `await Ad(${cdnUrl}/libs/mammoth/...)` 会从内网读取。
     */
    importWord: { enabled: true, maxSize: 1024 * 1024 * 5 },
    // 20260629-陈伟华-扩展点三：文件上传配置（OSS）
    file: Object.keys(fileConfig).length > 0 ? fileConfig : undefined,
    // 20260629-陈伟华-扩展点四：导出时显示进度条
    onSave: props.enableExportPdfProgress
      ? async (content: any, page: any, document: any) => {
          // 导出是异步流程，这里只是记录，不做实际保存（实际保存由外层 form-create 处理）
          console.debug('[FcUmoEditor] onSave 触发，内容长度:', content.html?.length);
        }
      : undefined
  };
});

/** Umo 内容变化：把当前 HTML 抛给 form-create */
function handleChanged() {
  const inst = editorRef.value;
  if (!inst) return;
  let html = '';
  try {
    if (typeof inst.getHTML === 'function') {
      html = inst.getHTML();
    } else if (typeof inst.getContent === 'function') {
      html = inst.getContent('html');
    }
  } catch (e) {
    // Umo 可能在切菜单时临时抛错，忽略
    return;
  }
  if (typeof html !== 'string') html = '';
  // 20260629-陈伟华-关键：用 internalUpdate 锁避免循环（见 watch(props.value) 注释）
  internalUpdate.value = true;
  emit('input', html);
  emit('change', html);
  nextTick(() => {
    internalUpdate.value = false;
  });
}

/**
 * 监听外部 value 变化（form-create 反向 setContent）
 * 只在 value 和内部缓存不一致时才同步，避免 onChanged → emit('input') → 反向 value 更新 导致的循环
 */
let lastEmittedHtml = '';
watch(
  () => props.value,
  val => {
    if (internalUpdate.value) return;
    if (val === lastEmittedHtml) return;
    const inst = editorRef.value;
    if (!inst) return;
    try {
      if (typeof inst.setContent === 'function') {
        // 20260629-陈伟华-传参：emitUpdate=false 避免触发 onChanged（从而避免循环）；focusPosition 不需要
        inst.setContent(val || '', {
          emitUpdate: false,
          focusPosition: false,
          focusOptions: { scrollIntoView: false }
        });
        lastEmittedHtml = val || '';
      }
    } catch (e) {
      // setContent 在编辑器未完全 ready 时可能抛错，吞掉
    }
  }
);

/**
 * 监听 readonly/disabled 变化（form-create "是否只读"开关）
 * Umo 没暴露单独的 setReadOnly 顶层方法，但有 instance.setReadOnly
 */
watch(
  () => props.readonly || props.disabled,
  val => {
    const inst = editorRef.value;
    if (!inst) return;
    try {
      if (typeof inst.setReadOnly === 'function') {
        inst.setReadOnly(Boolean(val));
      }
    } catch (e) {
      // ignore
    }
  }
);

/** 监听高度模式/具体高度变化 */
watch(
  () => [props.heightMode, props.height] as const,
  () => {
    updateContainerHeight();
  }
);

/** 20260629-陈伟华-以下 props 影响编辑器初始化，修改后需刷新才能生效 */
// disableExtensions / cdnUrl / enableFileUpload / fileUploadUrl / maxFileSize
// 这几个 props 在 editorOptions computed 里使用，但因为 editorOptions 是 computed，
// 当这些 props 变化时会自动重新计算（computed 的 lazy 特性保证了只在依赖变化时重算）。
// 不过 Umo 实例只在 onMounted 时创建一次，以下 watch 仅做提示用。
watch(
  () =>
    [
      props.disableExtensions,
      props.cdnUrl,
      props.enableFileUpload,
      props.fileUploadUrl,
      props.allowedMimeTypes,
      props.maxFileSize
    ] as const,
  () => {
    // 仅在编辑器已初始化时提示（提示用户修改这些选项需要刷新设计器）
    if (editorRef.value) {
      console.debug(
        '[FcUmoEditor] 编辑器初始化后修改了以下配置项：disableExtensions / cdnUrl / enableFileUpload 等。' +
          '这些选项需要在编辑器重新加载后才能生效（关闭并重新打开表单设计器即可）。'
      );
    }
  }
);

function handleResize() {
  if (props.heightMode === 'auto') {
    updateContainerHeight();
  }
}

onMounted(() => {
  // 20260629-陈伟华-延后到 nextTick 渲染 Umo，确保容器尺寸已经稳定，Umo 内部测量不会出错
  nextTick(() => {
    // 20260629-陈伟华-等 main.ts 动态 import 的 useUmoEditor plugin 安装完毕
    // 全 window 上挂的 promise 是 main.ts 启动后的真实进度
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = window as any;
    /**
     * 20260802-修复：try/catch 包住 ready=true 的赋值，避免 UmoEditor setup 抛错时
     * 把 ready 永远卡在 false、整个组件无法渲染成"加载中"占位符。
     * 之前若 schema 校验失败 → setup throw → 这里也同步 throw → 用户看到的是
     * "<UmoEditor> Component is missing template or render function"，遮蔽了真正问题。
     */
    const finalizeReady = () => {
      try {
        ready.value = true;
        updateContainerHeight();
      } catch (e) {
        console.error('[FcUmoEditor] ready=true 失败：', e);
      }
    };
    const bootstrapPromise: Promise<void> | undefined = win.__umoBootstrapPromise;
    if (bootstrapPromise && typeof bootstrapPromise.then === 'function') {
      bootstrapPromise.finally(finalizeReady);
    } else {
      // 20260629-陈伟华-未找到 bootstrap promise（可能 main.ts 已跳过加载），允许直接渲染
      // UmoEditor 不需要 dialog API 时也能工作
      finalizeReady();
    }
  });
  if (props.heightMode === 'auto') {
    window.addEventListener('resize', handleResize);
  }
});

onBeforeUnmount(() => {
  if (props.heightMode === 'auto') {
    window.removeEventListener('resize', handleResize);
  }
  // 20260629-陈伟华-销毁 Umo 实例，避免内存泄漏（Umo 内部有 tiptap + yjs 等长连接）
  try {
    const inst = editorRef.value;
    if (inst && typeof inst.destroy === 'function') {
      inst.destroy();
    }
  } catch (e) {
    // ignore
  }
});
</script>

<template>
  <div ref="containerRef" class="fc-umo-editor" :style="{ height: containerHeight }">
    <!--
 20260802-修复：原来 :options="editorOptions" 会被 Vue 当作非 prop 属性落到 UmoEditor 根节点 <TConfigProvider>(fragment) 上，触发
         "Extraneous non-props attributes (options) were passed to component" 警告。
         现在改用 v-bind="editorOptions"，把内部配置的每个键平铺成 UmoEditor 的真实 props（cdnUrl/locale/theme/toolbar/document 等都是 Qa 注册过的顶层 prop）。 
-->
    <UmoEditor v-if="ready" ref="editorRef" v-bind="editorOptions" @changed="handleChanged" />
    <!-- 占位：Umo 没 ready 之前显示一个 loader，给用户"加载中"反馈 -->
    <div v-else class="fc-umo-editor__loading">
      <ElIcon class="is-loading"><Loading /></ElIcon>
      <span>编辑器加载中...</span>
    </div>
  </div>
</template>

<style scoped>
/* 20260629-陈伟华-容器：宽度撑满父元素，避免被 fc-form-item 的 flex 子项规则压缩 */
.fc-umo-editor {
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  overflow: hidden;
  background: #fff;
}

/* 20260629-陈伟华-加载占位 */
.fc-umo-editor__loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  height: 100%;
  min-height: 300px;
  color: #909399;
  font-size: 14px;
}

/* 20260629-陈伟华-防 dome 撑开（参考 ckeditor/tyeditor 的处理）：
   Umo 的 toolbar 工具按钮很多，加上下拉菜单，总宽度可能超过容器 → fc-form-row 被撑大。
   这里强制 Umo 容器允许 flex 收缩 + 工具栏换行 + 横向溢出隐藏 */
.fc-umo-editor :deep(.umo-editor-container) {
  width: 100% !important;
  max-width: 100% !important;
  min-width: 0;
}

.fc-umo-editor :deep(.umo-toolbar) {
  flex-wrap: wrap;
  overflow-x: hidden;
}
</style>

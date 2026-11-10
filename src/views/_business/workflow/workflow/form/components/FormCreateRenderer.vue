<script setup lang="ts">
/**
 * FormCreateRenderer - 用 form-create 渲染流程详情里的业务表单
 *
 * 与 /form-create/designer 预览页使用同一组件（<form-create> / formCreate.$form()），
 * 100% 一致：日期弹出、下拉选项、上传控件、字典远程拉取、字段联动等都正常。
 *
 * 关键设计：
 * 1. props.rules + props.options 优先（父组件 FormBody 已从 formConfig 注入）
 * 2. sessionStorage 缓存（key = fe.fcr.<formId>.<formVersion>，TTL 5 分钟）
 * 3. 后端 fallback：fetchFormContentView(formId, formVersion)
 * 4. 暴露 getFormData() 给父组件（FormBody）调用 savedraft 时用
 * 5. 暴露 setValue() 给父组件，加载物理表数据时调用
 */
import { markRaw, nextTick, onMounted, ref, watch } from 'vue';
import { NAlert, NEmpty, NSpin } from 'naive-ui';
import formCreate from '@form-create/element-ui';
// 20260822-性能优化：Element Plus / FormCreate 设计器改为 mount 后后台安装（不再阻塞首屏），
// 本组件的 <form-create> 全局组件与 el-* 运行时渲染都依赖它们，
// 因此渲染前需显式等待安装完成（见 loadFormContent 开头的 await）。
import { ensureElementPlusReady } from '@/plugins/deferredBootstrap';
import { formContentView } from '@/service/api/formDesign/formDesign';
const props = withDefaults(defineProps<Props>(), {
  formVersion: undefined,
  rules: null,
  options: null,
  initialValues: () => ({}),
  readOnly: false
});

// 20261108-chenweihua-修复「Failed to resolve component: FormCreate」：
// 库的 install 只做它自己 manager 内部的控件注册，不会把 <form-create> 挂到 app 全局组件，
// 因此模板里的 <FormCreate> 必须来自本地绑定 —— 显式取 formCreate.$form()
// （与 form-create-src/utils/template.js 预览页的 `formCreate: formCreate.$form()` 同一口径）。
// markRaw：组件定义无需响应式化，避免被 ref/reactive 代理后丢渲染信息。
const FormCreate = markRaw(formCreate.$form());

defineOptions({ name: 'WorkflowFormCreateRenderer' });

interface Props {
  /** formId：用于 fetchFormContentView（缓存 key 也是它） */
  formId: string | number;
  /** formVersion */
  formVersion?: string | number;
  /**
   * 20260801-新增：父组件已注入的 form-create 规则数组
   * （来自后端 buildFormConfig → parseAndMergeFormContent 读 rule 字段）
   * 传入则不再请求后端，节省一次网络往返
   */
  rules?: any[] | null;
  /**
   * 20260801-新增：父组件已注入的 form-create options
   * （labelPosition/submitBtn/form/row 等）
   */
  options?: Record<string, any> | null;
  /** 初始值（来自物理业务表，由 FormBody 传入） */
  initialValues?: Record<string, any>;
  /** 是否只读 */
  readOnly?: boolean;
}

// ========== 状态 ==========
const loadingFlag = ref(true);
const loadError = ref('');
const rule = ref<any[]>([]);
const option = ref<any>({});
const formDataRef = ref<Record<string, any>>({});
const apiRef = ref<any>(null);
// 已应用初始值标记（避免 watch 循环）
const initialApplied = ref(false);

// ========== sessionStorage 缓存 ==========
const CACHE_PREFIX = 'fe.fcr.';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 分钟

function getCacheKey(): string {
  return `${CACHE_PREFIX}${props.formId}.${props.formVersion ?? 'latest'}`;
}

interface CacheEntry {
  rule: any[];
  options: Record<string, any>;
  ts: number;
}

function readCache(): CacheEntry | null {
  try {
    const raw = sessionStorage.getItem(getCacheKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (!parsed?.ts || Date.now() - parsed.ts > CACHE_TTL_MS) {
      sessionStorage.removeItem(getCacheKey());
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(entry: CacheEntry): void {
  try {
    sessionStorage.setItem(getCacheKey(), JSON.stringify(entry));
  } catch (e) {
    // sessionStorage 满（QuotaExceededError）→ 静默失败
    console.warn('[FormCreateRenderer] sessionStorage 写入失败', e);
  }
}

function invalidateCache(): void {
  try {
    sessionStorage.removeItem(getCacheKey());
  } catch {
    // ignore
  }
}

// ========== 加载 formContent（3 路来源：props → cache → backend） ==========
async function loadFormContent(): Promise<void> {
  loadingFlag.value = true;
  loadError.value = '';
  try {
    // 20260822-性能优化：等待 Element Plus + FormCreate 后台安装完成后再渲染 <form-create>。
    // 背景：为优化首屏，main.ts 不再阻塞等待这两个库（改为 mount 后后台安装）；
    // 本组件是运行时渲染（form-create 内部 h('el-input') 等），必须保证全局组件已注册，
    // 否则表单字段无法渲染。此处处于"正在加载表单..."的 loading 态，等待对用户基本无感知。
    await ensureElementPlusReady();

    if (!props.formId) {
      throw new Error('formId 为空');
    }

    // ===== 路 1：props.rules + props.options 直接用（省后端调用） =====
    if (Array.isArray(props.rules) && props.rules.length > 0) {
      rule.value = stripPasswordDefaults(props.rules);
      option.value = buildOption(props.options);
      return;
    }

    // ===== 路 2：sessionStorage 缓存 =====
    const cached = readCache();
    if (cached && cached.rule.length > 0) {
      rule.value = stripPasswordDefaults(cached.rule);
      option.value = buildOption(cached.options);
      return;
    }

    // ===== 路 3：后端 formContentView =====
    // 20261110-chenweihua：本项目的 request 是 createFlatRequest，返回的是 { data, error }，
    // 不是直接的业务数据。此前把整个扁平对象当成 formContentJson 用，typeof 永远不是 string，
    // 于是后端明明返回了 2KB 的表单 JSON，页面却一直提示「表单加载失败：formContent 为空」。
    const { data: formContentJson, error } = await formContentView({
      formId: props.formId,
      version: props.formVersion || -1
    });
    if (error) {
      throw new Error(error.message || '加载表单内容失败');
    }
    if (!formContentJson || typeof formContentJson !== 'string') {
      throw new Error('formContent 为空');
    }
    const parsed = JSON.parse(formContentJson);
    // formContent 顶层结构：{ rule: [...], options: {...} }
    const parsedRule = Array.isArray(parsed.rule) ? parsed.rule : [];
    const parsedOptions = parsed.options && typeof parsed.options === 'object' ? parsed.options : {};

    rule.value = stripPasswordDefaults(parsedRule);
    option.value = buildOption(parsedOptions);

    // 写入缓存（下次同表单直接命中）
    writeCache({ rule: parsedRule, options: parsedOptions, ts: Date.now() });
  } catch (e: any) {
    console.error('[FormCreateRenderer] 加载 formContent 失败', e);
    loadError.value = e?.message || String(e);
    invalidateCache();
  } finally {
    loadingFlag.value = false;
  }
}

/**
 * 20261110-chenweihua：剔除密码类字段的「默认值」。
 * <p>
 * form-create 把规则里的 `rule.value` 当字段初始值。表单设计里给密码框配过默认值
 * （实测 form_id=2 配的是 `admin123`，正是本系统 admin 账号的真实口令），
 * 于是流程表单的密码框被预填，暂存/提交时**明文写进业务表**
 * （实测 fe_frm_fd_2_v1 有一行来自工作流活动的数据就是 admin123）。
 * <p>
 * 业务表单不是登录表单，不该带口令默认值 —— 这里统一兜底剔除
 * （识别 type=password 与 type=input + props.type=password 两种写法，含 group 嵌套）。
 */
function stripPasswordDefaults(rules: any[]): any[] {
  const cloned = JSON.parse(JSON.stringify(rules ?? [])) as any[];
  const walk = (items: any[]): void => {
    for (const item of items ?? []) {
      if (item) {
        const isPassword =
          (typeof item.type === 'string' && item.type.toLowerCase() === 'password') ||
          (item.type === 'input' &&
            typeof item.props?.type === 'string' &&
            item.props.type.toLowerCase() === 'password');
        if (isPassword) {
          delete item.value;
          if (item.props) delete item.props.defaultValue;
        }
        if (Array.isArray(item.props?.rule)) {
          walk(item.props.rule);
        }
      }
    }
  };
  walk(cloned);
  return cloned;
}

/**
 * 构建 form-create 的 option（统一关闭内置按钮 + 透传用户 options）
 */
function buildOption(parsedOptions: Record<string, any> | null | undefined): Record<string, any> {
  const opts = parsedOptions || {};
  return {
    // 流程详情有自己的按钮区（暂存/提交）→ 关闭 form-create 内置按钮
    submitBtn: false,
    resetBtn: false,
    form: {
      labelPosition: opts?.form?.labelPosition || 'left',
      labelWidth: opts?.form?.labelWidth || 120,
      size: opts?.form?.size || 'default'
    },
    // 透传其他 form-create 配置（row/column 等栅格）
    ...opts
  };
}

// ========== 应用初始值（物理业务表加载的数据） ==========
async function applyInitialValues(values: Record<string, any>): Promise<void> {
  if (!values || Object.keys(values).length === 0) return;
  // 等 form-create 实例化完成 + 内部 formData 初始化
  await nextTick();
  // 再等一帧，确保 <form-create> 已经把 rule 渲染为字段
  await new Promise(resolve => setTimeout(resolve, 50));
  if (apiRef.value) {
    try {
      // form-create 的 setValue 接受 field → value 的对象
      // 注意：field 名是 rule[i].field（不是 fieldName）
      apiRef.value.setValue(values);
      initialApplied.value = true;
    } catch (e: any) {
      console.warn('[FormCreateRenderer] setValue 失败，尝试直接覆盖 formDataRef', e);
      // 兜底：直接覆盖 formDataRef
      Object.assign(formDataRef.value, values);
      initialApplied.value = true;
    }
  } else {
    // api 还没初始化（<form-create> 还没挂载），先存到 formDataRef
    Object.assign(formDataRef.value, values);
    initialApplied.value = true;
  }
}

// 监听外部 initialValues 变化（FormBody 加载物理表后会更新）
watch(
  () => props.initialValues,
  newVal => {
    if (newVal && Object.keys(newVal).length > 0 && !initialApplied.value) {
      applyInitialValues(newVal);
    }
  },
  { deep: true }
);

// ========== 暴露给父组件 ==========
defineExpose({
  /**
   * 获取当前表单数据。
   * 优先 api.formData（form-create 内部状态），fallback formDataRef。
   */
  getFormData(): Record<string, any> {
    if (apiRef.value && typeof apiRef.value.formData === 'object') {
      return { ...apiRef.value.formData };
    }
    return { ...formDataRef.value };
  },
  /**
   * 强制重新应用初始值（用于详情页加载物理表后调用）
   */
  applyInitialValues,
  /**
   * 重新加载 formContent（强制走后端 + 清缓存）
   */
  reload(): Promise<void> {
    invalidateCache();
    return loadFormContent();
  },
  /**
   * 清除本地缓存（设计器保存新版本后调用）
   */
  invalidateCache
});

onMounted(() => {
  loadFormContent().then(() => {
    // 加载完后如果有 initialValues 立即应用
    if (props.initialValues && Object.keys(props.initialValues).length > 0) {
      applyInitialValues(props.initialValues);
    }
  });
});
</script>

<template>
  <div class="wf-formcreate-renderer">
    <!--
      20260801-重构：流程详情里用 form-create 运行时渲染表单。
      目的：与表单设计器（/form-create/designer）预览页 100% 一致
        - 同样的 datePicker / select / checkbox / upload 组件
        - 同样的 options / format / validate / props 配置

      数据流（三种来源，按优先级）：
        1. props.rules + props.options（父组件 FormBody 已从 formConfig 注入，省一次后端调用）
        2. sessionStorage 缓存（避免同表单多次重复请求）
        3. 后端 /admin/formDesign/formContentView?formId=X&version=Y

      加载已有数据（来自物理业务表）：
        - watch initialValues 变化 → api.value.setValue(initialValues) → form-create 内部回填字段
        - 注意：必须用 nextTick 等 form-create 实例化完成
    -->
    <div v-if="loadingFlag" class="wf-formcreate-loading">
      <NSpin size="small" />
      <span style="margin-left: 8px">正在加载表单...</span>
    </div>
    <div v-else-if="loadError" class="wf-formcreate-error">
      <NAlert type="error" :title="'表单加载失败：' + loadError">请联系管理员检查 formContent 配置。</NAlert>
    </div>
    <div v-else-if="rule.length === 0" class="wf-formcreate-empty">
      <NEmpty description="该表单未配置任何字段（formContent.rule 为空）" />
    </div>
    <FormCreate v-else v-model="formDataRef" v-model:api="apiRef" :rule="rule" :option="option" :disabled="readOnly" />
  </div>
</template>

<style scoped>
.wf-formcreate-renderer {
  width: 100%;
}
.wf-formcreate-loading,
.wf-formcreate-empty {
  padding: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.wf-formcreate-error {
  padding: 12px;
}
</style>

<script setup lang="ts">
/**
 * 20261108-chenweihua：超级表单的主表表单渲染
 * <p>
 * 需求：表单只显示非折叠字段；折叠字段默认隐藏，点「展开」才显示。
 * <p>
 * 两个关键事实决定了实现方式：
 * <ol>
 *   <li>配置里的「折叠字段」存的是**控件标题**（如「多行输入框」），不是 form-create 的字段 ID，
 *       而且可能指向嵌套在 group 里的子字段；</li>
 *   <li>折叠不能把字段从规则树里摘掉——字段值要按原来的结构存进物理表
 *       （group 的子字段值存在 group 那一列里）。</li>
 * </ol>
 * 所以这里**不拆树**，而是用 form-create 原生的 `rule.hidden`：该字段不渲染，
 * 但值仍留在表单数据里。展开时重挂载一次 form-create（带 key 变化），
 * 并把切换前的值作为初始值灌回去，用户已填的内容不会丢。
 * <p>
 * 复用 workflow 域的 FormCreateRenderer：它已处理 form-create 的延迟安装、
 * sessionStorage 缓存与后端 fallback，这里不重复造轮子。
 */
import { computed, nextTick, ref, watch } from 'vue';
import { NAlert, NButton, NEmpty, NSpin } from 'naive-ui';
import { formContentView } from '@/service/api/formDesign/formDesign';
import FormCreateRenderer from '@/views/_business/workflow/workflow/form/components/FormCreateRenderer.vue';

interface RuleItem {
  field?: string;
  title?: string;
  type?: string;
  hidden?: boolean;
  props?: {
    rule?: RuleItem[];
    /** 控件自身的 type（密码框是 props.type === 'password'） */
    type?: string;
    /** 控件默认值（设计器可能写成 value 或 props.defaultValue） */
    defaultValue?: unknown;
  };
  [key: string]: unknown;
}

const props = withDefaults(
  defineProps<{
    /** 主表表单的 formId */
    formId: number | null;
    /** 折叠字段的标识集合（控件标题，也允许直接是字段 ID） */
    collapseFields?: string[];
    /** 只读模式（详情页展示用） */
    readOnly?: boolean;
    /** 表单初始值 */
    modelValue?: Record<string, unknown>;
  }>(),
  {
    collapseFields: () => [],
    readOnly: false,
    modelValue: () => ({})
  }
);

defineOptions({ name: 'SuperFormMainForm' });

/** 表单内容（form-create 的 rule/options） */
const formContent = ref<{ rule: RuleItem[]; options: Record<string, any> }>({
  rule: [],
  options: {}
});
const loading = ref(false);
const loadError = ref('');

/** 折叠区是否展开 */
const expanded = ref(false);
/** 渲染实例的 key：切换展开/收起时变化，用来重挂载 form-create */
const renderKey = ref(0);
/** 切换前收集到的表单值（重挂载后灌回去，避免用户已填内容丢失） */
const carriedValues = ref<Record<string, unknown>>({});

const rendererRef = ref<InstanceType<typeof FormCreateRenderer> | null>(null);

/** 折叠标识集合（去空白） */
const collapseSet = computed(() => new Set(props.collapseFields.map(item => String(item).trim()).filter(Boolean)));

/** 展平规则树，收集「字段 ID → 标题」 */
const fieldTitleMap = computed(() => {
  const map = new Map<string, string>();
  const walk = (items: RuleItem[]) => {
    for (const item of items ?? []) {
      if (!item) {
        // 规则数组里理论上不会有空项，防御性跳过
      } else {
        if (item.field) {
          map.set(item.field, item.title ?? '');
        }
        if (item.props?.rule) {
          walk(item.props.rule);
        }
      }
    }
  };
  walk(formContent.value.rule);
  return map;
});

/** 需要折叠的字段 ID（按标题或字段 ID 匹配，嵌套子字段同样能命中） */
const collapsedFieldIds = computed(() => {
  if (collapseSet.value.size === 0) return new Set<string>();
  const ids = new Set<string>();
  for (const [field, title] of fieldTitleMap.value.entries()) {
    const titleTrim = (title ?? '').trim();
    if (collapseSet.value.has(field) || (titleTrim && collapseSet.value.has(titleTrim))) {
      ids.add(field);
    }
  }
  return ids;
});

/** 叶子字段 ID（不含 group 容器）：容器本身没有可填值，不参与「是否全折叠」的判断 */
const leafFieldIds = computed(() => {
  const ids = new Set<string>();
  const walk = (items: RuleItem[]) => {
    for (const item of items ?? []) {
      if (!item) {
        // 规则树理论上不会有空节点，但数据来自后端 JSON，脏数据不能让它把整棵遍历带崩
        // eslint-disable-next-line no-continue
        continue;
      }
      const children = item.props?.rule;
      if (item.field && !children?.length) {
        ids.add(item.field);
      }
      if (children?.length) {
        walk(children);
      }
    }
  };
  walk(formContent.value.rule);
  return ids;
});

/** 是否有折叠字段 */
const hasCollapseFields = computed(() => collapsedFieldIds.value.size > 0);

/**
 * 所有可填字段都被配置成了折叠字段。
 * <p>
 * 20261108-chenweihua：这种情况下表单区会整片空白，用户只看到一个「展开」按钮，
 * 像是页面坏了。给一句明确说明，避免误判成加载失败。
 */
const allFieldsCollapsed = computed(() => {
  if (leafFieldIds.value.size === 0) return false;
  for (const field of leafFieldIds.value) {
    if (!collapsedFieldIds.value.has(field)) return false;
  }
  return true;
});

/**
 * 渲染用的规则树：深拷贝一份并给折叠字段打 hidden 标记。
 * <p>
 * 不能直接改原树：原始规则还要用来算「哪些字段被折叠」，
 * 而且展开时要在同一棵树上把 hidden 去掉。
 * <p>
 * 20261110-chenweihua：顺带**剔除密码类字段的默认值**。
 * <p>
 * 实测（form_id=2 的主表表单）：设计器里给「密码输入框」配了一个与高权限账号
 * 口令相同的默认值（具体值不在源码中记录，20261115 审计 B3 已按已泄露处理），
 * form-create 会把 rule.value 当作字段初始值，于是
 * ① 新建实例时密码框被预填该默认值；
 * ② 提交时这个值被**明文写进业务主表**（实测已有若干行含该值，需 DBA 清理并轮换账号）。
 * 业务表单不是登录表单，默认值里带口令属于设计期事故，
 * 这里在渲染层兜底：密码类字段一律不取默认值（用户真要填，仍可自己输入）。
 */
const renderRules = computed<RuleItem[]>(() => {
  const cloned = JSON.parse(JSON.stringify(formContent.value.rule ?? [])) as RuleItem[];
  stripPasswordDefaults(cloned);
  const hidden = collapsedFieldIds.value;
  if (hidden.size === 0) {
    return cloned;
  }
  const walk = (items: RuleItem[]) => {
    for (const item of items ?? []) {
      if (item) {
        if (item.field && hidden.has(item.field)) {
          item.hidden = !expanded.value;
        }
        if (item.props?.rule) {
          walk(item.props.rule);
        }
      }
    }
  };
  walk(cloned);
  return cloned;
});

/** 是否是密码类字段（form-create 的密码框：type='input' + props.type='password'，或独立的 password 控件） */
function isPasswordRule(item: RuleItem): boolean {
  if (!item) return false;
  if (item.type === 'password') return true;
  return item.type === 'input' && item.props?.type === 'password';
}

/** 递归剔除密码类字段的默认值（含 group 嵌套子字段） */
function stripPasswordDefaults(items: RuleItem[]): void {
  for (const item of items ?? []) {
    if (!item) {
      // eslint-disable-next-line no-continue
      continue;
    }
    if (isPasswordRule(item)) {
      delete item.value;
      if (item.props) {
        delete item.props.defaultValue;
      }
    }
    if (item.props?.rule) {
      stripPasswordDefaults(item.props.rule);
    }
  }
}

/**
 * 传给渲染器的初始值：外部值 + 切换时带过来的值。
 * <p>
 * 20261108-chenweihua：group 型字段的值必须是**行数组**
 * （form-create 的 group 是「可重复行」组件，见 @form-create/component-elm-group：
 * modelValue 是 Array，每一项是一行的值）。
 * 库里可能出现标量（标题字段恰好配成 group 时，主表表单那一列存的是标题文本），
 * 标量会被 group 当成「行数 = 字符串长度」，于是一个标题渲染出十几行重复表单，
 * 且控制台报 `null.includes` / `t.forEach is not a function`。
 * 这里统一规整成行数组，渲染结果与设计器预览一致。
 */
const initialValues = computed<Record<string, unknown>>(() =>
  normalizeGroupValues({ ...props.modelValue, ...carriedValues.value }, formContent.value.rule)
);

/**
 * 把 group 型字段的值规整成行数组（递归到子字段）。
 * <p>
 * 只做形态修正，不改值本身：非 group 字段原样保留。
 */
function normalizeGroupValues(values: Record<string, unknown>, rules: RuleItem[]): Record<string, unknown> {
  const result: Record<string, unknown> = { ...values };
  for (const rule of rules ?? []) {
    if (!rule) {
      // eslint-disable-next-line no-continue
      continue;
    }
    const children = rule.props?.rule;
    if (!rule.field || !children?.length) {
      // eslint-disable-next-line no-continue
      continue;
    }
    result[rule.field] = toGroupRows(result[rule.field]);
  }
  return result;
}

/**
 * group 字段的原始值 → 行数组。
 * <p>
 * 兼容三种来源：库里直接存数组、存 JSON 文本（回读未解析）、只存了一行的对象。
 * 其它形态（标量文本等）没有对应行，按空数组处理。
 */
function toGroupRows(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (value && typeof value === 'object') {
    return [value];
  }
  if (typeof value === 'string') {
    const text = value.trim();
    if (text.startsWith('[') || text.startsWith('{')) {
      try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          return parsed;
        }
        if (parsed && typeof parsed === 'object') {
          return [parsed];
        }
      } catch {
        // 不是合法 JSON：按空数组处理
      }
    }
  }
  return [];
}

/**
 * 传给渲染器的 options：去掉 form-create 内置的「提交 / 重置」按钮。
 * <p>
 * 20261108-chenweihua：渲染器内部是 `{ submitBtn:false, resetBtn:false, ...用户options }`，
 * 展开顺序让用户 options 里的同名键把前两项覆盖掉，于是只读的详情页底部
 * 冒出一个「提交」按钮。这里在**实例侧**把这两个键从 options 里摘掉，
 * 不动 workflow 域的渲染器（那是流程详情页在用的）。
 */
const renderOptions = computed<Record<string, any>>(() => {
  const options: Record<string, any> = { ...(formContent.value.options ?? {}) };
  delete options.submitBtn;
  delete options.resetBtn;
  return options;
});

async function loadFormContent() {
  if (!props.formId) return;
  loading.value = true;
  loadError.value = '';
  try {
    const { data, error } = await formContentView({
      formId: props.formId,
      version: -1
    });
    if (error) {
      throw new Error(error.message || '表单内容加载失败');
    }
    // formContent 顶层结构：{ rule: [...], options: {...} }
    const parsed = typeof data === 'string' ? JSON.parse(data) : data;
    formContent.value = {
      rule: Array.isArray(parsed?.rule) ? parsed.rule : [],
      options: parsed?.options && typeof parsed.options === 'object' ? parsed.options : {}
    };
  } catch (e: any) {
    loadError.value = e?.message || '表单内容加载失败';
    formContent.value = { rule: [], options: {} };
  } finally {
    loading.value = false;
  }
}

/**
 * 取当前表单值。
 * <p>
 * 由父组件在提交时主动调用，而不是靠 form-create 的 change 事件回传——
 * form-create 的值变化没有对外事件，靠事件同步必然漏掉最后一次输入。
 */
function collectValue(): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...props.modelValue };
  const formData = rendererRef.value?.getFormData?.() ?? {};
  for (const [key, value] of Object.entries(formData)) {
    merged[key] = value;
  }
  return merged;
}

defineExpose({ getValue: collectValue });

/**
 * 切换展开/收起。
 * <p>
 * 收起时 form-create 不渲染折叠字段，但值还在表单数据里——为稳妥起见，
 * 切换前先把当前值收集下来，重挂载后作为初始值灌回去。
 */
function toggleExpand() {
  carriedValues.value = collectValue();
  expanded.value = !expanded.value;
  renderKey.value += 1;
}

watch(
  () => props.formId,
  () => {
    formContent.value = { rule: [], options: {} };
    expanded.value = false;
    carriedValues.value = {};
    loadFormContent();
  },
  { immediate: true }
);

/**
 * 回填表单值。
 * <p>
 * 20261108-chenweihua：**规则树到达后也要回填一次**。
 * 之前只监听 modelValue，但 modelValue 与 formContent 是两次独立请求，
 * 谁先到是不确定的：modelValue 先到时规则树还是空的，
 * 无法识别哪些字段是 group，标量标题文本会被原样灌进 group 字段，
 * group 组件把字符串长度当成行数 —— 一个 10 个字的标题就渲染出 10 行重复表单。
 * 这里把规则树也作为监听源，规则到位后用规整过的值再回填一次。
 */
watch(
  [() => props.modelValue, () => formContent.value.rule],
  ([newVal]) => {
    if (!newVal || Object.keys(newVal).length === 0) return;
    // 规则树还没到，识别不出 group 字段，等规则到了再回填
    if (formContent.value.rule.length === 0) return;
    // 同样要走形态规整：直接灌原始值会把标量塞进 group 字段，form-create 渲染时报错
    const normalized = normalizeGroupValues(newVal, formContent.value.rule);
    nextTick(() => {
      rendererRef.value?.applyInitialValues?.(normalized);
    });
  },
  { deep: true }
);
</script>

<template>
  <!--
    20261109-chenweihua：autocomplete="off" —— 浏览器会把「记住密码」里的账号密码
    自动填进表单的第一个文本框和密码框，新建实例时这些值会被**一起存进库**
    （实测：浏览器会把「记住密码」里的账号与口令一起写入业务表单）。
    业务表单不是登录表单，不该接受浏览器自动填充。
  -->
  <div class="super-form-main-form" autocomplete="off">
    <NSpin v-if="loading" size="small" />
    <NAlert v-else-if="loadError" type="error" :title="loadError" />
    <NEmpty v-else-if="formContent.rule.length === 0" description="该表单未配置任何字段" />

    <template v-else>
      <!-- 整棵规则树都渲染，折叠字段靠 form-create 的 hidden 标记不渲染 -->
      <FormCreateRenderer
        :key="renderKey"
        ref="rendererRef"
        :form-id="formId as number"
        :rules="renderRules"
        :options="renderOptions"
        :initial-values="initialValues"
        :read-only="readOnly"
      />

      <div v-if="hasCollapseFields" class="collapse-area">
        <NButton text type="primary" class="expand-btn" @click="toggleExpand">
          {{ expanded ? '收起 ▴' : '展开 ▾' }}
        </NButton>
        <p v-if="allFieldsCollapsed && !expanded" class="collapse-tip">
          该表单的所有字段都配置为折叠字段，点击「展开」查看
        </p>
        <p v-else-if="expanded" class="collapse-tip">已展开折叠字段</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.super-form-main-form {
  width: 100%;
}
.collapse-area {
  margin-top: 8px;
}
.expand-btn {
  width: 100%;
  justify-content: center;
}
.collapse-tip {
  margin: 4px 0 0;
  font-size: 12px;
  color: #999;
  text-align: center;
}
</style>

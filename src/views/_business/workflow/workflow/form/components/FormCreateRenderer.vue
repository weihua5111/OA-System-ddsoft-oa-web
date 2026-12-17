<script setup lang="ts">
/**
 * FormCreateRenderer - 用 form-create 渲染流程详情里的业务表单
 *
 * 与 /form-create/designer 预览页使用同一组件（<form-create> / formCreate.$form()），
 * 100% 一致：日期弹出、下拉选项、上传控件、字典远程拉取、字段联动等都正常。
 *
 * 关键设计：
 * 1. props.rules + props.options 优先（父组件 FormBody 已从 formConfig 注入）
 * 2. 后端 fallback：fetchFormContentView(formId, formVersion)（不做本地缓存，保证设计器改动即时生效）
 * 3. 暴露 getFormData() 给父组件（FormBody）调用 savedraft 时用
 * 4. 暴露 setValue() 给父组件，加载物理表数据时调用
 */
import { markRaw, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NAlert, NEmpty, NSpin } from 'naive-ui';
import formCreate from '@form-create/element-ui';
// 20260822-性能优化：Element Plus / FormCreate 设计器改为 mount 后后台安装（不再阻塞首屏），
// 本组件的 <form-create> 全局组件与 el-* 运行时渲染都依赖它们，
// 因此渲染前需显式等待安装完成（见 loadFormContent 中赋值 rule 前的 await）。
// 20261127-chenweihua-性能优化：只等「EP + form-create 运行时」，不再等设计器与 Avue
// （原 ensureElementPlusReady 会连设计器一起等，详情页白等上百个设计器模块）。
import { ensureFormRuntimeReady } from '@/plugins/deferredBootstrap';
// 20261127-chenweihua：按 rule 里实际出现的 type 注册运行时控件（MacroField / 子表 / 富文本…）
import { formContentView } from '@/service/api/formDesign/formDesign';
import { stripFormCreateFunctions } from '@/utils/formCreateRuleSecurity';
import { ensureRuntimeWidgets } from '@/views/FormCreate/form-create-src/runtime-widgets';
// 20261215-chenweihua：组件联动（数据驱动条件）在流程详情页的运行时安装
import { installLinkage } from '@/views/FormCreate/form-create-src/extra/linkage';
// 20261215-chenweihua：自由布局表单的运行时定位（只在 options.freeLayout 为真时生效）
import {
  FREE_OPTION_KEY,
  applyFreeLayout,
  liftNestedValues,
  nestFormValues
} from '@/views/FormCreate/free-layout/layout';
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

// 状态
const loadingFlag = ref(true);
const loadError = ref('');
const rule = ref<any[]>([]);
const option = ref<any>({});
/** 20261215-chenweihua：当前表单是否为自由布局（由 options.freeLayout 决定，默认关闭） */
const freeLayout = ref(false);
/** 自由布局画布高度（绝对定位的字段不占文档流，需要显式撑开） */
const freeHeight = ref(0);
/**
 * 20261215-chenweihua：自由布局下被穿透的「分组」容器（外层在前）。
 * 分组值是 `{容器field: {子field: 值}}`，摊平渲染后取值要上提、提交要回嵌，
 * 保证与栅格态提交结构完全一致（后端按顶层 field 落列）。
 */
const freeNested = ref<{ field: string; children: string[] }[]>([]);
const formDataRef = ref<Record<string, any>>({});
const apiRef = ref<any>(null);
// 20261215-chenweihua：表单实例就绪/更换时装上组件联动（规则里只存条件数据，运行时求值）
let stopLinkage: (() => void) | null = null;
watch(apiRef, api => {
  stopLinkage?.();
  stopLinkage = api ? installLinkage(api) : null;
});
// 离开详情页时停掉联动：它在 watch 回调里创建，不随组件作用域自动回收，会一直订阅旧表单
onBeforeUnmount(() => {
  stopLinkage?.();
  stopLinkage = null;
});
// 已应用初始值标记（避免 watch 循环）
const initialApplied = ref(false);
/**
 * 20261203-chenweihua：字段 → (String(选项值) → 选项原生值) 索引。
 *
 * <p>用途：修复「下拉/树形选择回填后显示原始值 5 而不是选项文字 病假」。
 * ElTreeSelect / ElSelect 按原始值在选项 Map 里查 label（键类型敏感），
 * 而历史数据里存的是数字 5、设计器选项值是字符串 "5"，查不到就退回显示原值。
 * 回填时用本索引把值对齐成选项定义的类型（数字/字符串），显示即可恢复。
 * 选项来源与设计器一致：顶层 options、props.options、props.data（树形递归 children）。</p>
 */
const optionValueIndex = ref<Record<string, Map<string, any>>>({});
/**
 * 20261203-chenweihua：渲染规则是否已加载完成（loadFormContent 成功）。
 *
 * <p>初始值（物理业务表数据）往往比规则更早到达：此时 optionValueIndex 还是空的，
 * 值对齐不生效 → 数字 5 与选项字符串 "5" 不匹配，下拉永远显示 5。
 * 回填前先等规则就绪，保证「对齐 + 写入」一次到位，也避免靠反复重写碰时机。</p>
 */
const ruleReady = ref(false);

// 加载 formContent（2 路来源：props → backend）
async function loadFormContent(): Promise<void> {
  loadingFlag.value = true;
  loadError.value = '';
  try {
    if (!props.formId) {
      throw new Error('formId 为空');
    }

    let nextRule: any[];
    let nextOption: Record<string, any>;

    // 路 1：props.rules + props.options 直接用（省后端调用）
    if (Array.isArray(props.rules) && props.rules.length > 0) {
      // 20261112-chenweihua：form-create 会把 $FN: 等函数字符串 new Function 复活执行，
      // 表单内容作者可对全部查看者投毒（审计 C1）——渲染前统一剥离
      nextRule = stripFormCreateFunctions(stripPasswordDefaults(props.rules));
      nextOption = stripFormCreateFunctions(buildOption(props.options));
    } else {
      // 路 2：后端 formContentView
      // 20261110-chenweihua：本项目的 request 是 createFlatRequest，返回的是 { data, error }，
      // 不是直接的业务数据。此前把整个扁平对象当成 formContentJson 用，typeof 永远不是 string，
      // 于是后端明明返回了 2KB 的表单 JSON，页面却一直提示「表单加载失败：formContent 为空」。
      //
      // 20261110-chenweihua：同时去掉原来的 sessionStorage 缓存（key=formId+version，TTL 5 分钟）。
      // 设计器保存是「同版本原地覆盖」，缓存命中时详情页 5 分钟内始终显示改之前的旧表单，
      // 用户会以为「设计器改了流程详情不跟着变」，只能等缓存过期或手动重新绑定表单。
      // 该接口实测 10~20ms，直接请求比维护一份过期缓存更可靠。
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

      nextRule = stripFormCreateFunctions(stripPasswordDefaults(parsedRule));
      nextOption = stripFormCreateFunctions(buildOption(parsedOptions));
    }

    // 20261201-chenweihua：后端取数不依赖插件，先发请求再等运行时安装，两者重叠；
    // 原顺序先 await 运行时再取数，详情页把两段耗时串行叠加。
    // 20261127-chenweihua：控件按需注册必须在赋值 rule 之前完成 —— form-create 是在
    // 渲染那一刻按 type 查组件，先渲染后注册不会补渲，字段会静默消失。
    await ensureFormRuntimeReady();
    // 20261215-chenweihua：自由布局表单先摊平栅格容器并按 layout 绝对定位（默认关闭，不影响存量表单）
    const useFree = nextOption?.[FREE_OPTION_KEY] === true;
    freeLayout.value = useFree;
    const free = useFree ? applyFreeLayout(nextRule) : null;
    const finalRule = free ? free.rules : nextRule;
    freeHeight.value = free ? free.height : 0;
    freeNested.value = free ? free.nested : [];
    await ensureRuntimeWidgets(finalRule);
    rule.value = finalRule;
    option.value = nextOption;
    // 20261203-chenweihua：渲染规则就绪后建索引，供回填时对齐选项值类型
    optionValueIndex.value = buildOptionValueIndex(finalRule);
  } catch (e: any) {
    console.error('[FormCreateRenderer] 加载 formContent 失败', e);
    loadError.value = e?.message || String(e);
  } finally {
    loadingFlag.value = false;
    // 20261203-chenweihua：成功/失败都立即唤醒等待回填的调用（事件驱动，无轮询延迟）。
    // 失败时索引为空、对齐降级为按原值回填，不会让回填白等 3 秒超时。
    markRuleReady();
  }
}

/**
 * 20261203-chenweihua：构建「字段 → (String(选项值) → 选项原生值)」索引。
 *
 * <p>选项项形态与设计器一致：{value,label}（select/radio/checkbox/cascader）、
 * {key,label}（transfer）、{id,label}（tree），树形选项递归 children。
 * 同一字段多种来源时以最先命中的为准（同一控件不会同时用多种形态）。</p>
 */
function buildOptionValueIndex(rules: any[] | undefined): Record<string, Map<string, any>> {
  const out: Record<string, Map<string, any>> = {};

  // 收集一组选项项（含树形子节点）到字段索引
  const addItems = (field: string, items: any[] | undefined): void => {
    if (!Array.isArray(items)) return;
    for (const o of items) {
      if (o && typeof o === 'object') {
        let raw;
        if ('value' in o) {
          raw = o.value;
        } else if ('key' in o) {
          raw = o.key;
        } else if ('id' in o) {
          raw = o.id;
        }
        if (raw !== undefined && raw !== null) {
          out[field] ||= new Map();
          const k = String(raw);
          // 值文本相同的重复项保留第一个，避免父节点被同名子节点覆盖
          if (!out[field].has(k)) out[field].set(k, raw);
        }
        addItems(field, o.children);
      }
    }
  };

  const walk = (list: any[] | undefined): void => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (item && typeof item === 'object') {
        const field = typeof item.field === 'string' ? item.field.trim() : '';
        if (field) {
          if (Array.isArray(item.options)) {
            addItems(field, item.options);
          } else if (Array.isArray(item.props?.options)) {
            addItems(field, item.props.options);
          } else if (Array.isArray(item.props?.data)) {
            addItems(field, item.props.data);
          }
        }
        // 分组 / 子表单内层字段（与 collectRuleLabels 同路径）
        walk(item.props?.rule);
        walk(item.rule);
        walk(item.children);
      }
    }
  };

  walk(rules);
  return out;
}

/** 等待规则就绪的唤醒回调（规则加载完成时立即唤醒，不再按固定间隔轮询，省掉可感知的延迟） */
let ruleReadyWaiters: (() => void)[] = [];

/**
 * 20261203-chenweihua：等待渲染规则就绪（最多 3 秒）。
 * 规则由 formContentView 异步拉取，初始值常先到；等到位后再对齐写入，
 * 下拉/树形选择才能一次显示中文选项。加载失败或超时则按原值继续，
 * 不阻塞表单展示（最坏情况退化成旧行为，不会卡死）。
 */
function waitRuleReady(maxMs = 3000): Promise<void> {
  if (ruleReady.value) return Promise.resolve();
  return new Promise<void>(resolve => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // 超时兜底：规则加载失败或超时时按原值继续，不阻塞表单展示
    const done = (): void => {
      if (timer !== undefined) clearTimeout(timer);
      resolve();
    };
    timer = setTimeout(() => {
      ruleReadyWaiters = ruleReadyWaiters.filter(fn => fn !== done);
      resolve();
    }, maxMs);
    ruleReadyWaiters.push(done);
  });
}

/** 20261203-chenweihua：规则就绪置位并立即唤醒所有等待者（事件驱动，代替轮询） */
function markRuleReady(): void {
  ruleReady.value = true;
  const waiters = ruleReadyWaiters;
  ruleReadyWaiters = [];
  waiters.forEach(fn => fn());
}

/**
 * 20261203-chenweihua：把回填值对齐成选项定义的原生值。
 * <p>例：库里存数字 5、选项值是字符串 "5" → 返回 "5"，ElSelect/ElTreeSelect
 * 才能按 key 查到 label 显示"病假"；选项里没有该值（自定义/已删除选项）保持原值。</p>
 */
function alignToOptionValue(field: string, val: any): any {
  const idx = optionValueIndex.value[field];
  if (!idx) return val;
  if (Array.isArray(val)) return val.map(x => alignToOptionValue(field, x));
  if (val === null || typeof val === 'object') return val;
  const hit = idx.get(String(val));
  return hit === undefined ? val : hit;
}

/**
 * 20261110-chenweihua：剔除密码类字段的「默认值」。
 * <p>
 * form-create 把规则里的 `rule.value` 当字段初始值。表单设计里曾给密码框配过默认值
 * （实测 form_id=2 的默认值与某高权限账号口令相同；具体值不在源码中记录，
 * 20261115 审计 B3 已按「该凭据视为已泄露」处理），于是流程表单的密码框被预填，
 * 暂存/提交时明文写进业务表。
 * 残留的历史数据需由 DBA 清理，对应账号必须轮换，不能只靠渲染层兜底。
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

/**
 * 20261215-chenweihua：自由布局表单的运行时变换。
 *
 * 变换本身放在 free-layout/layout.ts（设计器预览与流程详情共用同一套实现），
 * 这里只负责把结果接到本组件的状态上。
 */

// 应用初始值（物理业务表加载的数据）
/**
 * 20261203-chenweihua：防重入标记——回填要等规则就绪，期间 initialValues 若再次变化，
 * watch 会重复进来；重复 setValue 会让下拉重新解析选中项（视觉跳变），这里只放一次。
 */
let applyingValues = false;

async function applyInitialValues(values: Record<string, any>): Promise<void> {
  if (!values || Object.keys(values).length === 0) return;
  if (applyingValues) return;
  applyingValues = true;
  // 20261203-chenweihua：先等渲染规则就绪，再算对齐值。
  // 数据往往比规则先到（FormBody 的取数与 formContentView 各走一条请求），
  // 提前写入会用未对齐的原始值（数字 5），下拉就永远显示 5 而不是「病假」。
  await waitRuleReady();
  // 20261215-chenweihua：自由布局下「分组」被穿透摊平，物理表读回来的仍是 `{容器: {子字段}}`，
  // 先上提到顶层，摊平后的字段才收得到值（非自由布局时 freeNested 为空，原样返回）。
  const source = liftNestedValues(values, freeNested.value);
  // 20261203-chenweihua：过滤掉会破坏树形下拉显示的两类值（浏览器实测结论）：
  //   1. null/undefined —— setValue 的对象里带 null，elTreeSelect 刷新后显示原始值"4"
  //      而非选项文字"婚假"；null 表示"未填"，本来就不该覆盖字段
  //   2. 普通对象（PGobject 信封 {null,type,value} 等）—— 经 form-create setValue 写入
  //      macroField 时会连带破坏 elTreeSelect 的显示解析（单字段纯标量集合可恢复，
  //      含对象值的集合每次都失败）。这类对象值是历史脏数据的加载残留，macroField 对其
  //      本就显示为空（独立问题，另行处理），跳过无视觉回归。
  //   保留：字符串/数字/布尔/数组（checkbox、级联等合法多值）
  const effective: Record<string, any> = {};
  for (const [key, val] of Object.entries(source)) {
    const isPlainObject = typeof val === 'object' && !Array.isArray(val);
    if (val !== null && val !== undefined && !isPlainObject) {
      // 对齐选项值类型（数字 5 → 选项定义的字符串 "5"），下拉才能解析出中文
      effective[key] = alignToOptionValue(key, val);
    }
  }
  if (Object.keys(effective).length === 0) {
    applyingValues = false;
    return;
  }
  // 等 form-create 实例化完成 + 内部 formData 初始化（apiRef 由 v-model:api 回填）
  await nextTick();

  // 20261203-chenweihua：初始值只写一次（实例未就绪时快速轮询，就绪后写一次）。
  // 旧实现每 300ms 无条件重写同一份值、共 10 次，而 el-select / elTreeSelect 每次
  // setValue 都会重新解析选中项：选项数据未就绪时先显示原始值（5），就绪后才是
  // 选项文字（病假），重复写就表现为用户看到的「值一直换、最后才变中文」。
  // 值类型已在 alignToOptionValue 对齐到选项定义，写一次即可稳定解析，无需反复重写。
  // 轮询间隔取 50ms（原来 200ms）：api 通常在一两帧内就绪，等待越短显示越快。
  const applyOnce = (left: number): void => {
    if (apiRef.value) {
      try {
        // form-create 的 setValue 接受 field → value 的对象
        // 注意：field 名是 rule[i].field（不是 fieldName）
        apiRef.value.setValue(effective);
      } catch (e: any) {
        console.warn('[FormCreateRenderer] setValue 失败，尝试直接覆盖 formDataRef', e);
        // 兜底：直接覆盖 formDataRef，值不丢
        Object.assign(formDataRef.value, effective);
      }
      initialApplied.value = true;
      applyingValues = false;
      return;
    }
    // 实例还没就绪：50ms 后重试（最多约 2 秒）；始终不就绪则先落到 formDataRef，
    // <form-create> 渲染时会带上这份初始值
    if (left <= 0) {
      Object.assign(formDataRef.value, effective);
      initialApplied.value = true;
      applyingValues = false;
      return;
    }
    setTimeout(() => applyOnce(left - 1), 50);
  };
  applyOnce(apiRef.value ? 0 : 40);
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

/**
 * 20261127-chenweihua：递归收集 form-create 规则里的「字段名 → 中文标题」。
 *
 * <p>用途：流程操作日志里「表单字段变更」需要中文名。此前的标签只在
 * profile.formConfig.rules 里找，而多数实例的规则是运行时从后端
 * /admin/formDesign/formContentView 拉回来的（formConfig 里没有 rules），
 * 于是日志只能退化成裸字段名（如 Fa0qmsec28hrakc）。这里以**真正渲染用的 rule**为准，
 * 保证有中文标题就一定拿得到。</p>
 */
function collectRuleLabels(list: any[] | undefined, out: Record<string, string>): void {
  if (!Array.isArray(list)) return;
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const field = typeof item.field === 'string' ? item.field.trim() : '';
    const title = item.title || item.label;
    if (field && typeof title === 'string' && title.trim()) {
      out[field] = title.trim();
    }
    // 分组 / 子表单的字段挂在 props.rule、rule 或 children 下
    collectRuleLabels(item.props?.rule, out);
    collectRuleLabels(item.rule, out);
    collectRuleLabels(item.children, out);
  }
}

/**
 * 20261203-chenweihua：把一组选项项写入「选项值 → 选项文字」映射（树形选项递归展开）。
 *
 * <p>选项项形态：{value,label} 对象（select/radio/checkbox/cascader）、{label,key}
 * （transfer）、{label,id}（tree）、纯字符串/数字。树形选项的文字挂在 children 里，
 * 逐层展开后父节点与子节点都进映射，日志里选到哪层都能显示中文。</p>
 */
function fillOptionMap(items: any[] | undefined, map: Record<string, string>): void {
  if (!Array.isArray(items)) return;
  for (const o of items) {
    if (o && typeof o === 'object') {
      // 值键各控件不同：value 最常见，transfer 用 key、tree 用 id，按序取第一个存在的
      let raw;
      if ('value' in o) {
        raw = o.value;
      } else if ('key' in o) {
        raw = o.key;
      } else if ('id' in o) {
        raw = o.id;
      }
      const text = o.label ?? o.text ?? o.title;
      if (raw !== undefined && raw !== null && text !== undefined && text !== null) {
        map[String(raw)] = String(text);
      }
      fillOptionMap(o.children, map);
    } else if (typeof o === 'string' || typeof o === 'number') {
      // 纯字符串/数字选项：值与文字相同，映射成自身（保持统一处理口径）
      map[String(o)] = String(o);
    }
  }
}

/**
 * 20261203-chenweihua：递归收集下拉类规则的「字段名 → {选项值 → 选项文字}」映射。
 *
 * <p>用途：流程操作日志里下拉类字段此前记的是内部 value（数字/编码），用户看到 2/3
 * 而不是「产假/年补假」。选项清单有三种存放形态，逐一兼容：</p>
 * <ul>
 *   <li>rule 顶层 options —— select / radio / checkbox / cascader（设计器生成形态）；</li>
 *   <li>props.options —— 透传组件 props 形态；</li>
 *   <li>props.data —— elTreeSelect / tree / transfer 等树形、穿梭类控件。</li>
 * </ul>
 * <p>分组 / 子表单内层字段与 collectRuleLabels 同路径递归。</p>
 */
function collectRuleOptionMaps(list: any[] | undefined, out: Record<string, Record<string, string>>): void {
  if (!Array.isArray(list)) return;
  for (const item of list) {
    // 非 rule 对象直接跳过本层；递归入口自身会做空数组/非数组防御，兄弟项与内层不受影响
    if (item && typeof item === 'object') {
      const field = typeof item.field === 'string' ? item.field.trim() : '';
      // 三种选项来源依次尝试，第一个【非空】的生效（同一控件不会同时用多种形态）。
      // 20261203-chenweihua：elTreeSelect 等控件规则里 options 是空数组占位、
      // 真正的选项在 props.data——空数组命中后必须继续往下找，否则映射为空，
      // 操作日志只能显示原始数字值
      let opts: any[] = [];
      if (Array.isArray(item.options) && item.options.length) {
        opts = item.options;
      } else if (Array.isArray(item.props?.options) && item.props.options.length) {
        opts = item.props.options;
      } else if (Array.isArray(item.props?.data) && item.props.data.length) {
        opts = item.props.data;
      }
      if (field && opts.length) {
        out[field] ||= {};
        fillOptionMap(opts, out[field]);
      }
      // 分组 / 子表单的字段挂在 props.rule、rule 或 children 下（与 collectRuleLabels 同路径）
      collectRuleOptionMaps(item.props?.rule, out);
      collectRuleOptionMaps(item.rule, out);
      collectRuleOptionMaps(item.children, out);
    }
  }
}

// 暴露给父组件
defineExpose({
  /**
   * 获取当前表单数据。
   * 优先 api.formData（form-create 内部状态），fallback formDataRef。
   */
  getFormData(): Record<string, any> {
    if (apiRef.value && typeof apiRef.value.formData === 'object') {
      // 20261215-chenweihua：自由布局下分组被摊平，提交前把子字段值回嵌到容器 field 下，
      // 与栅格态提交结构保持一致（非自由布局时 freeNested 为空，原样返回）。
      return nestFormValues({ ...apiRef.value.formData }, freeNested.value);
    }
    return nestFormValues({ ...formDataRef.value }, freeNested.value);
  },
  /**
   * 20261127-chenweihua：取「字段名 → 中文标题」映射，供父组件写操作日志时把
   * 表单字段显示成中文名（FormBody.getFieldLabels 汇总后交给 detail.vue）。
   */
  getFieldLabels(): Record<string, string> {
    const out: Record<string, string> = {};
    collectRuleLabels(rule.value, out);
    return out;
  },
  /**
   * 20261203-chenweihua：取「字段名 → {选项值 → 选项文字}」映射，供父组件写操作日志时
   * 把下拉类字段的内部 value 转成中文选项文字（FormBody 汇总后交给 detail.vue）。
   */
  getFieldOptionMaps(): Record<string, Record<string, string>> {
    const out: Record<string, Record<string, string>> = {};
    collectRuleOptionMaps(rule.value, out);
    return out;
  },
  /**
   * 强制重新应用初始值（用于详情页加载物理表后调用）
   */
  applyInitialValues,
  /**
   * 强制重新加载 formContent（重新拉后端）
   */
  reload(): Promise<void> {
    return loadFormContent();
  }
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

      数据流（两种来源，按优先级）：
        1. props.rules + props.options（父组件 FormBody 已从 formConfig 注入，省一次后端调用）
        2. 后端 /admin/formDesign/formContentView?formId=X&version=Y（每次实时拉取）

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
    <FormCreate
      v-else-if="!freeLayout"
      v-model="formDataRef"
      v-model:api="apiRef"
      :rule="rule"
      :option="option"
      :disabled="readOnly"
    />
    <!-- 20261215-chenweihua：自由布局表单需要一层定位上下文；非自由布局走上面的原分支 -->
    <div v-else class="wf-formcreate-free" :style="{ height: `${freeHeight}px` }">
      <FormCreate v-model="formDataRef" v-model:api="apiRef" :rule="rule" :option="option" :disabled="readOnly" />
    </div>
  </div>
</template>

<style scoped>
.wf-formcreate-renderer {
  width: 100%;
}

/* 20261215-chenweihua：自由布局的定位上下文。字段的 form-item 已被写成 absolute，
   这里负责提供 relative 祖先与画布高度。 */
.wf-formcreate-free {
  position: relative;
  width: 100%;
  min-height: 240px;
}

.wf-formcreate-free :deep(.el-form),
.wf-formcreate-free :deep(.fc-form-row) {
  position: static;
  display: block;
  height: auto;
}

/* 20261215-chenweihua：标签与控件对齐（不分栅格 / 自由布局）。
   element-plus 默认是「label 贴顶 + 32px 行高、content 垂直居中」，控件比 32px 高时两者错开。
   只把 label 在交叉轴上居中；label 内部仍是 flex-start，多行标签照旧顶部对齐；
   顶部标签是 display:block，不受影响。挂在渲染器根上，两个分支都覆盖。 */
.wf-formcreate-renderer :deep(.el-form-item__label) {
  align-self: center;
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

/*
 * 20261112-chenweihua：深色主题（<html class="dark">）下表单渲染区适配。
 *
 * 根因分两层，这里只补第二层：
 *  1) el-input / el-select / el-checkbox / el-rate / el-date-picker / el-button 等控件的
 *     颜色全部取自 Element Plus 的 --el-* 变量，而全局此前只引了 element-plus/dist/index.css
 *     （只有 :root 亮色表），暗色表从未加载 → 深色下整片白底黑字。
 *     已在 src/plugins/deferredBootstrap.ts 补引 theme-chalk/dark/css-vars.css 统一解决
 *     （连 teleport 到 body 的下拉/日期面板一起生效），故此处不再逐个控件打补丁。
 *  2) @form-create/element-ui 运行时包里还内联了一小撮它自绘的类（分组卡片 _fc-group*、
 *     图片/文件选择框 _fc-frame / _fc-files），底色是写死的 #fff / #fafafa / #f0f0f0 / #eee，
 *     不吃 --el-* 变量，深色下仍然是白块，只能显式覆盖。
 *  下面这些 ._fc-* / .el-* 全是第三方类名（不是本仓自定的，别按本仓命名习惯重命名或当死代码删）。
 *
 * scoped 里写 html.dark .xxx 是合法的：Vue 只把 data-v-* 附加到最后一段复合选择器，
 * 编译结果形如 html.dark .wf-formcreate-renderer[data-v-*] ._fc-group-container，
 * 既压过第三方原规则（权重更高），又被限定在本组件渲染区内，不波及其他页面。
 * 切勿写成 :global(html.dark) —— 会被编译成裸 html.dark，把样式挂到 <html> 上。
*/

/* 分组/子表单（卡片态）：容器、标题栏、序号、标题文字、增删按钮、空态 */
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-container) {
  background: var(--surface-bg-color);
  border-color: var(--line-color);
}
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-header) {
  background: var(--fill-2);
  border-bottom-color: var(--line-color);
}
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-idx) {
  background: var(--fill-3);
  border-color: var(--line-color);
  color: var(--text-2);
}
/* 标题与空态写死的是半透明黑（#000000d9 / #00000073），深色下等于隐形，必须换成文字令牌 */
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-title) {
  color: var(--text-1);
}
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-empty) {
  color: var(--text-3);
}
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-btn),
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-add) {
  background: var(--fill-2);
  border-color: var(--line-color);
  color: var(--text-2);
}
/* hover 原写死近白 #f0f8ff；描边/图标沿用第三方品牌蓝（#1890ff/#409eff），深底上可读，不动 */
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-btn:hover),
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-add:hover) {
  background: var(--fill-3);
}
/* 分组（非卡片态）：虚线容器、悬浮操作条、序号圆牌 */
html.dark .wf-formcreate-renderer :deep(._fc-group-container) {
  border-color: var(--line-color);
}
html.dark .wf-formcreate-renderer :deep(._fc-group-handle) {
  background-color: var(--surface-bg-color);
  border-color: var(--line-color);
}
html.dark .wf-formcreate-renderer :deep(._fc-group-idx) {
  background: var(--fill-3);
  color: var(--text-1);
}
/* 卡片态的操作条第三方是透明底（排在非卡片态规则之后，避免被上面那条 html.dark 通用规则加出底色） */
html.dark .wf-formcreate-renderer :deep(._fc-group._fc-group-card ._fc-group-handle) {
  background-color: transparent;
  border: none;
}
/* 表单里的「标题」字段（运行时组件 FcTitle）：下划线写死浅灰 #eee，深色下是一条亮白线 */
html.dark .wf-formcreate-renderer :deep(._fc-title.h1),
html.dark .wf-formcreate-renderer :deep(._fc-title.h2) {
  border-bottom-color: var(--line-color);
}
/* 图片/文件选择框（frame）：缩略格与占位格原写死 #fff + #c0ccda 描边 */
html.dark .wf-formcreate-renderer :deep(._fc-frame ._fc-upload-btn),
html.dark .wf-formcreate-renderer :deep(._fc-files) {
  background: var(--surface-bg-color);
  border-color: var(--line-color);
}
</style>

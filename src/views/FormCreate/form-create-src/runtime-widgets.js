/**
 * 表单运行时控件注册表（按需加载）
 *
 * 依赖：设计器入口 form-create-src/index.js 用同一份 id 清单做静态注册（DEV 期比对防漂移）。
 * 被依赖：流程表单渲染器 FormCreateRenderer 在渲染前，按 rule 里实际出现的 type 注册控件。
 *
 * 为什么用动态 import 而不是静态 import 这一份表：
 *   流程详情页的关键路径只差这一步。静态 import 会把 umo 编辑器、tiptap 富文本、
 *   signature_pad 连同它们的依赖一起拖进详情页 chunk（实测多 200+ 个模块），
 *   而绝大多数表单只用到 el-* 控件与 MacroField。
 *
 * 约束：key 必须与设计器 addComponent 注册到共享 form-create 实例上的 id 完全一致，
 *      否则控件注册不上（表单里该字段会静默不渲染）。
 */
import formCreate from './utils/form';
// 20261215-chenweihua：自研高阶组件的按需加载表（只含动态 import，不拖重依赖进详情页 chunk）
import { EXTRA_WIDGET_LOADERS } from './extra/widgets';

/** type → 组件加载器 */
export const RUNTIME_WIDGET_LOADERS = {
  // 20261127-chenweihua：富文本/Umo 的注册 id 与 rule 里保存的 type 不一致
  // （rule/umoEditor.js 存的是 umoEditor，rule/richTextEditor.js 存的是 richTextEditor），
  // 只按 Fc* 注册的话这两种字段在运行时与设计器画布都解析不到组件。两种 id 都注册。
  FcEditor: () => import('../component/FcUmoEditor.vue'),
  FcUmoEditor: () => import('../component/FcUmoEditor.vue'),
  umoEditor: () => import('../component/FcUmoEditor.vue'),
  FcRichTextEditor: () => import('../component/FcRichTextEditor.vue'),
  richTextEditor: () => import('../component/FcRichTextEditor.vue'),
  FcTitle: () => import('./components/FcTitle.vue'),
  SignaturePad: () => import('./components/SignaturePad.vue'),
  MacroField: () => import('./components/MacroField.vue'),
  TableForm: () => import('./components/tableForm/TableForm.vue'),
  FcTable: () => import('./components/table/Table.vue'),
  ...EXTRA_WIDGET_LOADERS
};

/** 已注册过的 type，避免重复挂载（form-create 的 component 注册是覆盖式，但仍没必要重复加载） */
const registered = new Set();

/**
 * 小写 → 注册 id 的索引。
 * form-create 的 component(id, comp) 会同时按 id 和「首字母小写」两个键存放，
 * 而设计器保存下来的 rule.type 是小写开头或全小写（macroField / signaturePad …），
 * 所以这里按小写比对，避免因大小写不一致而漏注册。
 */
const WIDGET_BY_LOWER = Object.fromEntries(
  Object.keys(RUNTIME_WIDGET_LOADERS).map(type => [type.toLowerCase(), type])
);

/**
 * 收集 rule 里出现的控件 type。
 *
 * 不能只看顶层：子表 / 分组的内层字段可能挂在 children、rule、props 等不同位置
 * （各控件自己决定），漏扫就会漏注册 —— 表现为该字段静默不渲染。
 * 因此对整棵 rule 对象图做一次有深度上限的遍历，凡是有 type 字符串就收集。
 * 上限 8 层：极端嵌套（表内表内表）之外都能覆盖，且避免扫描失控。
 */
function collectTypes(node, out = new Set(), depth = 0) {
  if (depth > 8 || !node || typeof node !== 'object') {
    return out;
  }
  if (Array.isArray(node)) {
    node.forEach(item => collectTypes(item, out, depth + 1));
    return out;
  }
  if (typeof node.type === 'string') {
    out.add(node.type.toLowerCase());
  }
  Object.values(node).forEach(value => {
    if (value && typeof value === 'object') {
      collectTypes(value, out, depth + 1);
    }
  });
  return out;
}

/**
 * 按 rule 里实际用到的控件注册运行时组件。
 *
 * 只注册用得到的：注册即下载，注册全部等于把 8 个控件的依赖全拖进详情页。
 * 注册位置与设计器一致（共享的 form-create 实例），因此设计器预览与流程表单行为相同。
 *
 * @param rules form-create 规则数组
 */
export async function ensureRuntimeWidgets(rules) {
  const types = collectTypes(rules);
  const tasks = [];
  Object.entries(WIDGET_BY_LOWER).forEach(([lower, type]) => {
    if (!types.has(lower) || registered.has(type)) {
      return;
    }
    tasks.push(
      RUNTIME_WIDGET_LOADERS[type]()
        .then(mod => {
          formCreate.component(type, mod.default);
          registered.add(type);
        })
        .catch(e => {
          console.error(`[runtime-widgets] 控件 ${type} 加载失败，该字段将无法渲染:`, e);
        })
    );
  });
  await Promise.all(tasks);
}

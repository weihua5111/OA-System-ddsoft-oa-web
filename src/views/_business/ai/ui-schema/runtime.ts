/**
 * UI Schema 契约运行时（纯逻辑）。20261224：与后端 UiSchemaActionService 保持同一套安全边界：
 *   - 组件白名单：page/section/card/stat/table/form/input/select/button/text/tabs/chart
 *   - 属性白名单：仅放行渲染器实际消费的字段（component/title/label/value/...），
 *     href、src、style、on* 事件、html、innerHTML、srcDoc、srcdoc、iframe 等一律拒绝；
 *   - 动作白名单：agent.task.create/knowledge.search/.../none
 *   - 递归扫描嵌套字符串（含 items/payload/options/rows/data），禁止
 *     <script / javascript: / onerror= / onload= / data:text/html / vbscript: / <iframe / http(s):// 等
 * 任一校验失败或视图缺失/未发布/无权限，一律降级到契约 fallback，不渲染未知组件。
 */
import type { UiSchemaNode, UiSchemaView } from '@/types/api/ui-schema';
import { UI_SCHEMA_ACTIONS, UI_SCHEMA_COMPONENTS } from '@/types/api/ui-schema';
import parityDoc from '../ui-parity/ui-schema-parity.json';

export interface UiSchemaContract {
  uiSchemaId: string;
  featureId: string;
  mode: string;
  uiComponents: string[];
  actions: string[];
  renderer?: string;
  /** 后端契约原始声明（只读保留，可能指向前端不存在的路径/组件） */
  declaredFallbackClassicRoute: string;
  declaredFallbackComponent: string;
  /** 前端解析后的真实降级目标：必须在 router.getRoutes() 与 src/views 实际文件中命中，否则为 null */
  fallbackClassicRoute: string | null;
  classicRouteExistsInRouter: boolean;
  classicRouteSource: 'backend-declared' | 'frontend-equivalent' | 'none';
  fallbackComponent: string | null;
  fallbackComponentExists: boolean;
  fallbackComponentSource: 'backend-declared' | 'frontend-equivalent' | 'none';
  fallbackSource: 'backend-declared' | 'frontend-equivalent' | 'none';
  fallbackStatus: 'ready' | 'missing';
  disposition: string;
}

export interface UiSchemaIssue {
  path: string;
  message: string;
}

export interface UiSchemaResolution {
  uiSchemaId: string;
  contract: UiSchemaContract | null;
  source: 'persisted' | 'fallback';
  schema: UiSchemaNode | null;
  viewId: string | number | null;
  viewName: string;
  fallbackRoute: string | null;
  fallbackComponent: string | null;
  fallbackComponentExists: boolean;
  reason: string;
}

const CONTRACTS: UiSchemaContract[] = ((parityDoc as { items?: UiSchemaContract[] }).items || []).map(item => ({
  ...item,
  uiComponents: Array.isArray(item.uiComponents) ? item.uiComponents : [],
  actions: Array.isArray(item.actions) ? item.actions : []
}));

const COMPONENT_SET = new Set<string>(UI_SCHEMA_COMPONENTS);
const ACTION_SET = new Set<string>(UI_SCHEMA_ACTIONS);

/** 渲染器可消费的节点属性白名单；白名单外的一律视为非法 schema（降级到 fallback） */
const ALLOWED_KEYS = new Set([
  'component',
  'title',
  'label',
  'value',
  'text',
  'name',
  'placeholder',
  'action',
  'payload',
  'fallbackRoute',
  'children',
  'items',
  'options',
  'columns',
  'rows',
  'data',
  'id',
  'key',
  'description',
  'disabled',
  'required',
  'width',
  'height',
  'span'
]);

const FORBIDDEN_KEYS = new Set([
  'html',
  'innerHTML',
  'dangerouslySetInnerHTML',
  'srcDoc',
  'srcdoc',
  'iframe',
  'href',
  'src',
  'srcset',
  'formaction',
  'xlink:href',
  'style',
  'background',
  'target',
  'sandbox',
  'allow'
]);

const DANGEROUS =
  /(<script|<iframe|<object|<embed|<svg|<math|javascript:|vbscript:|data:text\/html|data:image\/svg\+xml|on[a-z]+\s*=|https?:\/\/|file:\/\/|(?:^|[\s"'(=])\/\/[a-z0-9.-]+\.[a-z]{2,})/i;

const ITEM_ALLOWED_KEYS = new Set(['component', 'title', 'children', 'name', 'key']);

export function getUiSchemaContract(uiSchemaId: string): UiSchemaContract | null {
  return CONTRACTS.find(item => item.uiSchemaId === uiSchemaId) || null;
}

export function listUiSchemaContracts(): UiSchemaContract[] {
  return CONTRACTS;
}

export function isAllowedComponent(component: string): boolean {
  return COMPONENT_SET.has(component);
}

export function isAllowedAction(action: string): boolean {
  return ACTION_SET.has(action);
}

function isForbiddenKey(key: string): boolean {
  return key.startsWith('on') || key.startsWith('v-') || key.includes(':') || FORBIDDEN_KEYS.has(key);
}

/** 递归扫描非节点数据（payload/options/rows/data 等）：禁止字段 + 危险字符串 */
function scanData(value: unknown, path: string, issues: UiSchemaIssue[]): void {
  if (typeof value === 'string') {
    if (DANGEROUS.test(value)) issues.push({ path, message: '包含危险内容或外部链接' });
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanData(item, `${path}[${index}]`, issues));
    return;
  }
  if (value && typeof value === 'object') {
    Object.entries(value as Record<string, unknown>).forEach(([key, nested]) => {
      if (isForbiddenKey(key)) {
        issues.push({ path: `${path}.${key}`, message: '包含禁止字段' });
        return;
      }
      scanData(nested, `${path}.${key}`, issues);
    });
  }
}

function visitItem(item: unknown, path: string, issues: UiSchemaIssue[]): void {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    issues.push({ path, message: 'items 项必须是对象' });
    return;
  }
  const record = item as Record<string, unknown>;
  if (typeof record.component === 'string' && !COMPONENT_SET.has(record.component)) {
    issues.push({ path: `${path}.component`, message: `未知组件类型「${record.component}」不在白名单内` });
  }
  Object.entries(record).forEach(([key, value]) => {
    if (isForbiddenKey(key)) {
      issues.push({ path: `${path}.${key}`, message: '包含禁止字段' });
      return;
    }
    if (!ITEM_ALLOWED_KEYS.has(key)) {
      issues.push({ path: `${path}.${key}`, message: '属性不在白名单内' });
      return;
    }
    if (key !== 'children') scanData(value, `${path}.${key}`, issues);
  });
  if (Array.isArray(record.children)) {
    record.children.forEach((child, index) => visitNode(child, `${path}.children[${index}]`, issues));
  }
}

function visitNode(node: unknown, path: string, issues: UiSchemaIssue[]): void {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    issues.push({ path, message: '节点必须是对象' });
    return;
  }
  const record = node as Record<string, unknown>;
  const component = typeof record.component === 'string' ? record.component : '';
  if (!COMPONENT_SET.has(component)) {
    issues.push({ path, message: `未知组件类型「${component || '空'}」不在白名单内` });
  }
  Object.entries(record).forEach(([key, value]) => {
    if (isForbiddenKey(key)) {
      issues.push({ path: `${path}.${key}`, message: '包含禁止字段' });
      return;
    }
    if (!ALLOWED_KEYS.has(key)) {
      issues.push({ path: `${path}.${key}`, message: '属性不在白名单内' });
      return;
    }
    if (key === 'action' && typeof value === 'string' && !ACTION_SET.has(value)) {
      issues.push({ path: `${path}.action`, message: `动作「${value}」不在白名单内` });
      return;
    }
    if (key === 'children' || key === 'items' || key === 'component') return;
    scanData(value, `${path}.${key}`, issues);
  });
  if (component === 'page' && !Array.isArray(record.children)) {
    issues.push({ path, message: 'page 节点缺少 children 数组' });
  }
  if (Array.isArray(record.children)) {
    record.children.forEach((child, index) => visitNode(child, `${path}.children[${index}]`, issues));
  }
  if (Array.isArray(record.items)) {
    record.items.forEach((item, index) => visitItem(item, `${path}.items[${index}]`, issues));
  }
}

export function validateUiSchemaNode(schema: unknown): { ok: boolean; issues: UiSchemaIssue[] } {
  const issues: UiSchemaIssue[] = [];
  visitNode(schema, 'root', issues);
  return { ok: issues.length === 0, issues };
}

function verifiedFallbackRoute(contract: UiSchemaContract | null): string | null {
  if (!contract) return null;
  if (!contract.fallbackClassicRoute || !contract.classicRouteExistsInRouter) return null;
  return contract.fallbackClassicRoute;
}

function verifiedFallbackComponent(contract: UiSchemaContract | null): string | null {
  if (!contract) return null;
  if (!contract.fallbackComponent || !contract.fallbackComponentExists) return null;
  return contract.fallbackComponent;
}

export function buildFallbackResolution(uiSchemaId: string, reason: string): UiSchemaResolution {
  const contract = getUiSchemaContract(uiSchemaId);
  return {
    uiSchemaId,
    contract,
    source: 'fallback',
    schema: null,
    viewId: null,
    viewName: '',
    fallbackRoute: verifiedFallbackRoute(contract),
    fallbackComponent: verifiedFallbackComponent(contract),
    fallbackComponentExists: Boolean(contract?.fallbackComponentExists),
    reason
  };
}

/** 从 /ui-schema/views 返回中按 uiSchemaId（视图 name）解析；仅接受 PUBLISHED 且通过白名单校验的视图 */
export function resolveUiSchemaFromViews(uiSchemaId: string, views: UiSchemaView[]): UiSchemaResolution {
  const contract = getUiSchemaContract(uiSchemaId);
  const matched = (views || []).filter(view => view?.name === uiSchemaId);
  const published = matched.find(view => String(view.status || '').toUpperCase() === 'PUBLISHED');
  if (!published) {
    let reason = `契约「${uiSchemaId}」未在前端对照表登记且未找到持久化视图`;
    if (matched.length) {
      reason = `仅存在未发布视图（状态 ${matched[0].status || '未知'}），已降级到 fallback`;
    } else if (contract) {
      reason = `未找到名称为「${uiSchemaId}」的已发布 UI Schema 视图`;
    }
    return buildFallbackResolution(uiSchemaId, reason);
  }
  const validation = validateUiSchemaNode(published.schema);
  if (!validation.ok) {
    const first = validation.issues[0];
    return buildFallbackResolution(
      uiSchemaId,
      `视图 schema 校验未通过（${first?.path || 'root'}: ${first?.message || '非法 schema'}），已降级到 fallback`
    );
  }
  return {
    uiSchemaId,
    contract,
    source: 'persisted',
    schema: published.schema as UiSchemaNode,
    viewId: published.viewId,
    viewName: published.name,
    // 优先使用前端核对过的真实经典路由；无则保留持久化视图声明（仍由 navigate 守卫校验白名单/权限）
    fallbackRoute: verifiedFallbackRoute(contract) || published.fallbackRoute || null,
    fallbackComponent: verifiedFallbackComponent(contract),
    fallbackComponentExists: Boolean(contract?.fallbackComponentExists),
    reason: ''
  };
}

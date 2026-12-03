/**
 * 列表筛选条自动折叠（20261130）
 *
 * 背景：docs/20261108-可折叠搜索筛选条实现指南.md 要求列表页搜索默认收起。
 * crms 里筛选条有「共享 FilterBar 组件」和「页面内联 div」两种写法，逐个页面改容易漏。
 * 这里在外壳层统一给命中的筛选行加展开按钮 + 默认收起，新增页面自动生效。
 *
 * 只改展示状态：收起只是隐藏节点，不清空已选条件；条件仍生效时给按钮画主色提示点。
 */
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue';
import type { Ref } from 'vue';
import { useRoute } from 'vue-router';

/** 共享筛选条的行节点 + 页面内联筛选行（有 flex/gap 且内含输入框） */
const ROW_SELECTOR = '.crm-filter-row, .crm-filter-bar__line, .crm-search-bar, .crm-list-filter';
const MARK_ATTR = 'data-crm-filter-auto';

const FILTER_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';
const CHEVRON_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

function looksLikeFilterRow(el: HTMLElement): boolean {
  if (el.querySelector('.n-data-table, table')) return false;
  const controls = el.querySelectorAll<HTMLElement>('input, textarea, [role="combobox"], button');
  if (controls.length < 2) return false;
  // 必须是「搜索/筛选」行：要么类名带 filter/search，要么有搜索语义的输入框。
  // 只含「添加/导入/导出」按钮的工具栏不会被误折叠。
  if (/filter|search/i.test(el.className)) return true;
  return Array.from(el.querySelectorAll<HTMLInputElement>('input, textarea')).some(input => {
    const hint = `${input.placeholder || ''} ${input.getAttribute('aria-label') || ''}`;
    return /搜索|筛选|名称|编号|关键词|title|keyword/i.test(hint);
  });
}

const SEARCH_INPUT_HINT = /搜索|筛选|名称|编号|关键词|title|keyword/i;
const SEARCH_ACTION_TEXT = /查询|重置|搜索|筛选/;

/** 输入框是否属于「搜索框」，用来区分筛选条件与工具栏动作 */
function isSearchInput(input: HTMLInputElement | HTMLTextAreaElement): boolean {
  const hint = `${input.placeholder || ''} ${input.getAttribute('aria-label') || ''}`;
  return SEARCH_INPUT_HINT.test(hint);
}

/**
 * 只把「搜索条件」标记为折叠项：
 * - 关键词输入框：第一个常驻显示，其余算筛选条件
 * - 下拉选择、日期区间、查询/重置按钮：算筛选条件
 * - 新建 / 导入 / 导出 / 批量操作等按钮：不标记，收起时照常显示
 */
function classifyChildren(row: HTMLElement): void {
  let keywordKept = false;
  Array.from(row.children).forEach(child => {
    const inputs = Array.from(child.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'));
    const hasSearchInput = inputs.some(isSearchInput);
    if (!keywordKept && hasSearchInput) {
      child.classList.add('crm-filter-auto-keep');
      keywordKept = true;
      return;
    }
    const hasSelect = Boolean(child.querySelector('[role="combobox"], .n-base-selection'));
    const isSearchAction = Boolean(child.querySelector('button')) && SEARCH_ACTION_TEXT.test(child.textContent || '');
    if (hasSearchInput || hasSelect || isSearchAction) {
      child.classList.add('crm-filter-auto-foldable');
    }
  });
}

function hiddenControlsHaveValue(row: HTMLElement): boolean {
  const controls = Array.from(row.querySelectorAll<HTMLElement>('input, textarea, [role="combobox"]'));
  return controls.some(control => {
    // 只看真正被折叠起来的条件；常驻的关键词框不需要提示
    if (!control.closest('.crm-filter-auto-foldable')) return false;
    const input = control as HTMLInputElement;
    if (typeof input.value === 'string' && input.value.trim()) return true;
    // Naive 的 Select 用 placeholder 文案表示空值
    const text = (control.textContent || '').trim();
    return Boolean(text) && !/全部|请选择|搜索|筛选/.test(text);
  });
}

function decorate(row: HTMLElement): void {
  if (row.hasAttribute(MARK_ATTR)) return;
  // 已有自己的折叠控件（如客户筛选条 collapsible 模式）不再重复加按钮
  if (row.querySelector('.crm-filter-bar__toggle, .crm-filter-auto-toggle')) return;

  classifyChildren(row);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'crm-filter-auto-toggle';
  button.setAttribute('aria-label', '展开筛选');
  button.setAttribute('title', '展开筛选');
  button.setAttribute('aria-expanded', 'false');
  // 只拼模块级 SVG 字面量（FILTER_SVG / CHEVRON_SVG），不含任何用户或后端数据；
  // 若日后要往里塞动态文案，需改成 createElement + textContent，别复用这行 innerHTML。
  button.innerHTML = `${FILTER_SVG}<span class="crm-filter-auto-chevron">${CHEVRON_SVG}</span>`;

  const syncDot = () => {
    button.classList.toggle(
      'is-active',
      row.classList.contains('crm-filter-auto-collapsed') && hiddenControlsHaveValue(row)
    );
  };

  button.addEventListener('click', () => {
    const collapsed = row.classList.toggle('crm-filter-auto-collapsed');
    button.classList.toggle('is-open', !collapsed);
    button.setAttribute('aria-expanded', String(!collapsed));
    button.setAttribute('aria-label', collapsed ? '展开筛选' : '收起筛选');
    button.setAttribute('title', collapsed ? '展开筛选' : '收起筛选');
    syncDot();
  });
  row.addEventListener('input', syncDot, true);
  row.addEventListener('change', syncDot, true);

  row.insertBefore(button, row.firstChild);
  row.classList.add('crm-filter-auto-collapsed');
  row.setAttribute(MARK_ATTR, 'done');
}

/** 页面内联筛选行没有统一类名：在内容区里按结构补抓一次 */
function decorateInlineRows(root: HTMLElement): void {
  const rows = Array.from(root.querySelectorAll<HTMLElement>('div[class*="flex"][class*="gap"]'));
  rows.forEach(row => {
    if (row.hasAttribute(MARK_ATTR) || row.closest(`[${MARK_ATTR}]`)) return;
    if (!looksLikeFilterRow(row)) return;
    decorate(row);
  });
}

export function useAutoCollapsibleFilters(contentEl: Ref<HTMLElement | null>): void {
  const route = useRoute();
  let observer: MutationObserver | null = null;
  let frame = 0;

  function scan(): void {
    const root = contentEl.value;
    if (!root) return;
    Array.from(root.querySelectorAll<HTMLElement>(ROW_SELECTOR)).forEach(row => {
      if (row.hasAttribute(MARK_ATTR) || row.closest(`[${MARK_ATTR}]`)) return;
      decorate(row);
    });
    decorateInlineRows(root);
  }

  function schedule(): void {
    if (frame) return;
    frame = window.requestAnimationFrame(() => {
      frame = 0;
      scan();
    });
  }

  onMounted(() => {
    const root = contentEl.value;
    if (!root) return;
    scan();
    observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true });
  });

  watch(
    () => route.path,
    () => nextTick(schedule)
  );

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
    if (frame) window.cancelAnimationFrame(frame);
  });
}

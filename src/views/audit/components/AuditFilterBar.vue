<script lang="ts">
import { Comment, Fragment, Text, defineComponent, h, isVNode, ref, type VNode } from 'vue'
import {
  NButton,
  NCascader,
  NCheckbox,
  NDatePicker,
  NInput,
  NInputNumber,
  NPopconfirm,
  NRadioGroup,
  NSelect,
  NSwitch,
  NTreeSelect
} from 'naive-ui'

/*
 * 20261227-chenweihua：审计子系统可折叠筛选条（参考 docs/20261108-可折叠搜索筛选条实现指南.md）
 * 所有 /audit 页面原本的 <div class="filters"> 统一替换为本组件，根节点仍保留 filters 类名，
 * 页面原有 .filters 布局样式继续生效，只新增折叠/展开逻辑：
 * 1. 默认收起，仅保留关键词输入框（优先 NInput，其次首个筛选控件）与展开按钮；
 * 2. 条件 ≥ 2 个即启用折叠（20261227 按用户要求：/audit 所有查询区统一收起），仅 1 个控件保持平铺；
 * 3. 收起时把其余条件移出渲染树但不清值（值保存在页面的 query 中），再展开可继续使用；
 * 4. 收起态下若隐藏条件仍在生效，展开按钮上显示主题色小圆点提示。
 */
const CONTROL_TYPES = new Set<unknown>([
  NInput,
  NSelect,
  NDatePicker,
  NInputNumber,
  NCheckbox,
  NSwitch,
  NRadioGroup,
  NCascader,
  NTreeSelect
])
// 动作类组件/标签：不参与筛选控件计数，也不参与“条件是否生效”的判断
const ACTION_TYPES = new Set<unknown>([NButton, NPopconfirm, 'button'])

interface UnitInfo {
  hasControl: boolean
  hasInput: boolean
  active: boolean
  action: boolean
}

/** 取 VNode 的子节点：元素/组件直接子节点，或容器组件默认插槽 */
function childrenOf(vnode: VNode): VNode[] | null {
  const children = vnode.children
  if (Array.isArray(children)) return children as VNode[]
  if (children && typeof children === 'object') {
    const def = (children as { default?: unknown }).default
    if (typeof def === 'function') {
      try {
        const res = (def as () => unknown)()
        return Array.isArray(res) ? (res as VNode[]) : res ? [res as VNode] : []
      } catch {
        return null
      }
    }
  }
  return null
}

/** 判断筛选值是否处于“生效”状态：空值 / null / undefined / false / 空数组 视为未筛选 */
function isActiveValue(value: unknown): boolean {
  if (value === null || value === undefined || value === false || value === '') return false
  if (Array.isArray(value)) return value.some(item => isActiveValue(item))
  if (typeof value === 'string') return value.trim() !== ''
  if (typeof value === 'number') return true
  if (typeof value === 'boolean') return value
  return false
}

/** 递归识别一个顶层单元内是否包含筛选控件、关键词输入框、生效中的条件值 */
function inspectUnit(vnode: unknown, info: UnitInfo): void {
  if (!isVNode(vnode)) return
  const type = vnode.type
  if (type === Comment || type === Text) return
  if (ACTION_TYPES.has(type)) {
    info.action = true
    return
  }
  if (CONTROL_TYPES.has(type)) {
    info.hasControl = true
    if (type === NInput) info.hasInput = true
    const props = (vnode.props || {}) as Record<string, unknown>
    if (isActiveValue(props.value) || isActiveValue(props.checked)) info.active = true
    return
  }
  const children = childrenOf(vnode)
  if (children) for (const child of children) inspectUnit(child, info)
}

/** 拆分筛选条顶层单元（过滤纯注释与空白文本） */
function splitUnits(children: VNode[]): VNode[] {
  const units: VNode[] = []
  const push = (node: VNode) => {
    if (node.type === Comment) return
    if (node.type === Text && !String(node.children ?? '').trim()) return
    if (node.type === Fragment && Array.isArray(node.children)) {
      for (const child of node.children as VNode[]) {
        if (isVNode(child)) push(child)
      }
      return
    }
    units.push(node)
  }
  for (const child of children) {
    if (isVNode(child)) push(child)
  }
  return units
}

/** 生成 14px 线性图标（筛选漏斗 / 下拉箭头），不依赖图标库 */
function icon(path: string, cls?: string): VNode {
  return h(
    'svg',
    {
      class: cls,
      viewBox: '0 0 24 24',
      width: 14,
      height: 14,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    },
    [h('path', { d: path })]
  )
}

export default defineComponent({
  name: 'AuditFilterBar',
  setup(_, { slots }) {
    // 折叠区是否展开，默认收起
    const open = ref(false)

    return () => {
      const raw = slots.default?.() ?? []
      const children = raw.filter((n): n is VNode => isVNode(n))
      const rootAttrs = { class: ['filters', 'af-bar'] }

      const units = splitUnits(children)
      const infos = units.map(unit => {
        const info: UnitInfo = { hasControl: false, hasInput: false, active: false, action: false }
        inspectUnit(unit, info)
        return info
      })
      // 主控件：优先关键词输入框 NInput，其次首个筛选控件
      let primaryIdx = infos.findIndex(info => info.hasInput)
      if (primaryIdx < 0) primaryIdx = infos.findIndex(info => info.hasControl)
      const controlCount = infos.filter(info => info.hasControl).length

      // 仅 1 个控件或无可保留的主控件：保持平铺，不加折叠层
      if (primaryIdx < 0 || controlCount < 2) {
        return h('div', rootAttrs, children)
      }

      const isOpen = open.value
      const rest = units.filter((_, idx) => idx !== primaryIdx)
      // 收起态下提示点：只看隐藏的条件单元，不含主控件与按钮
      const active = infos.some((info, idx) => idx !== primaryIdx && info.hasControl && info.active)

      const toggle = h(
        'button',
        {
          type: 'button',
          class: ['af-toggle', { 'is-open': isOpen, 'is-active': !isOpen && active }],
          'aria-expanded': isOpen ? 'true' : 'false',
          'aria-label': isOpen ? '收起筛选' : '展开筛选',
          title: isOpen ? '收起筛选' : '展开筛选',
          onClick: () => {
            open.value = !open.value
          }
        },
        [icon('M3 4h18l-7 8v6l-4 2v-8L3 4z'), icon('M6 9l6 6 6-6', 'af-arrow')]
      )

      return h('div', rootAttrs, [units[primaryIdx], toggle, ...(isOpen ? rest : [])])
    }
  }
})
</script>

<style scoped>
/*
 * 20261227-chenweihua：根节点兜底布局。
 * 用 :where 把特异性降到 0，页面自己的 .filters / .head-filters / .toolbar 等布局样式仍可覆盖；
 * 原先没有 .filters 样式的页面（面板内筛选条、页头少量条件）也能正常横排。
 */
:where(.af-bar) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 0;
}
/* 20261227-chenweihua：展开/收起按钮与审计页 small 尺寸控件（30px 高 / 6px 圆角）对齐 */
.af-toggle {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 2px;
  height: 30px;
  padding: 0 8px;
  color: var(--pv-text-2);
  cursor: pointer;
  background-color: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: 6px;
  box-sizing: border-box;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;
}
/* hover 只变图标色与描边，不给底色，避免收起按钮移位后 hover 底色残留（见指南踩坑清单第 2 条） */
.af-toggle:hover {
  color: var(--pv-primary);
  border-color: rgb(var(--primary-color) / 0.35);
}
.af-toggle:focus-visible {
  outline: 1px solid var(--pv-primary);
  outline-offset: -1px;
}
.af-toggle.is-open {
  color: var(--pv-primary);
}
.af-toggle .af-arrow {
  transition: transform 0.15s ease;
}
.af-toggle.is-open .af-arrow {
  transform: rotate(180deg);
}
/* 收起后仍有条件生效时，在按钮上画主色小圆点 */
.af-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: var(--pv-primary);
  border-radius: 50%;
}
</style>

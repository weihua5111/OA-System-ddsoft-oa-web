/**
 * 超级表单实例页的跨页一次性标记
 *
 * 20261108-chenweihua：实例详情页空态里的「新建实例」按钮，
 * 需要让实例列表页自动打开「新建实例」抽屉。
 *
 * <p>
 * 为什么用 sessionStorage 而不是 URL 参数（?action=create）：
 * 用 URL 参数时，列表页为了避免刷新重复弹抽屉会 router.replace 掉该参数，
 * 而 replace 会让路由重新解析、页面组件被重建，抽屉的 drawerVisible 随之归零 ——
 * 刚打开的抽屉被立刻关掉（实测：地址栏参数没了，抽屉也没出现）。
 * sessionStorage 传标记：不改 URL、不重建组件，抽屉稳稳开着。
 *
 * <p>
 * 标记在读取后立即清除，避免用户手动刷新列表页时又弹一次抽屉。
 */
export const PENDING_CREATE_KEY = 'super-form-instance:pending-create';

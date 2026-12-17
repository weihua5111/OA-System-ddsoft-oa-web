import { ref } from 'vue';

/**
 * 离线图标包的「注册版本号」。
 *
 * 为什么需要它：@iconify/vue 的 addCollection() 只是把数据写进内部 storage，
 * **不会唤醒已经渲染过空白的 <Icon> 组件**（addIconSet 不触发 loadedNewIcons）——
 * 也就是说，后注册的图标对已经挂载的组件是「看不见」的。
 *
 * 20261214 把图标包拆成「核心包（启动同步注册）+ 候选包（按需异步注册）」之后，
 * 候选包注册完成时页面上可能已经有渲染成空白的图标（典型场景：菜单图标是用户在
 * 图标选择器里挑的，名字只存在于候选清单）。这里提供一个全局版本号，
 * svg-icon.vue 用它给 <Icon> 加 :key，版本号一变就整体重挂载，重新从 storage 取数。
 */
export const iconifyBundleVersion = ref(0);

/** 有新的图标集合注册完成：通知所有 SvgIcon 重新渲染 */
export function bumpIconifyBundleVersion(): void {
  iconifyBundleVersion.value += 1;
}

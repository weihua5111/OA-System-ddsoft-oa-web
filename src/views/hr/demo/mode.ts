// 20261115-chenweihua：人事演示开关（决策 D7）。关闭后数据层改走 /hr/* 后台。
// 20261117-chenweihua：B4-T5 生产落地裁决——生产默认后台态（无键=后台真实数据），演示 opt-in：
// 仅 localStorage 显式 'on' 才开启演示种子；切换 UX 不变（setDemoMode 读写同一键）。
// 依赖：vue。被依赖：demo/source、hr-page、hr-demo-switch。
// 约束：持久化 localStorage；关闭后不静默回退假数据（规范 §1.2）。
import { ref } from 'vue';

const KEY = 'hr-demo-mode';
export const demoMode = ref(localStorage.getItem(KEY) === 'on');
export const backendReady = ref(false);

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}

// 演示态角色切换：验收权限矩阵用（E2E-03）；后台态以真实登录态为准，此值不参与鉴权。
export type DemoRole = 'hrAdmin' | 'deptManager' | 'employee';
const ROLE_KEY = 'hr-demo-role';
const savedRole = localStorage.getItem(ROLE_KEY) as DemoRole | null;
export const demoRole = ref<DemoRole>(savedRole ?? 'hrAdmin');
export function setDemoRole(r: DemoRole): void {
  demoRole.value = r;
  localStorage.setItem(ROLE_KEY, r);
}

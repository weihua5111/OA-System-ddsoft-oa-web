/**
 * 路由守卫和权限测试入口文件
 * 统一导出所有测试文件和配置
 */

// 导出所有测试文件
export { default as permissionGuardTests } from './permission-guard.test';
export { default as authGuardTests } from './auth-guard.test';
export { default as routeStoreTests } from './route-store.test';
export { default as useAuthTests } from './use-auth.test';
export { default as usePermissionTests } from './use-permission.test';

// 导出 Mock 策略
export * from './mocks';

/**
 * 测试覆盖范围说明
 *
 * 1. Permission Guard 测试 (permission-guard.test.ts)
 *    - 白名单路由访问测试
 *    - 未登录重定向测试
 *    - 权限验证测试
 *    - 动态路由加载测试
 *    - SSO 登录恢复测试
 *    - 外部链接处理测试
 *    - 路由切换钩子测试
 *
 * 2. Auth Guard 测试 (auth-guard.test.ts)
 *    - Token 验证测试
 *    - Token 刷新测试
 *    - Token 刷新失败处理测试
 *    - Token 无效登出测试
 *    - 用户信息获取测试
 *    - 登录状态测试
 *    - 登录流程测试
 *    - 跨 Tab 登出测试
 *    - 登录状态初始化测试
 *
 * 3. Route Store 测试 (route-store.test.ts)
 *    - 路由初始化测试
 *    - 权限路由生成测试
 *    - 动态路由添加测试
 *    - 路由重置测试
 *    - 菜单生成测试
 *    - 路由缓存测试
 *    - 面包屑导航测试
 *    - 路由存在性检查测试
 *    - 首页路由测试
 *
 * 4. useAuth Hook 测试 (use-auth.test.ts)
 *    - hasAuth 权限检查测试
 *    - 超级管理员权限测试
 *    - hasRole 角色检查测试
 *    - 权限验证流程测试
 *    - 权限字符串格式测试
 *    - 角色权限组合测试
 *    - 边界情况测试
 *
 * 5. usePermission Hook 测试 (use-permission.test.ts)
 *    - 权限检查测试
 *    - 角色检查测试
 *    - 未登录状态测试
 *    - 超级管理员通配符权限测试
 *    - 权限字符串格式验证
 *    - 权限指令封装测试
 *    - 权限缓存测试
 *    - 动态权限更新测试
 */

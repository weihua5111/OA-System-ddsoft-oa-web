/**
 * FormCreate 表单设计器宏控件公共函数
 * 移植自 macroCommon.js (Vue 2)
 */

// 20261029-安全审计（CSP 收紧联动）：原 macroResult(_callBackFun) 以 eval 执行
// 宏名字符串，属 L-10 求值面残留。全库检索确认 src 内零调用方（Vue2 移植遗留
// 死代码），按求值面收口原则直接移除；若未来宏功能复活，应走
// @/utils/safeEvaluator 的受限求值引擎而非裸 eval。

/**
 * 获取部门列表
 */
export function deptList(): string {
  return '华悦智能';
}

/**
 * 获取用户列表
 */
export function userList(): string {
  return '张三';
}

/**
 * 获取角色列表
 */
export function roleList(): string {
  return '系统管理员角色';
}

/**
 * 获取流程所有节点用户列表
 */
export function flowAllNodeUserList(): string {
  return '张三,李四';
}

/**
 * 获取流程当前节点用户列表
 */
export function flowCurNodeUserList(): string {
  return '王五';
}

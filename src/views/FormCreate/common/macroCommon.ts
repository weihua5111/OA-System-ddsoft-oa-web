/**
 * FormCreate 表单设计器宏控件公共函数
 * 移植自 macroCommon.js (Vue 2)
 */

/**
 * 执行宏函数回调
 */
export function macroResult(_callBackFun: string): unknown {
  // 注意：在 Vue 3 中使用 eval 需要谨慎
  // eslint-disable-next-line no-eval
  const result = eval(`${_callBackFun}()`);
  return result;
}

/**
 * 获取部门列表
 */
export function deptList(): string {
  console.log('调用部门列表接口');
  return '华悦智能';
}

/**
 * 获取用户列表
 */
export function userList(): string {
  console.log('调用用户列表接口');
  return '张三';
}

/**
 * 获取角色列表
 */
export function roleList(): string {
  console.log('调用角色列表接口');
  return '系统管理员角色';
}

/**
 * 获取流程所有节点用户列表
 */
export function flowAllNodeUserList(): string {
  console.log('调用流程所有节点用户列表接口');
  return '张三,李四';
}

/**
 * 获取流程当前节点用户列表
 */
export function flowCurNodeUserList(): string {
  console.log('调用流程当前节点用户列表接口');
  return '王五';
}

/**
 * 20260129-陈伟华-会话检查工具（参考 Trunk 实现）
 * 用于保持 Session 活跃并检测会话是否被踢出
 * 
 * 核心功能：
 * 1. 每30秒调用后端接口，保持 Shiro Session 活跃
 * 2. 检测会话是否被其他设备踢出
 * 3. 与 Trunk 项目保持完全一致的实现
 */

import request from '@/views/design/utils/request'
import { useAuthStore } from '@/views/design/store/modules/auth'
import { ElMessageBox } from 'element-plus'

let isCheckingSession = false
let lastCheckTime = 0
const CHECK_INTERVAL = 30000 // 30秒检查一次（与 Trunk 保持一致）

/**
 * 检查会话是否有效
 * 
 * 关键：调用后端接口会刷新 Shiro Session 的最后访问时间
 * 这样 Session 就不会因为不活跃而超时
 * 
 * @returns Promise<boolean> 会话是否有效
 */
export function checkSession(): Promise<boolean> {
  const now = Date.now()
  
  // 避免频繁检查
  if (isCheckingSession || (now - lastCheckTime) < CHECK_INTERVAL) {
    return Promise.resolve(true)
  }
  
  // 20260129-陈伟华-修复：检查是否已登录，如果未登录则不调用接口
  const authStore = useAuthStore()
  if (!authStore.token) {
    console.log('[sessionCheck] 未登录，跳过会话检查')
    return Promise.resolve(false)
  }
  
  isCheckingSession = true
  lastCheckTime = now
  
  // 调用后端会话检查接口（与 Trunk 使用相同的接口）
  return request({
    url: '/admin/api/user/checkSession',
    method: 'get',
    withCredentials: true
  })
    .then((response: any) => {
      isCheckingSession = false
      
      if (response.code === '0') {
        // 会话有效
        console.log('[sessionCheck] 会话有效')
        return true
      } else if (response.code === '110105') {
        // 会话被踢出
        console.warn('[sessionCheck] 会话被踢出，错误码: 110105')
        handleSessionKicked()
        return false
      } else {
        // 其他错误
        console.warn('[sessionCheck] 会话检查失败，错误码:', response.code)
        return false
      }
    })
    .catch((error: any) => {
      isCheckingSession = false
      console.error('[sessionCheck] 会话检查异常', error)
      return false
    })
}

/**
 * 处理会话被踢出的情况
 * 
 * 当检测到会话被其他设备踢出时：
 * 1. 弹框提示用户
 * 2. 清除本地登录状态
 * 3. 跳转到登录页
 */
function handleSessionKicked() {
  ElMessageBox.alert(
    '您的账号在其他设备登录，当前会话已被强制退出。如非本人操作，请及时修改密码。',
    '登录提示',
    {
      confirmButtonText: '重新登录',
      type: 'warning',
      showClose: false,
      closeOnClickModal: false,
      closeOnPressEscape: false
    }
  ).then(() => {
    const authStore = useAuthStore()
    authStore.logout()
  }).catch(() => {
    // 用户关闭弹框，也执行登出
    const authStore = useAuthStore()
    authStore.logout()
  })
}

/**
 * 启动会话检查定时器
 * 
 * 与 Trunk 保持一致：每隔30秒检查一次
 * 
 * 工作原理：
 * 1. 每隔30秒定时检查一次（不立即执行）
 * 2. 检查前先确认用户已登录
 * 3. 每次检查都能调用后端接口，刷新 Session 的最后访问时间
 * 4. 这样 Session 就永远不会因为不活跃而超时
 */
// 20260822-性能优化：会话保活定时器与应用同生命周期是合理的，
// 但原实现是匿名 setInterval 且没有任何防重/清理：
//   - startSessionCheck 若被多次调用（如热更新、重复进入），会叠加多个 30 秒定时器，
//     同一时刻发起 N 个 checkSession 请求；
//   - 现在保存定时器句柄：幂等启动 + 提供 stop 能力（登出等场景可调用）。
let sessionCheckTimer: ReturnType<typeof setInterval> | null = null

export function startSessionCheck() {
  // 已在运行则直接返回（幂等）
  if (sessionCheckTimer) {
    return
  }

  // 20260321-Claude-每隔30秒检查一次，SSO用户跳过
  sessionCheckTimer = setInterval(() => {
    const authStore = useAuthStore()
    // SSO 用户没有 trunk session，不需要 trunk 会话检查
    if (authStore.loginMethod === 'sso') {
      return
    }
    if (authStore.token) {
      checkSession()
    }
  }, CHECK_INTERVAL)
}

/**
 * 20260822-性能优化-新增：停止会话检查定时器（登出/卸载场景调用，可重复调用）
 */
export function stopSessionCheck() {
  if (sessionCheckTimer) {
    clearInterval(sessionCheckTimer)
    sessionCheckTimer = null
  }
}

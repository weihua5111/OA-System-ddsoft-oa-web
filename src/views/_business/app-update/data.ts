// 20261122-chenweihua：APP 多端版本配置的种子数据与类型定义。
// 依赖：无。被依赖：app-update store（配置页读写）、app-download 下载页（只读展示）。
// 约束：只描述「配置了哪些版本」；字段与配置表单一一对应，下载页不得自行扩展字段。

export type AppPlatform = 'android' | 'ios' | 'windows' | 'mac';

export type AppVersionStatus = 'published' | 'draft' | 'disabled';

export interface AppVersionConfig {
  id: string;
  versionName: string;
  versionCode: number;
  platform: AppPlatform;
  minVersion?: string;
  downloadUrl?: string;
  fileName?: string;
  fileSize?: string;
  changelog?: string;
  isForce: boolean;
  isLatest: boolean;
  status: AppVersionStatus;
  createTime: string;
}

/** 更新说明按「1. 2. 3.」编号存储，与配置表单的多行输入保持一致 */
function changelog(...lines: string[]): string {
  return lines.map((line, index) => `${index + 1}. ${line}`).join('\n');
}

export const versionSeed: AppVersionConfig[] = [
  {
    id: 'win-321',
    versionName: '3.2.1',
    versionCode: 321,
    platform: 'windows',
    minVersion: '3.1.0',
    downloadUrl: '/download/oa-desktop-3.2.1.exe',
    fileName: 'OA-Desktop-3.2.1.exe',
    fileSize: '86.4 MB',
    changelog: changelog(
      '修复待办列表断网重连后重复加载',
      '大附件上传支持断点续传',
      '窗口尺寸与分屏位置按上次关闭时恢复'
    ),
    isForce: false,
    isLatest: true,
    status: 'published',
    createTime: '2026-11-20 09:40'
  },
  {
    id: 'win-320',
    versionName: '3.2.0',
    versionCode: 320,
    platform: 'windows',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-desktop-3.2.0.exe',
    fileName: 'OA-Desktop-3.2.0.exe',
    fileSize: '82.1 MB',
    changelog: changelog('新增全局搜索快捷键 Ctrl+K', '优化会议提醒的弹出时机', '修复打印预览偶发空白'),
    isForce: false,
    isLatest: false,
    status: 'published',
    createTime: '2026-10-28 14:05'
  },
  {
    id: 'win-319',
    versionName: '3.1.9',
    versionCode: 319,
    platform: 'windows',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-desktop-3.1.9.exe',
    fileName: 'OA-Desktop-3.1.9.exe',
    fileSize: '79.6 MB',
    changelog: changelog('修复流程抄送人收不到消息', '调整待办角标在高分屏下的尺寸'),
    isForce: false,
    isLatest: false,
    status: 'published',
    createTime: '2026-09-30 11:20'
  },
  {
    id: 'win-318',
    versionName: '3.1.8',
    versionCode: 318,
    platform: 'windows',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-desktop-3.1.8.exe',
    fileName: 'OA-Desktop-3.1.8.exe',
    fileSize: '76.2 MB',
    changelog: changelog('修复离线模式下打开文档报错'),
    isForce: false,
    isLatest: false,
    status: 'disabled',
    createTime: '2026-08-18 16:30'
  },
  {
    id: 'mac-321',
    versionName: '3.2.1',
    versionCode: 321,
    platform: 'mac',
    minVersion: '3.1.0',
    downloadUrl: '/download/oa-macos-3.2.1.dmg',
    fileName: 'OA-macOS-3.2.1.dmg',
    fileSize: '98.7 MB',
    changelog: changelog(
      '适配 macOS 15 的窗口贴边行为',
      '修复 Intel 机型启动时 Dock 图标残留',
      '提升 PDF 批注的渲染清晰度'
    ),
    isForce: false,
    isLatest: true,
    status: 'published',
    createTime: '2026-11-20 09:42'
  },
  {
    id: 'mac-320',
    versionName: '3.2.0',
    versionCode: 320,
    platform: 'mac',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-macos-3.2.0.dmg',
    fileName: 'OA-macOS-3.2.0.dmg',
    fileSize: '94.3 MB',
    changelog: changelog('新增分屏模式下的文档对照查看', '修复通知中心重复提醒'),
    isForce: false,
    isLatest: false,
    status: 'published',
    createTime: '2026-10-28 14:10'
  },
  {
    id: 'mac-317',
    versionName: '3.1.7',
    versionCode: 317,
    platform: 'mac',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-macos-3.1.7.dmg',
    fileName: 'OA-macOS-3.1.7.dmg',
    fileSize: '90.8 MB',
    changelog: changelog('修复 Apple Silicon 机型冷启动偶发黑屏'),
    isForce: false,
    isLatest: false,
    status: 'published',
    createTime: '2026-09-12 10:15'
  },
  {
    id: 'mac-322',
    versionName: '3.2.2',
    versionCode: 322,
    platform: 'mac',
    minVersion: '3.1.0',
    downloadUrl: '/download/oa-macos-3.2.2.dmg',
    fileName: 'OA-macOS-3.2.2.dmg',
    fileSize: '99.1 MB',
    changelog: changelog('内测：适配 macOS 26 的菜单栏图标'),
    isForce: false,
    isLatest: false,
    status: 'draft',
    createTime: '2026-11-21 17:05'
  },
  {
    id: 'android-321',
    versionName: '3.2.1',
    versionCode: 321,
    platform: 'android',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-android-3.2.1.apk',
    fileName: 'OA-Android-3.2.1.apk',
    fileSize: '42.6 MB',
    changelog: changelog('修复弱网下审批意见重复提交', '附件预览支持 Word 修订痕迹', '推送到达后自动刷新会话列表'),
    isForce: true,
    isLatest: true,
    status: 'published',
    createTime: '2026-11-19 15:20'
  },
  {
    id: 'android-319',
    versionName: '3.1.9',
    versionCode: 319,
    platform: 'android',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-android-3.1.9.apk',
    fileName: 'OA-Android-3.1.9.apk',
    fileSize: '40.2 MB',
    changelog: changelog('修复扫码登录回调丢失', '优化首页列表首屏加载速度'),
    isForce: false,
    isLatest: false,
    status: 'published',
    createTime: '2026-10-16 09:05'
  },
  {
    id: 'android-317',
    versionName: '3.1.7',
    versionCode: 317,
    platform: 'android',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-android-3.1.7.apk',
    fileName: 'OA-Android-3.1.7.apk',
    fileSize: '38.9 MB',
    changelog: changelog('修复指纹解锁在部分机型上失效'),
    isForce: false,
    isLatest: false,
    status: 'published',
    createTime: '2026-09-05 18:40'
  },
  {
    id: 'android-322',
    versionName: '3.2.2',
    versionCode: 322,
    platform: 'android',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-android-3.2.2.apk',
    fileName: 'OA-Android-3.2.2.apk',
    fileSize: '43.0 MB',
    changelog: changelog('内测：新增会议纪要语音转写入口'),
    isForce: false,
    isLatest: false,
    status: 'draft',
    createTime: '2026-11-21 11:35'
  },
  {
    id: 'ios-321',
    versionName: '3.2.1',
    versionCode: 321,
    platform: 'ios',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-ios-3.2.1.ipa',
    fileName: 'OA-iOS-3.2.1.ipa',
    fileSize: '56.8 MB',
    changelog: changelog('支持 iPad 分屏下的文档批注', '修复低电量模式下人脸识别失败', '优化长列表滚动帧率'),
    isForce: false,
    isLatest: true,
    status: 'published',
    createTime: '2026-11-19 15:24'
  },
  {
    id: 'ios-319',
    versionName: '3.1.9',
    versionCode: 319,
    platform: 'ios',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-ios-3.1.9.ipa',
    fileName: 'OA-iOS-3.1.9.ipa',
    fileSize: '54.1 MB',
    changelog: changelog('修复横屏下表单附件按钮被遮挡', '新增日程卡片长按快捷操作'),
    isForce: false,
    isLatest: false,
    status: 'published',
    createTime: '2026-10-16 09:10'
  },
  {
    id: 'ios-318',
    versionName: '3.1.8',
    versionCode: 318,
    platform: 'ios',
    minVersion: '3.0.0',
    downloadUrl: '/download/oa-ios-3.1.8.ipa',
    fileName: 'OA-iOS-3.1.8.ipa',
    fileSize: '52.7 MB',
    changelog: changelog('修复 iOS 17 通知权限申请后不生效'),
    isForce: false,
    isLatest: false,
    status: 'published',
    createTime: '2026-09-21 13:50'
  }
];

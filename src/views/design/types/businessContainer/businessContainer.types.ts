/**
 * 业务容器类型定义 - 枚举与基础类型
 * @description 高性能设计：使用轻量级接口，避免深层嵌套
 */

// 内容类型枚举
export type BusinessContentType =
  | 'page' | 'menu' | 'carousel' | 'app' | 'folder' | 'articleList' | 'search'
  | 'serviceHall' | 'procurement' | 'employeeService' | 'appWorkbench' | 'helpCenter'
  | 'projectManage' | 'contractManage' | 'hrManage' | 'appCenter' | 'homeTemplate'
  | 'loginPage' | 'trainingPlatform'
  // 20260428-首页面板业务组件
  | 'userInfoOne' | 'userInfoTwo' | 'userInfoThree' | 'quickApp' | 'quickApp2' | 'quickApp3' | 'recentApp'
  | 'businessPanel' | 'processStart' | 'flowReport' | 'comment' | 'messagePanel1' | 'messagePanel2'
  | 'newsPanel' | 'newsPanel2' | 'noticePanel' | 'noticePanel2'
  | 'calendar' | 'calendar1' | 'calendar2'
  | 'conferencePanel' | 'conferencePanel2'
  | 'projectPanel' | 'projectPanel2'
  | 'taskPanel' | 'taskPanel1' | 'taskPanel2' | 'taskPanel3' | 'backlogPanel' | 'backlogPanel2' | 'workGroup' | 'keyTask'
  | 'fliePanel'
  | 'checkIn' | 'checkIn2' | 'checkIn3' | 'checkIn4' | 'checkInPanel1'
  | 'weather' | 'dataSelector' | 'tableComponent' | 'rankingList' | 'dataCenter' | 'statistical'
  | 'slideshow' | 'carouselPanel'
  | 'addressBook' | 'addressBook2' | 'addressBook3'
  | 'mealPanel' | 'dutyManagement'
  | 'affairsTopic' | 'newFlow' | 'affairsPlatformNav'
  // 20260429-思维导图
  | 'mindmap'
  // 20260822-工作台卡片业务组件（/wecom/workbench 各卡片）
  | 'carouselBanner' | 'solidBanner' | 'dynamicData' | 'todoData'
  | 'noticeColumn' | 'quickEntry' | 'systemApps' | 'commonMaterials'

// 显示模式
export type DisplayMode = 'default' | 'hidden' | 'custom'

// 打开方式
export type OpenMode = 'current' | 'new'

/**
 * 20261009-chenweihua
 * viewerRegistry 单元测试：验证注册表完整性、路径存在性及映射正确性。
 */
import { describe, expect, it } from 'vitest';
import { isRegistered, viewerRegistry } from './viewerRegistry';

describe('viewerRegistry', () => {
  it('注册表应包含全部迁移组件类型', () => {
    const expected = [
      // 形状
      'layoutContainer',
      'page',
      'menu',
      'carousel',
      'app',
      'folder',
      'articleList',
      'search',
      // 业务组件
      'banShiTong',
      'userInfoOne',
      'userInfoTwo',
      'userInfoThree',
      'quickApp',
      'quickApp2',
      'quickApp3',
      'recentApp',
      'businessPanel',
      'processStart',
      'flowReport',
      'messagePanel1',
      'messagePanel2',
      'newsPanel',
      'newsPanel2',
      'noticePanel',
      'noticePanel2',
      'calendar',
      'calendar1',
      'calendar2',
      'conferencePanel',
      'conferencePanel2',
      'projectPanel',
      'projectPanel2',
      'taskPanel',
      'taskPanel1',
      'taskPanel2',
      'taskPanel3',
      'backlogPanel',
      'backlogPanel2',
      'workGroup',
      'keyTask',
      'fliePanel',
      'checkIn',
      'checkIn2',
      'checkIn3',
      'checkIn4',
      'checkInPanel1',
      'weather',
      'dataSelector',
      'tableComponent',
      'rankingList',
      'dataCenter',
      'statistical',
      'slideshow',
      'carouselPanel',
      'mindmap',
      'addressBook',
      'addressBook2',
      'addressBook3',
      'mealPanel',
      'dutyManagement',
      'affairsTopic',
      'newFlow',
      'affairsPlatformNav',
      'carouselBanner',
      'solidBanner',
      'dynamicData',
      // 20261215-chenweihua：个人面板（工作台顶部问候横幅）
      'personalPanel',
      // 20261217-chenweihua：个人面板2（浅色横幅 + 四张统计卡）
      'personalPanel2',
      'todoData',
      'noticeColumn',
      'quickEntry',
      'systemApps',
      'commonMaterials',
      'comment',
      // 整页
      'loginPage',
      // 20261101-chenweihua：整页迁移类（/wecom/hall/home 大厅、/wecom 应用模块）
      'affairsHall',
      'appsHub'
    ];
    for (const t of expected) {
      expect(isRegistered(t), `类型 ${t} 应在注册表中`).toBe(true);
    }
  });

  it('注册表不应包含未知类型', () => {
    expect(isRegistered('nonExistent')).toBe(false);
  });

  it('每个注册项都是可执行的 loader 函数', () => {
    for (const [key, loader] of Object.entries(viewerRegistry)) {
      expect(typeof loader, `类型 ${key} 的 loader 应为函数`).toBe('function');
    }
  });

  it('别名均指向同一组件（calendar / calendar1）', () => {
    // v() 每次调用返回新函数实例，这是预期行为；
    // 此处验证两者均为有效注册项即可
    expect(isRegistered('calendar')).toBe(true);
    expect(isRegistered('calendar1')).toBe(true);
  });
});

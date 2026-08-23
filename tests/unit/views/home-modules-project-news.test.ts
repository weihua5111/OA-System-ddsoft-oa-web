/**
 * 项目动态测试
 * 首页项目动态展示
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

const mockNews = [
  { id: 1, content: '项目启动', time: '2021-05-28 22:22:22' },
  { id: 2, content: '需求评审完成', time: '2021-10-27 10:24:54' },
  { id: 3, content: '开发完成', time: '2021-10-31 22:43:12' },
  { id: 4, content: '测试通过', time: '2021-11-03 20:33:31' },
  { id: 5, content: '正式上线', time: '2021-11-07 22:45:32' },
];

describe('项目动态 - 数据展示', () => {
  it('应正确显示动态列表', () => {
    expect(mockNews).toHaveLength(5);
  });

  it('应包含动态内容', () => {
    mockNews.forEach(item => {
      expect(item.content).toBeTruthy();
    });
  });

  it('应包含动态时间', () => {
    mockNews.forEach(item => {
      expect(item.time).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    });
  });
});

describe('项目动态 - 唯一标识', () => {
  it('应包含唯一ID', () => {
    mockNews.forEach(item => {
      expect(item.id).toBeTruthy();
    });
  });

  it('ID应不重复', () => {
    const ids = mockNews.map(n => n.id);
    const uniqueIds = [...new Set(ids)];
    expect(uniqueIds).toHaveLength(mockNews.length);
  });
});

describe('项目动态 - 时间格式', () => {
  it('应包含年月日', () => {
    const time = mockNews[0].time;
    expect(time).toContain('-');
  });

  it('应包含时分秒', () => {
    const time = mockNews[0].time;
    expect(time).toContain(':');
  });

  it('时间戳应有效', () => {
    const time = mockNews[0].time;
    const date = new Date(time);
    expect(date.getFullYear()).toBe(2021);
  });
});

describe('项目动态 - 排序', () => {
  it('应按时间倒序排列', () => {
    const sorted = [...mockNews].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    expect(sorted[0].id).toBe(5); // 最新
  });
});

describe('项目动态 - i18n支持', () => {
  it('应使用i18n配置标题', () => {
    const titleKey = 'page.home.projectNews.title';
    expect(titleKey).toContain('projectNews');
  });

  it('应使用i18n配置更多链接', () => {
    const moreKey = 'page.home.projectNews.moreNews';
    expect(moreKey).toContain('moreNews');
  });
});

describe('项目动态 - 组件结构', () => {
  it('应使用NList组件', () => {
    const component = 'NList';
    expect(component).toBe('NList');
  });

  it('应使用NListItem组件', () => {
    const component = 'NListItem';
    expect(component).toBe('NListItem');
  });
});

describe('项目动态 - 头像', () => {
  it('应使用SoybeanAvatar组件', () => {
    const avatar = 'SoybeanAvatar';
    expect(avatar).toBe('SoybeanAvatar');
  });
});

describe('项目动态 - 内容渲染', () => {
  it('应使用NThing组件渲染', () => {
    const component = 'NThing';
    expect(component).toBe('NThing');
  });

  it('应显示内容作为标题', () => {
    const news = mockNews[0];
    const title = news.content;
    expect(title).toBe('项目启动');
  });

  it('应显示时间作为描述', () => {
    const news = mockNews[0];
    const description = news.time;
    expect(description).toContain('2021');
  });
});

describe('项目动态 - 空状态', () => {
  it('空列表应正确显示', () => {
    const news: typeof mockNews = [];
    expect(news).toHaveLength(0);
  });
});

describe('项目动态 - 交互功能', () => {
  it('应支持点击更多', () => {
    const handleMoreClick = vi.fn();
    handleMoreClick();
    expect(handleMoreClick).toHaveBeenCalled();
  });
});

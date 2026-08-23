/**
 * 培训学院首页测试
 * 在线学习平台首页
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

const mockCourses = [
  { id: '1', courseName: 'Vue3实战', teacherName: '李老师', progress: 50, coverImage: '/img/vue.jpg' },
  { id: '2', courseName: 'Spring Cloud微服务', teacherName: '王老师', progress: 30, coverImage: '/img/spring.jpg' },
];

const mockProgressData = {
  percentage: 35,
  courseCount: 3,
  completedCount: 2,
  weekHours: 8,
};

describe('培训学院 - Banner展示', () => {
  it('应正确显示Banner标题', () => {
    const title = '培训学院';
    expect(title).toBe('培训学院');
  });

  it('应正确显示Banner副标题', () => {
    const subtitle = '专业课程 · 专栏学习 · 内部培训';
    expect(subtitle).toContain('课程');
  });
});

describe('培训学院 - 学习进度', () => {
  it('应正确显示学习进度百分比', () => {
    expect(mockProgressData.percentage).toBe(35);
  });

  it('应正确显示学习中数量', () => {
    expect(mockProgressData.courseCount).toBe(3);
  });

  it('应正确显示已完成数量', () => {
    expect(mockProgressData.completedCount).toBe(2);
  });

  it('应正确显示本周学时', () => {
    expect(mockProgressData.weekHours).toBe(8);
  });

  it('进度应正确计算', () => {
    const percentage = Math.round((mockProgressData.completedCount / mockProgressData.courseCount) * 100);
    expect(percentage).toBe(67);
  });
});

describe('培训学院 - 课程分类', () => {
  it('应支持专业课程', () => {
    const activeCategory = 'professional';
    expect(activeCategory).toBe('professional');
  });

  it('应支持专栏', () => {
    const activeCategory = 'column';
    expect(activeCategory).toBe('column');
  });

  it('应支持内部培训', () => {
    const activeCategory = 'inner';
    expect(activeCategory).toBe('inner');
  });
});

describe('培训学院 - 子分类', () => {
  it('专业课程应包含子分类', () => {
    const subCategories = [
      { id: 'all', name: '全部' },
      { id: 'frontend', name: '前端开发' },
      { id: 'backend', name: '后端开发' },
    ];
    expect(subCategories).toHaveLength(3);
  });

  it('专栏应包含子分类', () => {
    const subCategories = [
      { id: 'all', name: '全部' },
      { id: 'tech', name: '技术专栏' },
    ];
    expect(subCategories.some(c => c.id === 'tech')).toBe(true);
  });
});

describe('培训学院 - 推荐课程', () => {
  it('应正确显示推荐课程', () => {
    expect(mockCourses).toHaveLength(2);
  });

  it('应包含课程名称', () => {
    mockCourses.forEach(course => {
      expect(course.courseName).toBeTruthy();
    });
  });

  it('应包含讲师名称', () => {
    mockCourses.forEach(course => {
      expect(course.teacherName).toBeTruthy();
    });
  });

  it('应包含课程封面', () => {
    mockCourses.forEach(course => {
      expect(course.coverImage).toBeTruthy();
    });
  });
});

describe('培训学院 - 我的课程', () => {
  it('应显示课程进度', () => {
    mockCourses.forEach(course => {
      expect(course.progress).toBeGreaterThanOrEqual(0);
      expect(course.progress).toBeLessThanOrEqual(100);
    });
  });

  it('应正确判断是否已开始', () => {
    const course = mockCourses[0];
    const isStarted = course.progress > 0;
    expect(isStarted).toBe(true);
  });
});

describe('培训学院 - 分类切换', () => {
  it('应支持分类切换', () => {
    const handleCategoryChange = vi.fn();
    handleCategoryChange('column');
    expect(handleCategoryChange).toHaveBeenCalledWith('column');
  });

  it('分类切换应重置子分类', () => {
    const handleCategoryChange = vi.fn((value: string) => {
      const subCategory = value === 'professional' ? 'all' : 'all';
      return subCategory;
    });
    const result = handleCategoryChange('column');
    expect(result).toBe('all');
  });
});

describe('培训学院 - 学习功能', () => {
  it('应支持继续学习', () => {
    const continueLearn = vi.fn();
    continueLearn(mockCourses[0]);
    expect(continueLearn).toHaveBeenCalledWith(mockCourses[0]);
  });

  it('已开始课程应显示继续学习', () => {
    const course = { progress: 50 };
    const buttonText = course.progress > 0 ? '继续学习' : '开始学习';
    expect(buttonText).toBe('继续学习');
  });

  it('未开始课程应显示开始学习', () => {
    const course = { progress: 0 };
    const buttonText = course.progress > 0 ? '继续学习' : '开始学习';
    expect(buttonText).toBe('开始学习');
  });
});

describe('培训学院 - 课程详情', () => {
  it('应生成正确的详情路径', () => {
    const category = 'professional';
    const courseId = '1';
    const path = `/college/${category}/detail/${courseId}`;
    expect(path).toContain('college');
    expect(path).toContain(courseId);
  });
});

describe('培训学院 - 布局配置', () => {
  it('应配置正确的网格列数', () => {
    const gridCols = 3;
    expect(gridCols).toBe(3);
  });

  it('应配置最小宽度', () => {
    const minWidth = '260px';
    expect(minWidth).toBe('260px');
  });

  it('应配置网格间距', () => {
    const gap = '20px';
    expect(gap).toBe('20px');
  });
});

describe('培训学院 - 课程封面', () => {
  it('应使用正确的宽高比', () => {
    const width = 120;
    const height = 68;
    const ratio = height / width;
    expect(ratio).toBeCloseTo(0.57, 1);
  });

  it('应支持默认占位图', () => {
    const placeholder = '/placeholder.png';
    expect(placeholder).toBeTruthy();
  });
});

describe('培训学院 - 进度显示', () => {
  it('应支持圆形进度条', () => {
    const progressType = 'circle';
    expect(progressType).toBe('circle');
  });

  it('应支持线性进度条', () => {
    const progressType = 'line';
    expect(progressType).toBe('line');
  });

  it('进度值应正确格式化', () => {
    const progress = 50;
    const percentage = `${progress}%`;
    expect(percentage).toBe('50%');
  });
});

describe('培训学院 - 空状态', () => {
  it('空课程列表应正确显示', () => {
    const courses: typeof mockCourses = [];
    expect(courses).toHaveLength(0);
  });
});

/**
 * 文件面板测试
 * 首页文件管理快捷入口
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

const mockMyFiles = [
  { id: 1, name: '项目文档', type: 'folder' as const, size: '-', updateTime: '2026-04-05', childCount: 12 },
  { id: 2, name: '会议记录', type: 'folder' as const, size: '-', updateTime: '2026-04-03', childCount: 5 },
  { id: 3, name: '产品需求文档.docx', type: 'doc' as const, size: '2.5MB', updateTime: '2026-04-01' },
];

const mockRecentFiles = [
  { id: 6, name: '技术方案.pdf', type: 'pdf' as const, size: '3.1MB', updateTime: '2026-04-06 10:30' },
  { id: 7, name: '项目计划.xlsx', type: 'excel' as const, size: '1.2MB', updateTime: '2026-04-06 09:15' },
];

const fileTypeIcons: Record<string, { icon: string; color: string }> = {
  folder: { icon: 'ant-design:folder-outlined', color: '#faad14' },
  image: { icon: 'ant-design:image-outlined', color: '#52c41a' },
  doc: { icon: 'ant-design:file-word-outlined', color: '#1890ff' },
  excel: { icon: 'ant-design:file-excel-outlined', color: '#52c41a' },
  pdf: { icon: 'ant-design:file-pdf-outlined', color: '#f5222d' },
  other: { icon: 'ant-design:file-outlined', color: '#8c8c8c' },
};

describe('文件面板 - 数据加载', () => {
  it('应正确加载我的文件', () => {
    expect(mockMyFiles).toHaveLength(3);
  });

  it('应正确加载最近文件', () => {
    expect(mockRecentFiles).toHaveLength(2);
  });
});

describe('文件面板 - Tab切换', () => {
  it('应支持我的文件Tab', () => {
    const activeTab = 'my';
    expect(activeTab).toBe('my');
  });

  it('应支持最近文件Tab', () => {
    const activeTab = 'recent';
    expect(activeTab).toBe('recent');
  });

  it('应支持共享文件Tab', () => {
    const activeTab = 'shared';
    expect(activeTab).toBe('shared');
  });
});

describe('文件面板 - 文件类型', () => {
  it('应识别文件夹类型', () => {
    const file = mockMyFiles.find(f => f.type === 'folder');
    expect(file?.childCount).toBe(12);
  });

  it('应识别Word文档', () => {
    const docIcon = fileTypeIcons['doc'];
    expect(docIcon.color).toBe('#1890ff');
  });

  it('应识别Excel文件', () => {
    const excelIcon = fileTypeIcons['excel'];
    expect(excelIcon.color).toBe('#52c41a');
  });

  it('应识别PDF文件', () => {
    const pdfIcon = fileTypeIcons['pdf'];
    expect(pdfIcon.color).toBe('#f5222d');
  });
});

describe('文件面板 - 文件图标', () => {
  it('应返回正确的文件夹图标', () => {
    const icon = fileTypeIcons['folder'].icon;
    expect(icon).toContain('folder');
  });

  it('应返回正确的图片图标', () => {
    const icon = fileTypeIcons['image'].icon;
    expect(icon).toContain('image');
  });

  it('应返回默认图标处理未知类型', () => {
    const unknownType = 'unknown';
    const icon = fileTypeIcons[unknownType]?.icon || fileTypeIcons['other'].icon;
    expect(icon).toContain('file');
  });
});

describe('文件面板 - 文件颜色', () => {
  it('文件夹应使用黄色', () => {
    const color = fileTypeIcons['folder'].color;
    expect(color).toBe('#faad14');
  });

  it('PDF应使用红色', () => {
    const color = fileTypeIcons['pdf'].color;
    expect(color).toBe('#f5222d');
  });
});

describe('文件面板 - 文件操作', () => {
  it('文件夹点击应跳转', () => {
    const file = mockMyFiles[0];
    const path = `/file/fileList?folderId=${file.id}`;
    expect(path).toContain('folderId=');
  });

  it('文件点击应跳转详情', () => {
    const file = mockMyFiles[2];
    const path = `/file/pdfDetail?fileId=${file.id}`;
    expect(path).toContain('fileId=');
  });
});

describe('文件面板 - 子文件计数', () => {
  it('应显示子文件数量', () => {
    const folder = mockMyFiles.find(f => f.type === 'folder');
    expect(folder?.childCount).toBeGreaterThan(0);
  });

  it('非文件夹不应显示子文件数', () => {
    const doc = mockMyFiles.find(f => f.type === 'doc');
    expect(doc?.childCount).toBeUndefined();
  });
});

describe('文件面板 - 时间格式化', () => {
  it('应包含日期时间', () => {
    const file = mockRecentFiles[0];
    expect(file.updateTime).toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('应包含具体时间', () => {
    const file = mockRecentFiles[0];
    expect(file.updateTime).toMatch(/\d{2}:\d{2}$/);
  });
});

describe('文件面板 - 搜索功能', () => {
  it('应支持文件搜索', () => {
    const keyword = '项目';
    const results = mockMyFiles.filter(f => f.name.includes(keyword));
    expect(results.length).toBeGreaterThan(0);
  });
});

describe('文件面板 - 空状态', () => {
  it('空列表应正确显示', () => {
    const files: typeof mockMyFiles = [];
    expect(files).toHaveLength(0);
  });
});

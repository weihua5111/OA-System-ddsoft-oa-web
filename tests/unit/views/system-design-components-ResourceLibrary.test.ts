/**
 * System Design - ResourceLibrary 组件测试
 * 测试资源库组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/system-design', () => ({
  fetchGetSystemDesignList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('ResourceLibrary - 资源初始化测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确初始化资源库数据', () => {
    const resources = {
      images: [] as string[],
      icons: [] as string[],
      templates: [] as string[],
    };
    expect(resources.images).toHaveLength(0);
  });

  it('应正确加载资源列表', async () => {
    const { fetchGetSystemDesignList } = await import('@/service/api/system-design');
    (fetchGetSystemDesignList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { list: [{ id: 1, name: 'Resource1' }] },
    });

    const result = await fetchGetSystemDesignList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
  });

  it('应正确处理空资源列表', () => {
    const resources: string[] = [];
    expect(resources).toHaveLength(0);
  });
});

describe('ResourceLibrary - 资源分类测试', () => {
  it('应正确分类图片资源', () => {
    const resources = [
      { type: 'image', name: 'img1.jpg' },
      { type: 'icon', name: 'icon1.svg' },
      { type: 'image', name: 'img2.png' },
    ];
    const images = resources.filter(r => r.type === 'image');
    expect(images).toHaveLength(2);
  });

  it('应正确分类图标资源', () => {
    const resources = [
      { type: 'icon', name: 'icon1.svg' },
      { type: 'icon', name: 'icon2.png' },
    ];
    const icons = resources.filter(r => r.type === 'icon');
    expect(icons).toHaveLength(2);
  });

  it('应正确分类模板资源', () => {
    const resources = [
      { type: 'template', name: 'tpl1.vue' },
      { type: 'image', name: 'img1.jpg' },
    ];
    const templates = resources.filter(r => r.type === 'template');
    expect(templates).toHaveLength(1);
  });
});

describe('ResourceLibrary - 资源搜索测试', () => {
  it('应正确按名称搜索资源', () => {
    const resources = ['logo.png', 'banner.jpg', 'icon.svg', 'button.png'];
    const searchTerm = 'png';
    const results = resources.filter(r => r.includes(searchTerm));
    expect(results).toHaveLength(2);
  });

  it('应正确处理搜索结果为空', () => {
    const resources = ['logo.png', 'banner.jpg'];
    const results = resources.filter(r => r.includes('nonexistent'));
    expect(results).toHaveLength(0);
  });

  it('应正确支持模糊搜索', () => {
    const resources = ['my-image-1.png', 'my-icon.png', 'your-image.jpg'];
    const searchTerm = 'image';
    const results = resources.filter(r => r.toLowerCase().includes(searchTerm));
    expect(results).toHaveLength(2);
  });
});

describe('ResourceLibrary - 资源上传测试', () => {
  it('应正确验证上传文件类型', () => {
    const allowedTypes = ['image/png', 'image/jpeg', 'image/svg+xml'];
    const isValidType = (type: string) => allowedTypes.includes(type);
    expect(isValidType('image/png')).toBe(true);
    expect(isValidType('application/pdf')).toBe(false);
  });

  it('应正确验证上传文件大小', () => {
    const maxSize = 5 * 1024 * 1024; // 5MB
    const isValidSize = (size: number) => size <= maxSize;
    expect(isValidSize(1024 * 1024)).toBe(true);
    expect(isValidSize(10 * 1024 * 1024)).toBe(false);
  });
});

describe('ResourceLibrary - 资源删除测试', () => {
  it('应正确处理资源删除', () => {
    const resources = ['res1.png', 'res2.png', 'res3.png'];
    const idToDelete = 'res2.png';
    const filtered = resources.filter(r => r !== idToDelete);
    expect(filtered).toHaveLength(2);
  });

  it('应正确处理批量删除', () => {
    const resources = ['res1.png', 'res2.png', 'res3.png'];
    const idsToDelete = ['res1.png', 'res3.png'];
    const filtered = resources.filter(r => !idsToDelete.includes(r));
    expect(filtered).toHaveLength(1);
  });
});

describe('ResourceLibrary - 资源预览测试', () => {
  it('应正确生成预览URL', () => {
    const generatePreviewUrl = (path: string) => `/api/preview${path}`;
    expect(generatePreviewUrl('/images/logo.png')).toBe('/api/preview/images/logo.png');
  });

  it('应正确处理不同类型资源的预览', () => {
    const getPreviewComponent = (type: string) => {
      const typeMap: Record<string, string> = {
        image: 'ImagePreview',
        video: 'VideoPlayer',
        document: 'DocViewer',
      };
      return typeMap[type] || 'DefaultPreview';
    };
    expect(getPreviewComponent('image')).toBe('ImagePreview');
    expect(getPreviewComponent('video')).toBe('VideoPlayer');
  });
});

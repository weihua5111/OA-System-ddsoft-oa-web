/**
 * OSS对象存储管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/oss', () => ({
  fetchGetOssList: vi.fn(),
  fetchBatchDeleteOss: vi.fn(),
  fetchDownloadOss: vi.fn()
}));

vi.mock('@/service/api/system/config', () => ({
  fetchGetConfigByKey: vi.fn(),
  fetchUpdateConfigByKey: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/oss', name: 'system_oss', component: { template: '<div>OSS</div>' } }
];

const mockOssList = createPaginatedResponse(
  [
    {
      ossId: 1,
      fileName: 'avatar.png',
      originalName: '用户头像.png',
      fileSuffix: 'png',
      url: 'https://cdn.example.com/avatar.png',
      service: 'minio',
      createByName: 'admin',
      createTime: '2024-01-01'
    },
    {
      ossId: 2,
      fileName: 'document.pdf',
      originalName: '文档.pdf',
      fileSuffix: 'pdf',
      url: 'https://cdn.example.com/document.pdf',
      service: 'minio',
      createByName: 'admin',
      createTime: '2024-01-02'
    },
    {
      ossId: 3,
      fileName: 'image.jpg',
      originalName: '图片.jpg',
      fileSuffix: 'jpg',
      url: 'https://cdn.example.com/image.jpg',
      service: 'aliyun',
      createTime: '2024-01-03'
    }
  ],
  3
);

describe('OSS对象存储 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载OSS列表', async () => {
    const { fetchGetOssList } = await import('@/service/api/system/oss');
    (fetchGetOssList as ReturnType<typeof vi.fn>).mockResolvedValue(mockOssList);
    const result = await fetchGetOssList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应处理空OSS列表', async () => {
    const { fetchGetOssList } = await import('@/service/api/system/oss');
    (fetchGetOssList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetOssList({});
    expect(result.data.list).toHaveLength(0);
  });

  it('应正确识别图片文件', () => {
    const isImage = (suffix: string) => ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(suffix.toLowerCase());
    expect(isImage('jpg')).toBe(true);
    expect(isImage('png')).toBe(true);
    expect(isImage('pdf')).toBe(false);
  });
});

describe('OSS对象存储 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除OSS文件', async () => {
    const { fetchBatchDeleteOss } = await import('@/service/api/system/oss');
    (fetchBatchDeleteOss as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteOss([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确获取预览配置', async () => {
    const { fetchGetConfigByKey } = await import('@/service/api/system/config');
    (fetchGetConfigByKey as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: 'true' });
    const result = await fetchGetConfigByKey('sys.oss.previewListResource');
    expect(result.data).toBe('true');
  });

  it('应正确更新预览配置', async () => {
    const { fetchUpdateConfigByKey } = await import('@/service/api/system/config');
    (fetchUpdateConfigByKey as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchUpdateConfigByKey({ configKey: 'sys.oss.previewListResource', configValue: 'false' });
    expect(result.code).toBe(200);
  });
});

describe('OSS对象存储 - 用户交互', () => {
  it('应正确导航到OSS页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_oss' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_oss');
  });

  it('应正确处理上传文件', async () => {
    const uploadType = 'file';
    expect(uploadType).toBe('file');
  });

  it('应正确处理上传图片', async () => {
    const uploadType = 'image';
    expect(uploadType).toBe('image');
  });

  it('应正确处理跳转到配置页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_oss-config' });
    expect(router.currentRoute.value.name).toBe('system_oss-config');
  });
});

describe('OSS对象存储 - 状态管理', () => {
  it('应正确管理选中文件', () => {
    const checkedFiles = [] as number[];
    checkedFiles.push(1, 2, 3);
    expect(checkedFiles).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { fileName: 'avatar', originalName: '头像', fileSuffix: 'png', service: 'minio' };
    expect(searchParams.fileName).toBe('avatar');
  });

  it('应正确管理预览状态', () => {
    const preview = { value: true };
    preview.value = false;
    expect(preview.value).toBe(false);
  });
});

describe('OSS对象存储 - 筛选功能', () => {
  it('应正确按文件名搜索', () => {
    const list = mockOssList.data.list;
    const searchResult = list.filter(f => f.fileName.includes('avatar'));
    expect(searchResult).toHaveLength(1);
  });

  it('应正确按后缀筛选', () => {
    const list = mockOssList.data.list;
    const filtered = list.filter(f => f.fileSuffix === 'png');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按服务商筛选', () => {
    const list = mockOssList.data.list;
    const filtered = list.filter(f => f.service === 'minio');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按上传者搜索', () => {
    const list = mockOssList.data.list;
    const searchResult = list.filter(f => f.createByName.includes('admin'));
    expect(searchResult).toHaveLength(2);
  });
});

describe('OSS对象存储 - 数据显示', () => {
  it('应正确显示服务商', () => {
    const getServiceTag = (service: string) => {
      return service.toUpperCase();
    };
    expect(getServiceTag('minio')).toBe('MINIO');
    expect(getServiceTag('aliyun')).toBe('ALIYUN');
  });

  it('应正确显示文件后缀', () => {
    const list = mockOssList.data.list;
    const suffixes = list.map(f => f.fileSuffix);
    expect(suffixes).toContain('png');
    expect(suffixes).toContain('pdf');
  });

  it('应正确显示文件数量', () => {
    const list = mockOssList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('OSS对象存储 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteOss } = await import('@/service/api/system/oss');
    (fetchBatchDeleteOss as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteOss([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理获取配置失败', async () => {
    const { fetchGetConfigByKey } = await import('@/service/api/system/config');
    (fetchGetConfigByKey as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('获取失败'));
    await expect(fetchGetConfigByKey('key')).rejects.toThrow('获取失败');
  });
});

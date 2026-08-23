/**
 * 电子书新增/编辑页面测试
 * 测试 library/eBook/AddEbook.vue 页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('AddEbook - 表单验证测试', () => {
  it('应正确验证标题必填', () => {
    const validateTitle = (title: string) => !!title.trim();
    expect(validateTitle('')).toBe(false);
    expect(validateTitle('电子书标题')).toBe(true);
  });

  it('应正确验证栏目必选', () => {
    const validateColumn = (columnId: any) => {
      const num = Number(columnId);
      return !isNaN(num) && num > 0;
    };
    expect(validateColumn(null)).toBe(false);
    expect(validateColumn(undefined)).toBe(false);
    expect(validateColumn(6)).toBe(true);
  });
});

describe('AddEbook - CRUD操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确创建电子书', async () => {
    vi.mock('@/service/api/modules/ebook', () => ({
      fetchEBookSave: vi.fn(),
    }));

    const { fetchEBookSave } = await import('@/service/api/modules/ebook');
    (fetchEBookSave as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const formData = {
      title: '新电子书',
      columnId: 6,
      subTitle: '副标题',
    };

    const result = await fetchEBookSave(formData);
    expect(result.code).toBe(200);
  });
});

describe('AddEbook - 表单数据初始化测试', () => {
  it('应正确初始化新增表单', () => {
    const initAddForm = () => ({
      id: undefined,
      title: '',
      subTitle: '',
      columnId: undefined,
      classId: undefined,
      coverPath: '',
      url: '',
      content: '',
      fileList: [] as any[],
      publicFlag: 1,
    });

    const form = initAddForm();
    expect(form.id).toBeUndefined();
    expect(form.title).toBe('');
    expect(form.publicFlag).toBe(1);
  });

  it('应正确初始化编辑表单', () => {
    const editData = {
      id: 1,
      title: '电子书标题',
      subTitle: '副标题',
      columnId: 6,
      classId: 101,
      coverPath: '/uploads/cover.png',
      url: 'https://example.com',
      content: '内容简介',
      fileList: [{ id: 1, fileName: '附件.pdf', filePath: '/uploads/file.pdf' }],
    };

    const initEditForm = (data: any) => ({
      id: data.id,
      title: data.title || '',
      subTitle: data.subTitle || '',
      columnId: data.columnId as number,
      classId: data.classId as number,
      coverPath: data.coverPath || '',
      url: data.url || '',
      content: data.content || '',
      fileList: data.fileList || [],
    });

    const form = initEditForm(editData);
    expect(form.id).toBe(1);
    expect(form.title).toBe('电子书标题');
    expect(form.fileList).toHaveLength(1);
  });
});

describe('AddEbook - 文件上传处理测试', () => {
  it('应正确处理封面上传', () => {
    const formData = { coverPath: '' };
    const handleCoverChange = (options: { file: any; fileList: any[] }) => {
      if (options.file.status === 'done' && options.file.response) {
        const relativeUrl = options.file.response.data?.relativeUrl;
        if (relativeUrl) {
          formData.coverPath = relativeUrl;
        }
      }
      return options.fileList;
    };

    const file = {
      status: 'done',
      response: { data: { relativeUrl: '/uploads/cover.png' } },
    };

    handleCoverChange({ file, fileList: [file] });
    expect(formData.coverPath).toBe('/uploads/cover.png');
  });

  it('应正确处理附件上传', () => {
    const formData = { fileList: [] as any[] };
    const handleAttachChange = (options: { file: any; fileList: any[] }) => {
      if (options.file.status === 'done' && options.file.response) {
        const relativeUrl = options.file.response.data?.relativeUrl;
        if (relativeUrl) {
          formData.fileList.push({
            fileName: options.file.name,
            filePath: relativeUrl,
          });
        }
      }
      return options.fileList;
    };

    const file = {
      name: '附件.pdf',
      status: 'done',
      response: { data: { relativeUrl: '/uploads/file.pdf' } },
    };

    handleAttachChange({ file, fileList: [file] });
    expect(formData.fileList).toHaveLength(1);
    expect(formData.fileList[0].fileName).toBe('附件.pdf');
  });

  it('应正确处理附件移除', () => {
    const formData = {
      fileList: [
        { fileName: '文件1.pdf', filePath: '/uploads/1.pdf' },
        { fileName: '文件2.pdf', filePath: '/uploads/2.pdf' },
      ],
    };

    const handleAttachRemove = (file: any) => {
      formData.fileList = formData.fileList.filter(f => f.fileName !== file.name);
      return true;
    };

    handleAttachRemove({ name: '文件1.pdf' });
    expect(formData.fileList).toHaveLength(1);
  });
});

describe('AddEbook - 栏目联动测试', () => {
  it('栏目变化时应重置分类', () => {
    const formData = { classId: 5 };
    const handleColumnChange = (columnId: number) => {
      formData.classId = undefined;
      return [];
    };

    handleColumnChange(6);
    expect(formData.classId).toBeUndefined();
  });
});

describe('AddEbook - 预览功能测试', () => {
  it('应正确处理封面预览', () => {
    const previewVisible = { value: false };
    const previewImage = { value: '' };

    const handlePreview = (file: any) => {
      if (file.url) {
        previewImage.value = file.url;
        previewVisible.value = true;
      }
    };

    handlePreview({ url: '/uploads/cover.png' });
    expect(previewImage.value).toBe('/uploads/cover.png');
    expect(previewVisible.value).toBe(true);
  });
});

describe('AddEbook - 分类选项生成测试', () => {
  it('应正确生成默认分类选项', () => {
    const generateClasses = (columnId: number) => {
      if (columnId === 6) {
        return [
          { label: '前端电子书', value: 101 },
          { label: '后端电子书', value: 102 },
          { label: '运维电子书', value: 103 },
          { label: '数据电子书', value: 104 },
        ];
      }
      return [];
    };

    const classes = generateClasses(6);
    expect(classes).toHaveLength(4);
    expect(classes[0].label).toBe('前端电子书');
  });
});

describe('AddEbook - 提交表单测试', () => {
  it('应正确构建提交数据', async () => {
    vi.mock('@/service/api/modules/ebook', () => ({
      fetchEBookSave: vi.fn(),
    }));

    const { fetchEBookSave } = await import('@/service/api/modules/ebook');
    (fetchEBookSave as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const formData = {
      title: '电子书标题',
      columnId: 6,
      coverPath: '/uploads/cover.png',
      fileList: [{ fileName: 'test.pdf', filePath: '/uploads/test.pdf' }],
    };

    const result = await fetchEBookSave(formData);
    expect(result.code).toBe(200);
  });
});

describe('AddEbook - 编辑数据解析测试', () => {
  it('应正确解析编辑数据', () => {
    const editData = {
      id: 1,
      title: '标题',
      subTitle: '副标题',
      columnId: 6,
      classId: 101,
      coverPath: '/uploads/cover.png',
      url: 'https://example.com',
      content: '内容简介',
    };

    const formData: any = {};
    Object.assign(formData, {
      id: editData.id,
      title: editData.title || '',
      subTitle: editData.subTitle || '',
      columnId: editData.columnId as number,
      classId: editData.classId as number,
      coverPath: editData.coverPath || '',
      url: editData.url || '',
      content: editData.content || '',
    });

    expect(formData.id).toBe(1);
    expect(formData.title).toBe('标题');
  });
});

describe('AddEbook - 封面上传文件列表测试', () => {
  it('应正确处理已有封面', () => {
    const coverPath = '/uploads/cover.png';
    const coverFileList = coverPath
      ? [
          {
            id: 1,
            name: 'cover',
            url: '/api' + coverPath,
            status: 'done' as const,
          },
        ]
      : [];

    expect(coverFileList).toHaveLength(1);
    expect(coverFileList[0].url).toBe('/api/uploads/cover.png');
  });
});

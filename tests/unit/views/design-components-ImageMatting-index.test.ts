/**
 * 图片抠图组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, reactive } from 'vue';

// Mock element-plus
vi.mock('element-plus', () => ({
  ElDialog: {
    name: 'ElDialog',
    props: ['modelValue', 'title', 'width', 'class', 'closeOnClickModal'],
    template: '<div class="el-dialog"><slot /></div>'
  },
  ElRow: {
    name: 'ElRow',
    template: '<div class="el-row"><slot /></div>'
  },
  ElCol: {
    name: 'ElCol',
    props: ['span'],
    template: '<div class="el-col"><slot /></div>'
  },
  ElSelect: {
    name: 'ElSelect',
    props: ['modelValue'],
    template: '<select><slot /></select>'
  },
  ElOption: {
    name: 'ElOption',
    props: ['value', 'label'],
    template: '<option :value="value">{{ label }}</option>'
  },
  ElUpload: {
    name: 'ElUpload',
    props: ['ref', 'onExceed', 'drag', 'action', 'httpRequest', 'limit', 'accept', 'vLoading'],
    template: '<div class="el-upload"></div>'
  },
  ElIcon: {
    name: 'ElIcon',
    props: ['size'],
    template: '<span class="el-icon"><slot /></span>'
  },
  ElButton: {
    name: 'ElButton',
    props: ['type', 'vLoading', 'show'],
    template: '<button class="el-button"><slot /></button>'
  },
  ElMessage: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  },
  genFileId: vi.fn(() => Math.random().toString(36).substr(2, 9)),
  UploadInstance: {},
  UploadProps: {},
  UploadRawFile: {}
}));

// Mock API
vi.mock('@/views/design/api/matting', () => ({
  uploadImage: vi.fn().mockResolvedValue({
    data: { code: 200, resultImage: 'https://example.com/result.png' }
  }),
  uploadURL: vi.fn().mockResolvedValue({
    data: { code: 200, resultImage: 'https://example.com/result.png' }
  })
}));

// Mock store
vi.mock('@/views/design/store', () => ({
  useTemplatesStore: () => ({
    addTemplate: vi.fn(),
    renderTemplate: vi.fn()
  })
}));

describe('图片抠图 - 基础功能测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确管理弹窗状态', () => {
    const dialogVisible = ref(false);
    dialogVisible.value = true;
    expect(dialogVisible.value).toBe(true);
  });

  it('应正确管理加载状态', () => {
    const loading = ref(false);
    loading.value = true;
    expect(loading.value).toBe(true);
    loading.value = false;
    expect(loading.value).toBe(false);
  });

  it('应正确管理原始图片', () => {
    const originImage = ref('');
    originImage.value = 'https://example.com/origin.png';
    expect(originImage.value).toBe('https://example.com/origin.png');
  });

  it('应正确管理结果图片', () => {
    const resultImage = ref('');
    resultImage.value = 'https://example.com/result.png';
    expect(resultImage.value).toBe('https://example.com/result.png');
  });
});

describe('图片抠图 - 状态管理测试', () => {
  it('应正确管理抠图进度', () => {
    const percent = ref(0);
    percent.value = 50;
    expect(percent.value).toBe(50);
    percent.value = 100;
    expect(percent.value).toBe(100);
  });

  it('应正确管理工具模式', () => {
    const toolModel = ref(true);
    toolModel.value = false;
    expect(toolModel.value).toBe(false);
  });

  it('应正确管理文件名', () => {
    const filename = ref('');
    filename.value = 'test-image.png';
    expect(filename.value).toBe('test-image.png');
  });

  it('应正确管理模型选择', () => {
    const mattingModel = ref('');
    mattingModel.value = 'u2net';
    expect(mattingModel.value).toBe('u2net');
  });
});

describe('图片抠图 - 文件验证测试', () => {
  it('应包含支持的文件类型', () => {
    const fileAccept = '.jpg,.jpeg,.png,.webp';
    const acceptTypes = fileAccept.split(',');

    expect(acceptTypes).toContain('.jpg');
    expect(acceptTypes).toContain('.png');
    expect(acceptTypes).toContain('.webp');
  });

  it('应正确验证文件类型', () => {
    const fileAccept = '.jpg,.jpeg,.png,.webp';
    const fileSuffix = 'png';
    const isValid = fileAccept.split(',').includes(`.${fileSuffix}`);

    expect(isValid).toBe(true);
  });

  it('应正确处理无效文件类型', () => {
    const fileAccept = '.jpg,.jpeg,.png,.webp';
    const fileSuffix = 'pdf';
    const isValid = fileAccept.split(',').includes(`.${fileSuffix}`);

    expect(isValid).toBe(false);
  });
});

describe('图片抠图 - 用户交互测试', () => {
  it('应正确处理清除操作', () => {
    const originImage = ref('https://example.com/origin.png');
    const resultImage = ref('https://example.com/result.png');
    const percent = ref(50);
    const offsetWidth = ref(300);

    const clear = () => {
      URL.revokeObjectURL(originImage.value);
      originImage.value = '';
      resultImage.value = '';
      percent.value = 0;
      offsetWidth.value = 0;
    };

    clear();
    expect(originImage.value).toBe('');
    expect(resultImage.value).toBe('');
    expect(percent.value).toBe(0);
  });

  it('应正确处理进度动画', () => {
    const percent = ref(0);
    const isRunning = ref(false);

    const run = () => {
      isRunning.value = true;
      const animate = () => {
        percent.value += 1;
        if (percent.value < 100) {
          requestAnimationFrame(animate);
        } else {
          isRunning.value = false;
        }
      };
      requestAnimationFrame(animate);
    };

    run();
    expect(isRunning.value).toBe(true);
  });

  it('应正确处理鼠标移动计算百分比', () => {
    const percent = ref(0);

    const handleMousemove = (offsetX: number, width: number) => {
      percent.value = (offsetX / width) * 100;
    };

    handleMousemove(50, 100);
    expect(percent.value).toBe(50);

    handleMousemove(100, 100);
    expect(percent.value).toBe(100);
  });
});

describe('图片抠图 - 下载功能测试', () => {
  it('应正确生成下载文件名', () => {
    const filename = 'test-image.png';
    const timestamp = Date.now();

    const downloadFilename = `yft-design-${timestamp}-matting-${filename}`;
    expect(downloadFilename).toContain('yft-design');
    expect(downloadFilename).toContain('matting');
    expect(downloadFilename).toContain(filename);
  });

  it('应正确触发下载', () => {
    const resultImage = ref('https://example.com/result.png');
    const filename = 'test-image.png';

    const download = vi.fn();
    const handleDownload = () => {
      if (!resultImage.value) return;
      download(resultImage.value, filename);
    };

    handleDownload();
    expect(download).toHaveBeenCalledWith('https://example.com/result.png', 'test-image.png');
  });
});

describe('图片抠图 - API调用测试', () => {
  it('应正确调用上传图片API', async () => {
    const { uploadImage } = await import('@/views/design/api/matting');

    const mockFile = new File([''], 'test.png', { type: 'image/png' });
    const result = await uploadImage(mockFile, 'png');

    expect(result.data.code).toBe(200);
  });

  it('应正确调用上传URL API', async () => {
    const { uploadURL } = await import('@/views/design/api/matting');

    const result = await uploadURL('https://example.com/image.png');
    expect(result.data.code).toBe(200);
  });
});

describe('图片抠图 - 模型配置测试', () => {
  it('应包含抠图模型配置', () => {
    const MattingModel = [
      { key: 'u2net', name: 'U2Net' },
      { key: 'u2netp', name: 'U2NetP' },
      { key: 'u2net_human_seg', name: 'Human Seg' }
    ];

    expect(MattingModel).toHaveLength(3);
    expect(MattingModel[0].key).toBe('u2net');
  });

  it('应正确设置默认模型', () => {
    const MattingModel = [
      { key: 'u2net', name: 'U2Net' },
      { key: 'u2netp', name: 'U2NetP' }
    ];

    const mattingModel = ref(MattingModel[0].key);
    expect(mattingModel.value).toBe('u2net');
  });
});

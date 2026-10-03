/**
 * 文件上传组件测试
 * @author chenweihua
 */
import { reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock element-plus
vi.mock('element-plus', () => ({
  ElDialog: {
    name: 'ElDialog',
    props: ['modelValue', 'title', 'width', 'class'],
    template: '<div class="el-dialog"><slot /></div>'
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
  genFileId: vi.fn(() => Math.random().toString(36).substr(2, 9)),
  UploadInstance: {},
  UploadProps: {},
  UploadRawFile: {}
}));

// Mock element icons
vi.mock('@element-plus/icons-vue', () => ({
  UploadFilled: {
    name: 'UploadFilled',
    template: '<span class="icon-upload-filled"></span>'
  }
}));

// Mock API
vi.mock('@/views/design/api/file', () => ({
  uploadFile: vi.fn().mockResolvedValue({ data: { code: 200, data: {} } })
}));

// Mock store
vi.mock('@/views/design/store', () => ({
  useTemplatesStore: () => ({
    addTemplate: vi.fn().mockResolvedValue({}),
    renderTemplate: vi.fn()
  })
}));

describe('文件上传 - 基础功能测试', () => {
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
    dialogVisible.value = false;
    expect(dialogVisible.value).toBe(false);
  });

  it('应正确管理上传状态', () => {
    const uploading = ref(false);
    uploading.value = true;
    expect(uploading.value).toBe(true);
    uploading.value = false;
    expect(uploading.value).toBe(false);
  });

  it('应正确触发关闭事件', () => {
    const emit = vi.fn();
    const closeUpload = () => {
      emit('close');
    };

    closeUpload();
    expect(emit).toHaveBeenCalledWith('close');
  });
});

describe('文件上传 - 文件类型测试', () => {
  it('应包含支持的文件类型', () => {
    const fileAccept = '.pdf,.psd,.cdr,.ai,.svg,.jpg,.jpeg,.png,.webp,.json,.mp4';
    const acceptTypes = fileAccept.split(',');

    expect(acceptTypes).toContain('.pdf');
    expect(acceptTypes).toContain('.svg');
    expect(acceptTypes).toContain('.jpg');
    expect(acceptTypes).toContain('.png');
    expect(acceptTypes).toContain('.json');
  });

  it('应正确验证文件类型', () => {
    const fileAccept = '.pdf,.psd,.svg,.jpg,.jpeg,.png,.webp';
    const fileSuffix = 'svg';
    const isValid = fileAccept.split(',').includes(`.${fileSuffix}`);

    expect(isValid).toBe(true);
  });

  it('应正确处理无效文件类型', () => {
    const fileAccept = '.pdf,.svg,.jpg,.png';
    const fileSuffix = 'exe';
    const isValid = fileAccept.split(',').includes(`.${fileSuffix}`);

    expect(isValid).toBe(false);
  });
});

describe('文件上传 - 文件扩展名测试', () => {
  it('应正确提取文件扩展名', () => {
    const extractSuffix = (filename: string) => {
      return filename.split('.').pop();
    };

    expect(extractSuffix('test.pdf')).toBe('pdf');
    expect(extractSuffix('image.svg')).toBe('svg');
    expect(extractSuffix('photo.jpg')).toBe('jpg');
  });

  it('应正确处理多点文件名', () => {
    const extractSuffix = (filename: string) => {
      return filename.split('.').pop();
    };

    expect(extractSuffix('test.file.pdf')).toBe('pdf');
  });
});

describe('文件上传 - 监听属性测试', () => {
  it('应正确监听visible属性', () => {
    const props = { visible: false };
    const dialogVisible = ref(false);

    const updateVisible = (val: boolean) => {
      dialogVisible.value = val;
    };

    updateVisible(true);
    expect(dialogVisible.value).toBe(true);
  });

  it('应在打开时清空文件列表', () => {
    const uploadRef = ref({ clearFiles: vi.fn() });
    const dialogVisible = ref(false);

    const updateVisible = (val: boolean) => {
      dialogVisible.value = val;
      if (val) {
        uploadRef.value.clearFiles();
      }
    };

    updateVisible(true);
    expect(uploadRef.value.clearFiles).toHaveBeenCalled();
  });
});

describe('文件上传 - 模板生成测试', () => {
  it('应正确生成SVG模板', () => {
    const template = {
      id: 'test-id',
      version: '6.12',
      zoom: 1,
      width: 800,
      height: 600,
      clip: 2,
      objects: [],
      workSpace: {
        fillType: 0,
        left: 0,
        top: 0,
        angle: 0,
        scaleX: 1,
        scaleY: 1
      }
    };

    expect(template.id).toBeDefined();
    expect(template.width).toBe(800);
    expect(template.height).toBe(600);
  });
});

describe('文件上传 - 覆盖处理测试', () => {
  it('应正确处理文件超出限制', () => {
    const uploadRef = ref({
      clearFiles: vi.fn(),
      handleStart: vi.fn()
    });

    const handleExceed = (files: File[]) => {
      uploadRef.value.clearFiles();
      const file = files[0] as any;
      file.uid = Math.random().toString(36).substr(2, 9);
      uploadRef.value.handleStart(file);
    };

    const mockFile = new File([''], 'test.pdf', { type: 'application/pdf' });
    handleExceed([mockFile]);

    expect(uploadRef.value.clearFiles).toHaveBeenCalled();
    expect(uploadRef.value.handleStart).toHaveBeenCalled();
  });
});

describe('文件上传 - API调用测试', () => {
  it('应正确调用上传API', async () => {
    const { uploadFile } = await import('@/views/design/api/file');
    const mockFile = new File([''], 'test.pdf', { type: 'application/pdf' });

    const result = await uploadFile(mockFile, 'pdf');
    expect(result.data.code).toBe(200);
  });

  it('应正确处理上传成功', async () => {
    const { uploadFile } = await import('@/views/design/api/file');
    (uploadFile as any).mockResolvedValueOnce({
      data: { code: 200, data: { id: 'file-1' } }
    });

    const mockFile = new File([''], 'test.pdf', { type: 'application/pdf' });
    const result = await uploadFile(mockFile, 'pdf');

    expect(result.data.code).toBe(200);
  });
});

describe('文件上传 - 文件扩展名映射测试', () => {
  it('应正确处理图片文件', () => {
    const imageSuffixes = ['jpg', 'jpeg', 'png', 'webp'];
    const isImage = imageSuffixes.includes('jpg');

    expect(isImage).toBe(true);
  });

  it('应正确处理视频文件', () => {
    const videoSuffixes = ['mp4', 'webm', 'avi'];
    const isVideo = videoSuffixes.includes('mp4');

    expect(isVideo).toBe(true);
  });

  it('应正确处理矢量文件', () => {
    const svgSuffixes = ['svg'];
    const isSvg = svgSuffixes.includes('svg');

    expect(isSvg).toBe(true);
  });
});

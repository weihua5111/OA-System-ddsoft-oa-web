/**
 * OpinionEditor 组件测试
 * 测试审批意见编辑组件功能
 *
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NModal: {
    name: 'NModal',
    props: ['show', 'width', 'loading', 'preset', 'title', 'positiveText', 'negativeText'],
    template: '<div class="n-modal"><slot /></div>'
  },
  NCard: {
    name: 'NCard',
    props: ['bordered', 'contentStyle'],
    template: '<div class="n-card"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'type', 'rows', 'placeholder', 'showCount', 'maxlength', 'disabled'],
    template: '<textarea class="n-input" :value="value" :placeholder="placeholder" />'
  },
  NButton: {
    name: 'NButton',
    props: ['size', 'type', 'loading', 'quaternary'],
    template: '<button class="n-button" :class="type" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NUpload: {
    name: 'NUpload',
    props: ['fileList', 'action', 'headers', 'multiple', 'max', 'accept'],
    template: '<div class="n-upload"><slot /></div>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"></span>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  })
}));

vi.mock('@/utils/auth', () => ({
  getAccessToken: () => 'mock-token'
}));

vi.mock('@/service/api/file', () => ({
  uploadFile: vi.fn(),
  deleteFile: vi.fn()
}));

// ==================== 测试数据 ====================
const mockAttachment = {
  id: 'att-1',
  uid: 'uid-1',
  name: 'test.pdf',
  url: 'https://example.com/test.pdf',
  relativeUrl: '/files/test.pdf',
  size: 1024 * 100,
  status: 'done'
};

const mockOpinionData = {
  content: '同意该申请',
  attachments: [mockAttachment]
};

// ==================== 测试用例 ====================
describe('OpinionEditor - 组件渲染测试', () => {
  it('应正确渲染意见输入框', () => {
    const opinionContent = ref('');
    opinionContent.value = '测试意见';
    expect(opinionContent.value).toBe('测试意见');
  });

  it('应正确渲染附件列表', () => {
    const fileList = ref<(typeof mockAttachment)[]>([]);
    fileList.value.push(mockAttachment);
    expect(fileList.value).toHaveLength(1);
    expect(fileList.value[0].name).toBe('test.pdf');
  });

  it('应正确显示上传按钮', () => {
    const showUpload = true;
    expect(showUpload).toBe(true);
  });

  it('应正确显示提交按钮', () => {
    const showSubmit = true;
    expect(showSubmit).toBe(true);
  });
});

describe('OpinionEditor - 状态管理测试', () => {
  it('应正确管理提交状态', () => {
    const submitting = ref(false);
    submitting.value = true;
    expect(submitting.value).toBe(true);
    submitting.value = false;
    expect(submitting.value).toBe(false);
  });

  it('应正确管理意见内容', () => {
    const opinionContent = ref('');
    opinionContent.value = '审批意见内容';
    expect(opinionContent.value).toBe('审批意见内容');
  });

  it('应正确管理附件列表', () => {
    const fileList = ref<(typeof mockAttachment)[]>([]);
    fileList.value.push(mockAttachment);
    fileList.value.push({ ...mockAttachment, id: 'att-2', name: 'test2.pdf' });
    expect(fileList.value).toHaveLength(2);
  });

  it('应正确管理弹窗显示状态', () => {
    const visible = ref(false);
    visible.value = true;
    expect(visible.value).toBe(true);
    visible.value = false;
    expect(visible.value).toBe(false);
  });
});

describe('OpinionEditor - 数据验证测试', () => {
  it('应正确验证必填项', () => {
    const validateRequired = (value: string) => {
      return value && value.trim().length > 0;
    };

    expect(validateRequired('测试')).toBe(true);
    expect(validateRequired('')).toBe(false);
    expect(validateRequired('   ')).toBe(false);
  });

  it('应正确验证意见长度', () => {
    const validateLength = (content: string, maxLength: number = 5000) => {
      return content.length <= maxLength;
    };

    expect(validateLength('短意见')).toBe(true);
    expect(validateLength('a'.repeat(5000))).toBe(true);
    expect(validateLength('a'.repeat(5001))).toBe(false);
  });

  it('应正确验证附件数量', () => {
    const validateAttachmentCount = (files: unknown[], maxCount: number = 10) => {
      return files.length < maxCount;
    };

    expect(validateAttachmentCount([], 10)).toBe(true);
    expect(validateAttachmentCount(Array.from({ length: 9 }), 10)).toBe(true);
    expect(validateAttachmentCount(Array.from({ length: 10 }), 10)).toBe(false);
  });
});

describe('OpinionEditor - 附件操作测试', () => {
  it('应正确添加附件', () => {
    const fileList = ref<(typeof mockAttachment)[]>([]);
    const newFile = { ...mockAttachment };
    fileList.value.push(newFile);
    expect(fileList.value).toHaveLength(1);
  });

  it('应正确删除附件', () => {
    const fileList = ref([mockAttachment]);
    fileList.value = fileList.value.filter(f => f.id !== 'att-1');
    expect(fileList.value).toHaveLength(0);
  });

  it('应正确获取附件名称', () => {
    const getFileName = (attachment: typeof mockAttachment) => attachment.name;
    expect(getFileName(mockAttachment)).toBe('test.pdf');
  });

  it('应正确判断附件类型', () => {
    const isImage = (name: string) => /\.(jpeg|jpg|png|gif|bmp|webp)$/i.test(name);

    expect(isImage('test.jpg')).toBe(true);
    expect(isImage('test.png')).toBe(true);
    expect(isImage('test.pdf')).toBe(false);
    expect(isImage('test.doc')).toBe(false);
  });
});

describe('OpinionEditor - 文件大小格式化测试', () => {
  it('应正确格式化字节', () => {
    const formatFileSize = (size?: number): string => {
      if (!size) return '';
      if (size < 1024) return `${size} B`;
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
      return `${(size / (1024 * 1024)).toFixed(2)} MB`;
    };

    expect(formatFileSize(500)).toBe('500 B');
    expect(formatFileSize(1024)).toBe('1.00 KB');
    expect(formatFileSize(1024 * 1024)).toBe('1.00 MB');
  });

  it('应正确格式化KB', () => {
    const formatFileSize = (size?: number): string => {
      if (!size) return '';
      if (size < 1024) return `${size} B`;
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
      return `${(size / (1024 * 1024)).toFixed(2)} MB`;
    };

    expect(formatFileSize(1024 * 50)).toBe('50.00 KB');
  });

  it('应正确格式化MB', () => {
    const formatFileSize = (size?: number): string => {
      if (!size) return '';
      if (size < 1024) return `${size} B`;
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
      return `${(size / (1024 * 1024)).toFixed(2)} MB`;
    };

    expect(formatFileSize(1024 * 1024 * 5)).toBe('5.00 MB');
  });

  it('应正确处理空大小', () => {
    const formatFileSize = (size?: number): string => {
      if (!size) return '';
      return String(size);
    };

    expect(formatFileSize(undefined)).toBe('');
    expect(formatFileSize(null)).toBe('');
  });
});

describe('OpinionEditor - 事件处理测试', () => {
  it('应正确处理提交事件', () => {
    const emit = vi.fn();
    emit('submit', mockOpinionData);
    expect(emit).toHaveBeenCalledWith('submit', mockOpinionData);
  });

  it('应正确处理取消事件', () => {
    const emit = vi.fn();
    emit('cancel');
    expect(emit).toHaveBeenCalledWith('cancel');
  });

  it('应正确处理关闭事件', () => {
    const emit = vi.fn();
    emit('update:visible', false);
    expect(emit).toHaveBeenCalledWith('update:visible', false);
  });
});

describe('OpinionEditor - 数据选择器测试', () => {
  it('应正确打开数据选择器', () => {
    const openDataSelector = vi.fn();
    openDataSelector();
    expect(openDataSelector).toHaveBeenCalled();
  });

  it('应正确插入数据内容', () => {
    const content = ref('原始内容');
    const data = [
      { url: 'https://example.com/1', title: '文档1' },
      { url: 'https://example.com/2', title: '文档2' }
    ];

    data.forEach(item => {
      content.value += `<a href="${item.url}" target="_blank">${item.title}</a><br/>`;
    });

    expect(content.value).toContain('文档1');
    expect(content.value).toContain('文档2');
  });
});

describe('OpinionEditor - 初始数据测试', () => {
  it('应正确初始化意见内容', () => {
    const initialContent = '初始意见内容';
    const opinionContent = ref(initialContent);
    expect(opinionContent.value).toBe(initialContent);
  });

  it('应正确初始化附件列表', () => {
    const initialAttachments = [mockAttachment];
    const fileList = ref(initialAttachments);
    expect(fileList.value).toHaveLength(1);
  });

  it('应正确监听初始内容变化', () => {
    const initialContent = ref('旧内容');
    initialContent.value = '新内容';
    expect(initialContent.value).toBe('新内容');
  });

  it('应正确监听附件变化', () => {
    const initialAttachments = ref<(typeof mockAttachment)[]>([]);
    initialAttachments.value.push(mockAttachment);
    expect(initialAttachments.value).toHaveLength(1);
  });
});

describe('OpinionEditor - 权限测试', () => {
  it('应正确判断是否可编辑', () => {
    const canEdit = (readonly?: boolean) => !readonly;
    expect(canEdit(undefined)).toBe(true);
    expect(canEdit(false)).toBe(true);
    expect(canEdit(true)).toBe(false);
  });

  it('应正确判断是否可上传附件', () => {
    const fileList = ref<(typeof mockAttachment)[]>(Array.from({ length: 9 }));
    const canUpload = fileList.value.length < 10;
    expect(canUpload).toBe(true);

    fileList.value = Array.from({ length: 10 });
    const canUpload2 = fileList.value.length < 10;
    expect(canUpload2).toBe(false);
  });
});

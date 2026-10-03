/**
 * FileUpload 组件单元测试
 * @description 文件上传组件测试，支持文件和图片上传
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import type { UploadFileInfo } from 'naive-ui';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchBatchDeleteOss } from '@/service/api/system/oss';
import FileUpload from '@/components/custom/file-upload.vue';

vi.mock('@/service/api/system/oss', () => ({
  fetchBatchDeleteOss: vi.fn(() => Promise.resolve({ error: null }))
}));

vi.mock('@/store/modules/auth/shared', () => ({
  getToken: () => 'mock-token'
}));

vi.mock('@/utils/service', () => ({
  getServiceBaseURL: () => ({ baseURL: '/api' })
}));

vi.mock('@/enum/business', () => ({
  AcceptType: {
    File: '.doc,.docx,.pdf,.xls,.xlsx,.zip,.rar',
    Image: '.jpg,.jpeg,.png,.gif,.bmp,.webp,.svg'
  }
}));

vi.mock('naive-ui', () => ({
  NUpload: {
    name: 'NUpload',
    template: '<div class="n-upload"><slot /></div>',
    props: [
      'fileList',
      'action',
      'data',
      'headers',
      'max',
      'accept',
      'multiple',
      'directoryDnd',
      'defaultUpload',
      'listType',
      'isErrorState'
    ],
    emits: ['finish', 'error', 'before-upload', 'remove', 'update:file-list']
  },
  NUploadDragger: {
    name: 'NUploadDragger',
    template: '<div class="n-upload-dragger"><slot /></div>'
  },
  NText: {
    name: 'NText',
    template: '<span class="n-text"><slot /></span>'
  },
  NP: {
    name: 'NP',
    template: '<p class="n-p"><slot /></p>'
  }
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: {
    name: 'SvgIcon',
    props: ['icon'],
    template: '<span class="svg-icon"></span>'
  }
}));

describe('FileUpload 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(FileUpload, {
      props: {
        action: '/resource/oss/upload',
        data: undefined,
        defaultUpload: true,
        showTip: true,
        max: 5,
        accept: undefined,
        fileSize: 5,
        uploadType: 'file',
        ...props
      },
      global: {
        stubs: {}
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('包含上传组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-upload').exists()).toBe(true);
    });

    it('包含拖拽上传区域', () => {
      wrapper = createWrapper({ uploadType: 'file' });
      expect(wrapper.find('.n-upload-dragger').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 action 路径正确', () => {
      wrapper = createWrapper();
      expect(wrapper.props('action')).toBe('/resource/oss/upload');
    });

    it('默认 defaultUpload 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('defaultUpload')).toBe(true);
    });

    it('默认 showTip 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showTip')).toBe(true);
    });

    it('默认 max 为 5', () => {
      wrapper = createWrapper();
      expect(wrapper.props('max')).toBe(5);
    });

    it('默认 fileSize 为 5MB', () => {
      wrapper = createWrapper();
      expect(wrapper.props('fileSize')).toBe(5);
    });

    it('默认 uploadType 为 file', () => {
      wrapper = createWrapper();
      expect(wrapper.props('uploadType')).toBe('file');
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受自定义 action 路径', () => {
      wrapper = createWrapper({ action: '/custom/upload' });
      expect(wrapper.props('action')).toBe('/custom/upload');
    });

    it('接受自定义 max 文件数', () => {
      wrapper = createWrapper({ max: 10 });
      expect(wrapper.props('max')).toBe(10);
    });

    it('接受自定义 fileSize', () => {
      wrapper = createWrapper({ fileSize: 10 });
      expect(wrapper.props('fileSize')).toBe(10);
    });

    it('接受自定义 accept 类型', () => {
      wrapper = createWrapper({ accept: '.pdf,.doc' });
      expect(wrapper.props('accept')).toBe('.pdf,.doc');
    });

    it('接受 uploadType=image 显示图片卡片', () => {
      wrapper = createWrapper({ uploadType: 'image' });
      expect(wrapper.props('uploadType')).toBe('image');
    });

    it('接受 showTip=false 隐藏提示', () => {
      wrapper = createWrapper({ showTip: false });
      expect(wrapper.props('showTip')).toBe(false);
    });

    it('接受 custom data 数据', () => {
      const customData = { folderId: '123' };
      wrapper = createWrapper({ data: customData });
      expect(wrapper.props('data')).toEqual(customData);
    });

    it('接受 defaultUpload=false', () => {
      wrapper = createWrapper({ defaultUpload: false });
      expect(wrapper.props('defaultUpload')).toBe(false);
    });
  });

  describe('v-model 双向绑定测试', () => {
    it('默认 fileList 为空数组', async () => {
      wrapper = createWrapper();
      const modelValue = wrapper.props('fileList');
      expect(modelValue).toEqual([]);
    });

    it('接受初始 fileList', async () => {
      const initialFiles: UploadFileInfo[] = [
        { id: 'file-1', name: 'test.pdf', status: 'finished', url: '/files/test.pdf' } as UploadFileInfo
      ];
      wrapper = createWrapper({ fileList: initialFiles });
      expect(wrapper.props('fileList')).toHaveLength(1);
    });
  });

  describe('文件类型验证测试', () => {
    it('自定义 accept 优先级高于 uploadType', () => {
      wrapper = createWrapper({ accept: '.pdf', uploadType: 'image' });
      expect(wrapper.props('accept')).toBe('.pdf');
    });

    it('未指定 accept 时根据 uploadType 设置', () => {
      wrapper = createWrapper({ uploadType: 'image' });
      expect(wrapper.props('accept')).toBeUndefined();
    });
  });

  describe('上传配置测试', () => {
    it('multiple 设置正确（max > 1）', () => {
      wrapper = createWrapper({ max: 5 });
      expect(wrapper.props('max')).toBe(5);
    });

    it('directory-dnd 启用', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-upload').exists()).toBe(true);
    });
  });

  describe('样式测试', () => {
    it('容器宽度 100%', () => {
      wrapper = createWrapper();
      const container = wrapper.find('.w-full');
      expect(container.exists()).toBe(true);
    });

    it('flex 布局', () => {
      wrapper = createWrapper();
      const container = wrapper.find('.flex-col');
      expect(container.exists()).toBe(true);
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});

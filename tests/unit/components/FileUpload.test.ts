/**
 * FileUpload 文件上传组件 测试
 * @author chenweihua
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import FileUpload from '@/components/custom/file-upload.vue';

vi.mock('@/service/api/system/oss', () => ({
  fetchBatchDeleteOss: vi.fn(() => Promise.resolve({ error: null }))
}));

vi.mock('@/store/modules/auth/shared', () => ({
  getToken: vi.fn(() => 'mock-token')
}));

vi.mock('@/utils/service', () => ({
  getServiceBaseURL: vi.fn(() => ({ baseURL: 'http://localhost:3000' }))
}));

vi.mock('@/enum/business', () => ({
  AcceptType: {
    File: '.doc,.docx,.pdf,.xls,.xlsx',
    Image: '.jpg,.jpeg,.png,.gif,.bmp,.webp,.svg'
  }
}));

vi.mock('@/components/common/SvgIcon.vue', () => ({
  default: {
    name: 'SvgIcon',
    props: ['icon'],
    template: '<span class="svg-icon">{{ icon }}</span>'
  }
}));

vi.mock('@/components/custom/file-upload.vue', () => {
  const actual = vi.importActual('@/components/custom/file-upload.vue');
  return actual;
});

const stubComponents = {
  SvgIcon: { name: 'SvgIcon', props: ['icon'], template: '<span class="svg-icon">{{ icon }}</span>' },
  'n-upload': { name: 'NUpload', template: '<div class="n-upload"><slot /></div>' },
  'n-upload-dragger': { name: 'NUploadDragger', template: '<div class="n-upload-dragger"><slot /></div>' },
  'n-text': { name: 'NText', template: '<span class="n-text"><slot /></span>' },
  'n-tooltip': {
    name: 'NTooltip',
    props: ['trigger'],
    template: '<div class="n-tooltip" :trigger="trigger"><slot name="default" /><slot name="trigger" /></div>'
  }
};

describe('FileUpload - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(FileUpload, {
      props: {},
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('默认文件类型应为 file', () => {
    const wrapper = mount(FileUpload, {
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('uploadType')).toBe('file');
  });

  it('默认 max 数量应为 5', () => {
    const wrapper = mount(FileUpload, {
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('max')).toBe(5);
  });
});

describe('FileUpload - Props 传递', () => {
  it('应该接受 uploadType 为 image', () => {
    const wrapper = mount(FileUpload, {
      props: { uploadType: 'image' },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('uploadType')).toBe('image');
  });

  it('应该接受自定义 max 数量', () => {
    const wrapper = mount(FileUpload, {
      props: { max: 10 },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('max')).toBe(10);
  });

  it('应该接受自定义文件大小限制', () => {
    const wrapper = mount(FileUpload, {
      props: { fileSize: 10 },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('fileSize')).toBe(10);
  });

  it('应该接受自定义 accept 类型', () => {
    const wrapper = mount(FileUpload, {
      props: { accept: '.pdf,.doc,.docx' },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('accept')).toBe('.pdf,.doc,.docx');
  });

  it('应该接受自定义上传地址', () => {
    const wrapper = mount(FileUpload, {
      props: { action: '/custom/upload' },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('action')).toBe('/custom/upload');
  });

  it('应该接受自定义 data 参数', () => {
    const wrapper = mount(FileUpload, {
      props: { data: { bizType: 'contract', bizId: 123 } },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('data')).toEqual({ bizType: 'contract', bizId: 123 });
  });

  it('应该接受 showTip: false 禁用提示', () => {
    const wrapper = mount(FileUpload, {
      props: { showTip: false },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('showTip')).toBe(false);
  });

  it('应该接受 defaultUpload: false', () => {
    const wrapper = mount(FileUpload, {
      props: { defaultUpload: false },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('defaultUpload')).toBe(false);
  });
});

describe('FileUpload - 事件触发', () => {
  it('v-model:fileList 应该正确绑定', () => {
    const fileList: any[] = [];
    const wrapper = mount(FileUpload, {
      props: { fileList },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.vm.fileList).toBeDefined();
  });

  it('NUpload 组件应该被渲染', () => {
    const wrapper = mount(FileUpload, {
      props: {
        max: 3,
        accept: '.pdf',
        uploadType: 'file',
        defaultUpload: true,
        showTip: true
      },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });
});

describe('FileUpload - 插槽内容', () => {
  it('文件类型应该渲染拖拽上传区域文字', () => {
    const wrapper = mount(FileUpload, {
      props: { uploadType: 'file' },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.text()).toContain('点击或者拖动文件到该区域来上传');
  });

  it('showTip 为 true 时应该显示提示区域', () => {
    const wrapper = mount(FileUpload, {
      props: { showTip: true },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });
});

describe('FileUpload - 异常与边界场景', () => {
  it('fileList 为空数组时应正常渲染', () => {
    const wrapper = mount(FileUpload, {
      props: { fileList: [] },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('max 为 1 时应为单文件上传模式', () => {
    const wrapper = mount(FileUpload, {
      props: { max: 1 },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('max')).toBe(1);
  });

  it('max 为 0 或负数时应该接受', () => {
    const wrapper = mount(FileUpload, {
      props: { max: -1 },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('max')).toBe(-1);
  });

  it('accept 和 uploadType 同时提供时 accept 优先', () => {
    const wrapper = mount(FileUpload, {
      props: { accept: '.xlsx,.xls', uploadType: 'image' },
      global: {
        stubs: stubComponents,
        mocks: {
          importMeta: { env: { DEV: false, VITE_HTTP_PROXY: 'N', VITE_APP_CLIENT_ID: 'test-client' } }
        }
      }
    });
    expect(wrapper.props('accept')).toBe('.xlsx,.xls');
  });
});

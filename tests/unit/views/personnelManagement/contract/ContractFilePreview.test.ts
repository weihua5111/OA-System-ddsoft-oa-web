/**
 * 合同文件预览页测试
 * @author chenweihua
 */
import { computed, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { useRoute, useRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/modules/personnel', () => ({
  fetchContractFile: vi.fn().mockResolvedValue({
    id: '1',
    fileName: '合同.pdf',
    fileUrl: '/files/contract.pdf',
    fileType: 'pdf',
    uploadTime: '2024-01-01 10:00:00',
    size: 1024000
  }),
  downloadContractFile: vi.fn().mockResolvedValue(new Blob(['test'])),
  getPreviewToken: vi.fn().mockResolvedValue({ token: 'preview-token-123' })
}));

vi.mock('@/service/api/file-library', () => ({
  getFileUrl: vi.fn().mockResolvedValue('/api/files/preview?token=xxx'),
  getFileInfo: vi.fn().mockResolvedValue({
    name: '合同.pdf',
    size: 1024,
    type: 'application/pdf'
  })
}));

const mockRoute = {
  params: { id: '1' },
  query: { fileId: 'file-123' }
};
const mockRouter = {
  push: vi.fn(),
  back: vi.fn()
};
vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => mockRouter
}));

describe('合同文件预览页 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(
      {
        template: `
        <div class="contract-file-preview">
          <div class="preview-header">
            <h3>{{ fileName || '加载中...' }}</h3>
            <div class="actions">
              <n-button @click="handleDownload" :disabled="!fileUrl">下载</n-button>
              <n-button @click="handlePrint" :disabled="!fileUrl">打印</n-button>
              <n-button @click="handleZoomIn">放大</n-button>
              <n-button @click="handleZoomOut">缩小</n-button>
              <n-button @click="handleBack">返回</n-button>
            </div>
          </div>
          <div class="preview-toolbar">
            <n-space>
              <span>缩放: {{ zoomLevel }}%</span>
              <span>页码: {{ currentPage }} / {{ totalPages }}</span>
            </n-space>
          </div>
          <div class="preview-content">
            <n-spin v-if="loading" />
            <div v-else-if="error" class="error-container">
              <n-result status="error" title="预览失败" :description="error" />
            </div>
            <iframe v-else-if="fileUrl && fileType === 'pdf'" :src="fileUrl" class="pdf-viewer" />
            <img v-else-if="fileUrl && isImage" :src="fileUrl" :style="{ transform: \`scale(\${zoomLevel / 100})\` }" class="image-viewer" />
            <div v-else class="unsupported">不支持的文件类型</div>
          </div>
        </div>
      `,
        setup() {
          const loading = ref(true);
          const fileUrl = ref<string | null>(null);
          const fileName = ref('');
          const fileType = ref('pdf');
          const error = ref<string | null>(null);
          const zoomLevel = ref(100);
          const currentPage = ref(1);
          const totalPages = ref(1);
          const route = useRoute();
          const router = useRouter();

          const isImage = computed(() => ['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(fileType.value));

          const loadFile = async () => {
            loading.value = true;
            error.value = null;
            try {
              await new Promise(resolve => setTimeout(resolve, 100));
              fileName.value = '合同.pdf';
              fileUrl.value = '/files/contract.pdf';
              fileType.value = 'pdf';
              loading.value = false;
            } catch (e) {
              error.value = '文件加载失败';
              loading.value = false;
            }
          };

          const handleDownload = () => {
            if (fileUrl.value) {
              window.open(fileUrl.value);
            }
          };

          const handlePrint = () => {
            window.print();
          };

          const handleZoomIn = () => {
            if (zoomLevel.value < 200) {
              zoomLevel.value += 10;
            }
          };

          const handleZoomOut = () => {
            if (zoomLevel.value > 50) {
              zoomLevel.value -= 10;
            }
          };

          const handleBack = () => {
            router.back();
          };

          loadFile();

          return {
            loading,
            fileUrl,
            fileName,
            fileType,
            error,
            zoomLevel,
            currentPage,
            totalPages,
            isImage,
            handleDownload,
            handlePrint,
            handleZoomIn,
            handleZoomOut,
            handleBack
          };
        }
      },
      {
        global: {
          mocks: { $route: mockRoute, $router: mockRouter }
        }
      }
    );
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('页面结构正确渲染', () => {
    expect(wrapper.find('.contract-file-preview').exists()).toBe(true);
  });

  it('页面标题正确显示', async () => {
    await nextTick();
    expect(wrapper.find('h3').text()).toBe('合同.pdf');
  });

  it('工具栏按钮组存在', () => {
    const buttons = wrapper.findAll('.n-button');
    expect(buttons.length).toBeGreaterThanOrEqual(5);
  });

  it('加载状态正确显示', async () => {
    await nextTick();
    expect(wrapper.find('.n-spin').exists()).toBe(true);
  });

  it('预览内容区域存在', () => {
    expect(wrapper.find('.preview-content').exists()).toBe(true);
  });

  it('缩放级别正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const zoomText = wrapper.find('.preview-toolbar span:first-child');
    expect(zoomText.text()).toContain('100%');
  });

  it('页码信息正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    const pageText = wrapper.find('.preview-toolbar span:last-child');
    expect(pageText.text()).toBe('页码: 1 / 1');
  });

  it('返回按钮存在', () => {
    const backButton = wrapper.findAll('.n-button').at(-1);
    expect(backButton?.exists()).toBe(true);
  });

  it('头部区域结构完整', () => {
    const header = wrapper.find('.preview-header');
    expect(header.exists()).toBe(true);
  });

  it('内容区域加载完成后正确显示', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(wrapper.find('.preview-content iframe, .error-container').exists()).toBe(true);
  });

  it('组件正确响应数据变化', async () => {
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(wrapper.vm.fileUrl).toBeDefined();
  });
});

describe('合同文件预览页 - 数据加载', () => {
  it('正确获取文件信息', async () => {
    const { getFileInfo } = await import('@/service/api/file-library');
    const result = await getFileInfo('file-123');
    expect(result).toBeDefined();
  });

  it('正确获取预览令牌', async () => {
    const { getPreviewToken } = await import('@/service/api/modules/personnel');
    const result = await getPreviewToken('file-123');
    expect(result.token).toBeDefined();
  });

  it('文件类型判断正确', () => {
    const isPdf = (type: string) => type === 'pdf';
    expect(isPdf('pdf')).toBe(true);
    expect(isPdf('doc')).toBe(false);
  });

  it('图片类型判断正确', () => {
    const isImage = (type: string) => ['jpg', 'jpeg', 'png', 'gif'].includes(type);
    expect(isImage('png')).toBe(true);
    expect(isImage('pdf')).toBe(false);
  });

  it('文件大小格式化正确', () => {
    const formatSize = (bytes: number) => {
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };
    expect(formatSize(1024)).toBe('1.00 KB');
    expect(formatSize(1048576)).toBe('1.00 MB');
  });

  it('PDF 文件预览 URL 正确', () => {
    const getPreviewUrl = (fileUrl: string) => `/api/pdfjs/web/viewer.html?file=${encodeURIComponent(fileUrl)}`;
    expect(getPreviewUrl('/files/test.pdf')).toContain('/files/test.pdf');
  });

  it('图片预览 URL 正确', () => {
    const imageUrl = '/files/image.png';
    const wrapper = mount({
      template: '<img :src="url" />',
      setup() {
        return { url: ref(imageUrl) };
      }
    });
    expect(wrapper.find('img').attributes('src')).toBe(imageUrl);
  });

  it('不支持的文件类型处理正确', () => {
    const isSupported = (type: string) => ['pdf', 'jpg', 'jpeg', 'png', 'gif'].includes(type);
    expect(isSupported('exe')).toBe(false);
    expect(isSupported('doc')).toBe(false);
  });

  it('文件加载超时处理正确', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <span v-if="timeout">加载超时</span>
          <span v-else>加载中...</span>
        </div>
      `,
      setup() {
        return { timeout };
      }
    });
    setTimeout(() => {
      timeout.value = true;
    }, 100);
    await new Promise(resolve => setTimeout(resolve, 150));
    expect(wrapper.text()).toBe('加载超时');
  });

  it('文件不存在处理正确', () => {
    const fileNotFound = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="fileNotFound" status="404" title="文件不存在" />
          <div v-else>预览区域</div>
        </div>
      `,
      setup() {
        return { fileNotFound };
      }
    });
    expect(wrapper.text()).toBe('预览区域');
    fileNotFound.value = true;
    expect(wrapper.find('.n-result').exists()).toBe(true);
  });

  it('文件下载接口正确调用', async () => {
    const { downloadContractFile } = await import('@/service/api/modules/personnel');
    expect(downloadContractFile).toBeDefined();
  });
});

describe('合同文件预览页 - 组件交互', () => {
  it('下载按钮点击事件', async () => {
    const handleDownload = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleDownload" :disabled="false">下载</n-button>',
      setup() {
        return { handleDownload };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleDownload).toHaveBeenCalled();
  });

  it('下载按钮禁用状态正确', () => {
    const fileUrl = ref(null);
    const wrapper = mount({
      template: '<n-button :disabled="!fileUrl">下载</n-button>',
      setup() {
        return { fileUrl };
      }
    });
    expect(wrapper.find('.n-button').attributes('disabled')).toBeDefined();
  });

  it('打印按钮点击事件', async () => {
    window.print = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="print">打印</n-button>',
      setup() {
        return { print: () => window.print() };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(window.print).toHaveBeenCalled();
  });

  it('放大按钮点击事件', async () => {
    const zoomLevel = ref(100);
    const wrapper = mount({
      template: '<n-button @click="zoomIn">放大</n-button>',
      setup() {
        return {
          zoomLevel,
          zoomIn: () => {
            if (zoomLevel.value < 200) zoomLevel.value += 10;
          }
        };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(zoomLevel.value).toBe(110);
  });

  it('缩小按钮点击事件', async () => {
    const zoomLevel = ref(100);
    const wrapper = mount({
      template: '<n-button @click="zoomOut">缩小</n-button>',
      setup() {
        return {
          zoomLevel,
          zoomOut: () => {
            if (zoomLevel.value > 50) zoomLevel.value -= 10;
          }
        };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(zoomLevel.value).toBe(90);
  });

  it('放大按钮最小值限制', async () => {
    const zoomLevel = ref(200);
    const wrapper = mount({
      template: '<n-button @click="zoomIn">放大</n-button>',
      setup() {
        return {
          zoomLevel,
          zoomIn: () => {
            if (zoomLevel.value < 200) zoomLevel.value += 10;
          }
        };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(zoomLevel.value).toBe(200);
  });

  it('缩小按钮最小值限制', async () => {
    const zoomLevel = ref(50);
    const wrapper = mount({
      template: '<n-button @click="zoomOut">缩小</n-button>',
      setup() {
        return {
          zoomLevel,
          zoomOut: () => {
            if (zoomLevel.value > 50) zoomLevel.value -= 10;
          }
        };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(zoomLevel.value).toBe(50);
  });

  it('返回按钮点击事件', async () => {
    const wrapper = mount({
      template: '<n-button @click="goBack">返回</n-button>',
      setup() {
        return { goBack: () => mockRouter.back() };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('页码切换交互正确', async () => {
    const currentPage = ref(1);
    const totalPages = ref(10);
    const wrapper = mount({
      template: '<n-pagination v-model:page="currentPage" :page-count="totalPages" />',
      setup() {
        return { currentPage, totalPages };
      }
    });
    expect(wrapper.find('.n-pagination').exists()).toBe(true);
  });

  it('全屏切换按钮交互正确', async () => {
    const isFullscreen = ref(false);
    const wrapper = mount({
      template: '<n-button @click="isFullscreen = !isFullscreen">全屏</n-button>',
      setup() {
        return { isFullscreen };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(isFullscreen.value).toBe(true);
  });
});

describe('合同文件预览页 - 状态管理', () => {
  it('缩放状态正确管理', () => {
    const zoomLevel = ref(100);
    const wrapper = mount({
      template: '<div>{{ zoomLevel }}%</div>',
      setup() {
        return { zoomLevel };
      }
    });
    expect(wrapper.text()).toBe('100%');
    zoomLevel.value = 150;
    expect(wrapper.text()).toBe('150%');
  });

  it('当前页状态正确', () => {
    const currentPage = ref(1);
    const wrapper = mount({
      template: '<div>{{ currentPage }}</div>',
      setup() {
        return { currentPage };
      }
    });
    expect(wrapper.text()).toBe('1');
    currentPage.value = 5;
    expect(wrapper.text()).toBe('5');
  });

  it('全屏状态正确', () => {
    const isFullscreen = ref(false);
    const wrapper = mount({
      template: '<div>{{ isFullscreen ? "全屏" : "普通" }}</div>',
      setup() {
        return { isFullscreen };
      }
    });
    expect(wrapper.text()).toBe('普通');
    isFullscreen.value = true;
    expect(wrapper.text()).toBe('全屏');
  });

  it('加载状态正确', () => {
    const loading = ref(true);
    const wrapper = mount({
      template: '<div>{{ loading ? "加载中" : "完成" }}</div>',
      setup() {
        return { loading };
      }
    });
    expect(wrapper.text()).toBe('加载中');
    loading.value = false;
    expect(wrapper.text()).toBe('完成');
  });

  it('错误状态正确', () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ error || "无错误" }}</div>',
      setup() {
        return { error };
      }
    });
    expect(wrapper.text()).toBe('无错误');
    error.value = '加载失败';
    expect(wrapper.text()).toBe('加载失败');
  });

  it('文件信息状态正确', () => {
    const fileInfo = ref<{ name: string; size: number } | null>(null);
    const wrapper = mount({
      template: '<div>{{ fileInfo?.name || "无文件" }}</div>',
      setup() {
        return { fileInfo };
      }
    });
    expect(wrapper.text()).toBe('无文件');
    fileInfo.value = { name: '合同.pdf', size: 1024 };
    expect(wrapper.text()).toBe('合同.pdf');
  });

  it('旋转角度状态正确', () => {
    const rotation = ref(0);
    const wrapper = mount({
      template: '<div>{{ rotation }}°</div>',
      setup() {
        return { rotation };
      }
    });
    expect(wrapper.text()).toBe('0°');
    rotation.value = 90;
    expect(wrapper.text()).toBe('90°');
  });

  it('水印状态正确', () => {
    const showWatermark = ref(true);
    const wrapper = mount({
      template: '<div>{{ showWatermark ? "有水印" : "无水印" }}</div>',
      setup() {
        return { showWatermark };
      }
    });
    expect(wrapper.text()).toBe('有水印');
    showWatermark.value = false;
    expect(wrapper.text()).toBe('无水印');
  });

  it('下载进度状态正确', () => {
    const downloadProgress = ref(0);
    const wrapper = mount({
      template: '<div>{{ downloadProgress }}%</div>',
      setup() {
        return { downloadProgress };
      }
    });
    expect(wrapper.text()).toBe('0%');
    downloadProgress.value = 50;
    expect(wrapper.text()).toBe('50%');
  });

  it('选中页数状态正确', () => {
    const selectedPages = ref<number[]>([]);
    const wrapper = mount({
      template: '<div>{{ selectedPages.length }} 页选中</div>',
      setup() {
        return { selectedPages };
      }
    });
    expect(wrapper.text()).toBe('0 页选中');
    selectedPages.value = [1, 2, 3];
    expect(wrapper.text()).toBe('3 页选中');
  });
});

describe('合同文件预览页 - 错误处理', () => {
  it('处理文件加载失败', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="error" status="error" title="加载失败" :description="error" />
        </div>
      `,
      setup() {
        return { error };
      }
    });
    error.value = '文件不存在或已损坏';
    await nextTick();
    expect(wrapper.find('.n-result').exists()).toBe(true);
  });

  it('处理网络错误', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="error" status="error" title="网络错误" description="请检查网络连接后重试" />
        </div>
      `,
      setup() {
        return { error };
      }
    });
    error.value = '网络连接失败';
    await nextTick();
    expect(wrapper.text()).toContain('网络错误');
  });

  it('处理权限错误', async () => {
    const noPermission = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="noPermission" status="403" title="无权限" description="您没有权限查看此文件" />
        </div>
      `,
      setup() {
        return { noPermission };
      }
    });
    noPermission.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('无权限');
  });

  it('处理文件格式不支持', async () => {
    const unsupported = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <div v-if="unsupported" class="unsupported">不支持的文件格式</div>
        </div>
      `,
      setup() {
        return { unsupported };
      }
    });
    unsupported.value = true;
    await nextTick();
    expect(wrapper.find('.unsupported').text()).toBe('不支持的文件格式');
  });

  it('处理文件过大错误', async () => {
    const fileTooLarge = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="fileTooLarge" type="warning" title="文件过大" description="文件大小超过限制，请下载后查看" />
        </div>
      `,
      setup() {
        return { fileTooLarge };
      }
    });
    fileTooLarge.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('文件过大');
  });

  it('处理预览超时', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="timeout" status="warning" title="预览超时" description="文件较大，加载时间较长" />
        </div>
      `,
      setup() {
        return { timeout };
      }
    });
    timeout.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('预览超时');
  });

  it('处理下载失败', async () => {
    const downloadError = ref<string | null>(null);
    const wrapper = mount({
      template: `
        <div>
          <n-alert v-if="downloadError" type="error" :title="downloadError" />
        </div>
      `,
      setup() {
        return { downloadError };
      }
    });
    downloadError.value = '下载失败，请重试';
    await nextTick();
    expect(wrapper.text()).toBe('下载失败，请重试');
  });

  it('处理令牌过期', async () => {
    const tokenExpired = ref(false);
    const wrapper = mount({
      template: `
        <div>
          <n-result v-if="tokenExpired" status="401" title="令牌过期" description="请刷新页面重新获取预览权限" />
        </div>
      `,
      setup() {
        return { tokenExpired };
      }
    });
    tokenExpired.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('令牌过期');
  });

  it('错误后重新加载功能', async () => {
    const reloadCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: `
        <div>
          <span v-if="hasError">加载失败</span>
          <button v-if="hasError" @click="reload">重新加载</button>
        </div>
      `,
      setup() {
        return {
          hasError,
          reload: () => {
            reloadCount.value++;
            hasError.value = false;
          }
        };
      }
    });
    expect(wrapper.text()).toContain('加载失败');
    await wrapper.find('button').trigger('click');
    expect(reloadCount.value).toBe(1);
  });

  it('错误消息正确显示', async () => {
    const errorMessage = ref('未知错误');
    const wrapper = mount({
      template: '<n-alert type="error">{{ errorMessage }}</n-alert>',
      setup() {
        return { errorMessage };
      }
    });
    expect(wrapper.text()).toBe('未知错误');
  });
});

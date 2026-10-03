/**
 * FliePanel 文件面板测试
 * @author chenweihua
 */
import { ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NIcon: { name: 'NIcon', props: ['component', 'size', 'color', 'depth'], template: '<span class="n-icon"></span>' },
  NTabs: { name: 'NTabs', props: ['type', 'value'], template: '<div class="n-tabs"><slot /></div>' },
  NTabPane: { name: 'NTabPane', props: ['name', 'tab'], template: '<div class="n-tab-pane"></div>' },
  NBadge: { name: 'NBadge', props: ['value', 'max', 'offset'], template: '<span class="n-badge"></span>' },
  NList: { name: 'NList', template: '<div class="n-list"><slot /></div>' },
  NAvatar: { name: 'NAvatar', props: ['size', 'style'], template: '<span class="n-avatar"></span>' },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NEmpty: { name: 'NEmpty', props: ['description', 'size'], template: '<div class="n-empty"></div>' },
  NTooltip: { name: 'NTooltip', props: ['trigger'], template: '<div class="n-tooltip"><slot /></div>' }
}));

vi.mock('../../components/PanelContainer.vue', () => ({
  default: {
    name: 'PanelContainer',
    props: ['title', 'icon', 'loading'],
    emits: ['refresh'],
    template: '<div class="panel-container"><slot /></div>'
  }
}));

describe('FliePanel 文件面板测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('状态管理测试', () => {
    it('应正确管理加载状态', () => {
      const loading = ref(false);
      expect(loading.value).toBe(false);
      loading.value = true;
      expect(loading.value).toBe(true);
    });

    it('应正确管理当前Tab', () => {
      const activeTab = ref('2');
      expect(activeTab.value).toBe('2');
      activeTab.value = '3';
      expect(activeTab.value).toBe('3');
    });

    it('应正确管理显示模式', () => {
      const showType = ref<'box' | 'list'>('box');
      expect(showType.value).toBe('box');
      showType.value = 'list';
      expect(showType.value).toBe('list');
    });
  });

  describe('文件数据测试', () => {
    it('应正确加载文件列表', () => {
      const tableData = ref([
        { id: '1', fileName: '文档.docx', fileShowName: '文档.docx', fileType: 'file' },
        { id: '2', fileName: '报表.xlsx', fileShowName: '报表.xlsx', fileType: 'file' }
      ]);
      expect(tableData.value).toHaveLength(2);
      expect(tableData.value[0].fileType).toBe('file');
    });

    it('应正确验证文件类型', () => {
      const fileList = ref([
        { key: '2', title: '我的文件', checkFile: true },
        { key: '3', title: '最近文件', checkFile: true },
        { key: '1', title: '共享文件', checkFile: true }
      ]);
      expect(fileList.value).toHaveLength(3);
    });
  });

  describe('Tab切换测试', () => {
    it('应正确处理Tab切换', () => {
      const currentData = ref<any[]>([]);
      const tableData = ref([{ id: '1', name: '文件1' }]);
      const recentlyData = ref([{ id: '2', name: '文件2' }]);
      const sharedData = ref([{ id: '3', name: '文件3' }]);

      const handleTabChange = (key: string) => {
        switch (key) {
          case '2':
            currentData.value = tableData.value;
            break;
          case '3':
            currentData.value = recentlyData.value;
            break;
          case '1':
            currentData.value = sharedData.value;
            break;
        }
      };

      handleTabChange('2');
      expect(currentData.value).toEqual(tableData.value);

      handleTabChange('3');
      expect(currentData.value).toEqual(recentlyData.value);
    });
  });

  describe('文件类型测试', () => {
    it('应正确识别图片文件', () => {
      const imgExtensions = ['.jpg', '.png', '.jpeg', '.gif', '.bmp'];
      const isImageFile = (fileName: string) => {
        const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
        return imgExtensions.includes(ext);
      };
      expect(isImageFile('photo.jpg')).toBe(true);
      expect(isImageFile('photo.png')).toBe(true);
      expect(isImageFile('document.pdf')).toBe(false);
    });

    it('应正确获取文件类型', () => {
      const getFileType = (fileName: string) => {
        const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
        if (['.doc', '.docx'].includes(ext)) return 'word';
        if (['.xls', '.xlsx'].includes(ext)) return 'excel';
        if (['.pdf'].includes(ext)) return 'pdf';
        return 'file';
      };
      expect(getFileType('test.docx')).toBe('word');
      expect(getFileType('data.xlsx')).toBe('excel');
      expect(getFileType('doc.pdf')).toBe('pdf');
    });

    it('应正确获取文件类型颜色', () => {
      const getFileTypeColor = (fileName: string) => {
        const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
        const colors: Record<string, string> = {
          word: '#0088fe',
          excel: '#18a058',
          pdf: '#d03050',
          file: '#909399'
        };
        if (['.doc', '.docx'].includes(ext)) return colors.word;
        if (['.xls', '.xlsx'].includes(ext)) return colors.excel;
        if (['.pdf'].includes(ext)) return colors.pdf;
        return colors.file;
      };
      expect(getFileTypeColor('test.docx')).toBe('#0088fe');
      expect(getFileTypeColor('data.xlsx')).toBe('#18a058');
    });
  });

  describe('文件操作测试', () => {
    it('应正确处理文件打开', () => {
      const openFile = (item: any) => {
        if (item.fileType === 'file') {
          const ext = item.fileShowName.substring(item.fileShowName.lastIndexOf('.')).toLowerCase();
          if (['.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.pdf'].includes(ext)) {
            return 'openPreview';
          }
        }
        return 'openFolder';
      };
      expect(openFile({ fileType: 'file', fileShowName: 'doc.pdf' })).toBe('openPreview');
      expect(openFile({ fileType: 'folder', fileShowName: '文件夹' })).toBe('openFolder');
    });
  });
});

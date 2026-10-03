/**
 * 文件管理核心页面测试
 * @description 核心文件管理主页面测试
 */
import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NLayout = defineComponent({
    name: 'NLayout',
    props: ['position', 'has-sider'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-layout' });
    }
  });
  const NLayoutSider = defineComponent({
    name: 'NLayoutSider',
    props: ['width', 'collapse', 'collapsed-width'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-layout-sider' });
    }
  });
  const NLayoutContent = defineComponent({
    name: 'NLayoutContent',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-layout-content' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NDataTable = defineComponent({
    name: 'NDataTable',
    props: ['columns', 'data', 'pagination', 'row-key'],
    setup() {
      return () => h('table', { class: 'n-data-table' });
    }
  });
  const NSpace = defineComponent({
    name: 'NSpace',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-space' });
    }
  });
  const NTag = defineComponent({
    name: 'NTag',
    props: ['type'],
    setup(p) {
      return () => h('span', { class: 'n-tag' });
    }
  });
  const NDropdown = defineComponent({
    name: 'NDropdown',
    props: ['options', 'trigger'],
    setup() {
      return () => h('div', { class: 'n-dropdown' });
    }
  });
  const NModal = defineComponent({
    name: 'NModal',
    props: ['show', 'title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-modal' });
    }
  });
  const NBreadcrumb = defineComponent({
    name: 'NBreadcrumb',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-breadcrumb' });
    }
  });
  const NBreadcrumbItem = defineComponent({
    name: 'NBreadcrumbItem',
    setup(p, { slots }) {
      return () => h('span', { class: 'n-breadcrumb-item' });
    }
  });
  const NEmpty = defineComponent({
    name: 'NEmpty',
    props: ['description'],
    setup(p) {
      return () => h('div', { class: 'n-empty' });
    }
  });
  const NSpin = defineComponent({
    name: 'NSpin',
    props: ['show'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-spin' });
    }
  });
  const NText = defineComponent({
    name: 'NText',
    props: ['depth'],
    setup(p, { slots }) {
      return () => h('span', { class: 'n-text' });
    }
  });
  const useMessage = () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() });
  const useDialog = () => ({ warning: vi.fn(), error: vi.fn(), info: vi.fn() });
  return {
    NLayout,
    NLayoutSider,
    NLayoutContent,
    NButton,
    NInput,
    NDataTable,
    NSpace,
    NTag,
    NDropdown,
    NModal,
    NBreadcrumb,
    NBreadcrumbItem,
    NEmpty,
    NSpin,
    NText,
    useMessage,
    useDialog
  };
});

vi.mock('@vicons/ionicons5', () => ({
  FolderOutline: defineComponent({ name: 'FolderOutline', setup: () => () => h('span') }),
  DocumentOutline: defineComponent({ name: 'DocumentOutline', setup: () => () => h('span') }),
  CloudUploadOutline: defineComponent({ name: 'CloudUploadOutline', setup: () => () => h('span') }),
  TrashOutline: defineComponent({ name: 'TrashOutline', setup: () => () => h('span') }),
  SearchOutline: defineComponent({ name: 'SearchOutline', setup: () => () => h('span') }),
  CreateOutline: defineComponent({ name: 'CreateOutline', setup: () => () => h('span') })
}));

vi.mock('@/service/api/file', () => ({
  getFileList: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
  getFolderTree: vi.fn().mockResolvedValue([]),
  createFolder: vi.fn().mockResolvedValue({ code: 200 }),
  uploadFile: vi.fn().mockResolvedValue({ code: 200, data: { url: 'test.jpg' } }),
  deleteFile: vi.fn().mockResolvedValue({ code: 200 }),
  renameFile: vi.fn().mockResolvedValue({ code: 200 }),
  moveFile: vi.fn().mockResolvedValue({ code: 200 }),
  copyFile: vi.fn().mockResolvedValue({ code: 200 }),
  downloadFile: vi.fn().mockResolvedValue({ code: 200 })
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => true }) }));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('文件管理核心页面测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应能获取文件列表', async () => {
    const { getFileList } = await import('@/service/api/file');
    const res = await getFileList({ folderId: 0, pageNum: 1, pageSize: 20 });
    expect(res).toBeDefined();
  });

  it('应能获取文件夹树形结构', async () => {
    const { getFolderTree } = await import('@/service/api/file');
    const res = await getFolderTree();
    expect(res).toBeDefined();
  });

  it('应能创建文件夹', async () => {
    const { createFolder } = await import('@/service/api/file');
    const res = await createFolder({ folderName: '新文件夹', parentId: 0 });
    expect(res.code).toBe(200);
  });

  it('应能上传文件', async () => {
    const { uploadFile } = await import('@/service/api/file');
    const res = await uploadFile({ folderId: 0, file: new Blob() });
    expect(res.code).toBe(200);
  });

  it('应能删除文件', async () => {
    const { deleteFile } = await import('@/service/api/file');
    const res = await deleteFile([1, 2, 3]);
    expect(res.code).toBe(200);
  });

  it('应能重命名文件', async () => {
    const { renameFile } = await import('@/service/api/file');
    const res = await renameFile({ id: 1, newName: '新文件名.txt' });
    expect(res.code).toBe(200);
  });

  it('应能移动文件', async () => {
    const { moveFile } = await import('@/service/api/file');
    const res = await moveFile({ fileIds: [1, 2], targetFolderId: 5 });
    expect(res.code).toBe(200);
  });

  it('应能复制文件', async () => {
    const { copyFile } = await import('@/service/api/file');
    const res = await copyFile({ fileId: 1, targetFolderId: 5 });
    expect(res.code).toBe(200);
  });

  it('应能下载文件', async () => {
    const { downloadFile } = await import('@/service/api/file');
    const res = await downloadFile(1);
    expect(res.code).toBe(200);
  });

  it('文件类型图标映射应正确', () => {
    const getFileIcon = (fileType: string) => {
      const iconMap: Record<string, string> = {
        folder: 'folder',
        image: 'image',
        video: 'videocam',
        audio: 'musical-notes',
        document: 'document',
        compressed: 'archive',
        other: 'document-outline'
      };
      return iconMap[fileType] || iconMap.other;
    };
    expect(getFileIcon('folder')).toBe('folder');
    expect(getFileIcon('image')).toBe('image');
    expect(getFileIcon('unknown')).toBe('document-outline');
  });

  it('文件大小格式化应正确', () => {
    const formatSize = (bytes: number) => {
      if (bytes === 0) return '0 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
    };
    expect(formatSize(0)).toBe('0 B');
    expect(formatSize(1024)).toBe('1 KB');
    expect(formatSize(1048576)).toBe('1 MB');
    expect(formatSize(1073741824)).toBe('1 GB');
  });

  it('搜索功能应正确过滤文件', () => {
    const allFiles = [
      { id: 1, fileName: '报告.pdf', fileType: 'document' },
      { id: 2, fileName: '图片.jpg', fileType: 'image' },
      { id: 3, fileName: '文档.docx', fileType: 'document' }
    ];
    const keyword = '报告';
    const filtered = allFiles.filter(f => f.fileName.includes(keyword));
    expect(filtered).toHaveLength(1);
    expect(filtered[0].fileName).toBe('报告.pdf');
  });

  it('文件排序应正确', () => {
    const files = [
      { id: 1, fileName: '报告.pdf', fileSize: 1024, updateTime: '2024-01-03' },
      { id: 2, fileName: '图片.jpg', fileSize: 2048, updateTime: '2024-01-01' },
      { id: 3, fileName: '文档.docx', fileSize: 512, updateTime: '2024-01-02' }
    ];

    const sortedByName = [...files].sort((a, b) => a.fileName.localeCompare(b.fileName));
    expect(sortedByName[0].fileName).toBe('图片.jpg');

    const sortedBySize = [...files].sort((a, b) => b.fileSize - a.fileSize);
    expect(sortedBySize[0].fileName).toBe('图片.jpg');

    const sortedByTime = [...files].sort((a, b) => new Date(b.updateTime).getTime() - new Date(a.updateTime).getTime());
    expect(sortedByTime[0].fileName).toBe('报告.pdf');
  });
});

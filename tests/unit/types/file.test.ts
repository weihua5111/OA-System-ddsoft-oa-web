/**
 * 文件管理系统类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  FileType,
  FileAuthRel,
  FileItem,
  PathCrumbItem,
  RootFileData,
  FolderFileData,
  ShareFileItem,
  ShareResponseData,
  RecycleFileItem,
  FileLogItem,
  AuthUserItem,
  UploadProgressItem,
  SortType,
  ShowType,
  LeftMenuKey,
  ApiResponse,
  RequestConfig,
  FileUploadParams,
  RenameParams,
  CreateFolderParams,
  ShareParams,
  PasteParams,
  DeleteParams,
  RestoreParams,
  LogQueryParams,
} from '@/types/api/file';

describe('file.ts 类型定义测试', () => {
  describe('FileType 文件类型枚举', () => {
    it('应该支持目录类型', () => {
      const type: FileType = 'dir';
      expect(type).toBe('dir');
    });

    it('应该支持文件类型', () => {
      const type: FileType = 'file';
      expect(type).toBe('file');
    });

    it('应该支持富文本编辑器模板类型', () => {
      const type: FileType = 'ueditorTemplate';
      expect(type).toBe('ueditorTemplate');
    });
  });

  describe('FileAuthRel 文件权限信息', () => {
    it('应该允许创建完整的权限对象', () => {
      const auth: FileAuthRel = {
        readAuth: true,
        downAuth: true,
        editAuth: true,
        delAuth: false,
        createAuth: true,
        ownerAuth: true,
        loggerAuth: false,
      };

      expect(auth.readAuth).toBe(true);
      expect(auth.delAuth).toBe(false);
    });

    it('应该允许创建最小化权限对象', () => {
      const auth: FileAuthRel = {
        readAuth: false,
        downAuth: false,
        editAuth: false,
        delAuth: false,
        createAuth: false,
        ownerAuth: false,
        loggerAuth: false,
      };

      expect(auth.readAuth).toBe(false);
    });
  });

  describe('FileItem 文件项', () => {
    it('应该允许创建完整的文件项对象', () => {
      const item: FileItem = {
        id: 1,
        fileShowName: '测试文档.pdf',
        fileName: 'test-document.pdf',
        fileSize: 1024000,
        fileType: 'file',
        fileHref: '/files/test-document.pdf',
        fileNum: 'DOC001',
        thumbnailPath: '/thumbnails/test.png',
        createDate: '2026-04-01 10:00:00',
        updateDate: '2026-04-01 10:00:00',
        authRel: {
          readAuth: true,
          downAuth: true,
          editAuth: true,
          delAuth: true,
          createAuth: true,
          ownerAuth: true,
          loggerAuth: true,
        },
        collectType: 1,
        commonUseType: 1,
        isRead: true,
        shareFileId: 'share123',
      };

      expect(item.fileName).toBe('test-document.pdf');
      expect(item.fileSize).toBe(1024000);
      expect(item.collectType).toBe(1);
    });

    it('应该支持字符串类型的ID', () => {
      const item: FileItem = {
        id: 'file-string-id',
        fileShowName: '测试文档.pdf',
        fileName: 'test.pdf',
        fileSize: 1024,
        fileType: 'file',
        fileHref: '/files/test.pdf',
        createDate: '2026-04-01',
        updateDate: '2026-04-01',
      };

      expect(typeof item.id).toBe('string');
    });

    it('应该支持可选的收藏和常用类型', () => {
      const item: FileItem = {
        id: 1,
        fileShowName: '普通文件.pdf',
        fileName: 'normal.pdf',
        fileSize: 512,
        fileType: 'file',
        fileHref: '/files/normal.pdf',
        createDate: '2026-04-01',
        updateDate: '2026-04-01',
      };

      expect(item.collectType).toBeUndefined();
      expect(item.commonUseType).toBeUndefined();
    });
  });

  describe('PathCrumbItem 路径面包屑项', () => {
    it('应该允许创建完整的面包屑项', () => {
      const crumb: PathCrumbItem = {
        id: 1,
        name: '根目录',
        requestPath: '/root',
        searchResultCrumb: false,
      };

      expect(crumb.name).toBe('根目录');
      expect(crumb.requestPath).toBe('/root');
    });

    it('应该支持搜索结果面包屑', () => {
      const crumb: PathCrumbItem = {
        id: 'search-result',
        name: '搜索结果',
        requestPath: '/search',
        searchResultCrumb: true,
      };

      expect(crumb.searchResultCrumb).toBe(true);
    });
  });

  describe('RootFileData 根目录响应数据', () => {
    it('应该允许创建完整的根目录数据', () => {
      const data: RootFileData = {
        rootPath: '/home/user',
        rootId: 1,
        fileDatas: [
          {
            id: 1,
            fileShowName: '文档.pdf',
            fileName: 'doc.pdf',
            fileSize: 1024,
            fileType: 'file',
            fileHref: '/files/doc.pdf',
            createDate: '2026-04-01',
            updateDate: '2026-04-01',
          },
        ],
        authRel: {
          readAuth: true,
          downAuth: true,
          editAuth: true,
          delAuth: true,
          createAuth: true,
          ownerAuth: true,
          loggerAuth: true,
        },
      };

      expect(data.rootPath).toBe('/home/user');
      expect(data.fileDatas).toHaveLength(1);
      expect(data.authRel.readAuth).toBe(true);
    });
  });

  describe('FolderFileData 文件夹内容响应数据', () => {
    it('应该包含父目录路径信息', () => {
      const data: FolderFileData = {
        rootPath: '/home/user',
        fileDatas: [],
        authRel: {
          readAuth: true,
          downAuth: true,
          editAuth: true,
          delAuth: true,
          createAuth: true,
          ownerAuth: true,
          loggerAuth: true,
        },
        allParents: [
          { id: 1, name: '根目录', requestPath: '/root' },
          { id: 2, name: '子目录', requestPath: '/root/sub' },
        ],
      };

      expect(data.allParents).toHaveLength(2);
    });
  });

  describe('ShareFileItem 分享文件项', () => {
    it('应该允许创建完整的分享文件项', () => {
      const share: ShareFileItem = {
        id: 1,
        fileManager: {
          id: 100,
          fileShowName: '分享文档.pdf',
          fileName: 'shared.pdf',
          fileSize: 2048,
          fileType: 'file',
          fileHref: '/files/shared.pdf',
          createDate: '2026-04-01',
          updateDate: '2026-04-01',
        },
        shareFileType: 'file',
        fileShareId: 'share123',
      };

      expect(share.shareFileType).toBe('file');
      expect(share.fileShareId).toBe('share123');
    });
  });

  describe('ShareResponseData 分享响应数据', () => {
    it('应该正确表示分享响应', () => {
      const data: ShareResponseData = {
        fileDatas: [],
        hasUnRead: 'true',
      };

      expect(data.hasUnRead).toBe('true');
    });
  });

  describe('RecycleFileItem 回收站文件项', () => {
    it('应该正确表示回收站文件', () => {
      const item: RecycleFileItem = {
        id: 1,
        fileShowName: '已删除文档.pdf',
        fileName: 'deleted.pdf',
        fileType: 'file',
        deleteDate: '2026-04-01 12:00:00',
      };

      expect(item.fileShowName).toBe('已删除文档.pdf');
      expect(item.deleteDate).toBe('2026-04-01 12:00:00');
    });
  });

  describe('FileLogItem 文件日志项', () => {
    it('应该正确表示文件操作日志', () => {
      const log: FileLogItem = {
        id: 1,
        fileId: 100,
        operationType: 'download',
        operationUser: '张三',
        operationDate: '2026-04-01 14:30:00',
        operationDetail: '下载了文件到本地',
      };

      expect(log.operationType).toBe('download');
      expect(log.operationUser).toBe('张三');
    });
  });

  describe('AuthUserItem 权限用户项', () => {
    it('应该正确表示权限用户信息', () => {
      const user: AuthUserItem = {
        id: 1,
        userName: 'zhangsan',
        nickName: '张三',
        readAuth: true,
        downAuth: true,
        editAuth: false,
        delAuth: false,
        createAuth: false,
      };

      expect(user.userName).toBe('zhangsan');
      expect(user.nickName).toBe('张三');
    });
  });

  describe('UploadProgressItem 上传进度项', () => {
    it('应该正确表示上传进度状态', () => {
      const pending: UploadProgressItem = { name: 'file.pdf', progress: 0, status: 'pending' };
      const uploading: UploadProgressItem = { name: 'file.pdf', progress: 50, status: 'uploading' };
      const success: UploadProgressItem = { name: 'file.pdf', progress: 100, status: 'success' };
      const error: UploadProgressItem = { name: 'file.pdf', progress: 30, status: 'error' };

      expect(pending.status).toBe('pending');
      expect(uploading.status).toBe('uploading');
      expect(success.status).toBe('success');
      expect(error.status).toBe('error');
    });
  });

  describe('SortType 显示类型', () => {
    it('应该支持正确的排序类型', () => {
      const types: SortType[] = ['按修改时间', '按创建时间', '按名字'];

      types.forEach((type) => {
        expect(['按修改时间', '按创建时间', '按名字']).toContain(type);
      });
    });
  });

  describe('ShowType 显示类型', () => {
    it('应该支持正确的显示类型', () => {
      const box: ShowType = 'box';
      const list: ShowType = 'list';

      expect(box).toBe('box');
      expect(list).toBe('list');
    });
  });

  describe('LeftMenuKey 左侧菜单Key', () => {
    it('应该支持正确的菜单Key值', () => {
      const keys: LeftMenuKey[] = [0, 2, 3, 4, 5, 6];

      keys.forEach((key) => {
        expect([0, 2, 3, 4, 5, 6]).toContain(key);
      });
    });
  });

  describe('ApiResponse API响应基类', () => {
    it('应该正确表示成功响应', () => {
      const response: ApiResponse<{ name: string }> = {
        code: 200,
        msg: 'success',
        data: { name: 'test' },
      };

      expect(response.code).toBe(200);
      expect(response.data.name).toBe('test');
    });

    it('应该支持字符串类型的code', () => {
      const response: ApiResponse = {
        code: '0000',
        message: '操作成功',
        data: null,
      };

      expect(typeof response.code).toBe('string');
    });
  });

  describe('RequestConfig 请求配置扩展', () => {
    it('应该正确表示请求配置', () => {
      const config: RequestConfig = {
        url: '/api/upload',
        method: 'post',
        isToken: true,
        isEncrypt: false,
        repeatSubmit: false,
      };

      expect(config.isToken).toBe(true);
      expect(config.isEncrypt).toBe(false);
    });
  });

  describe('参数类型测试', () => {
    it('FileUploadParams 应该支持正确的上传参数', () => {
      const params: FileUploadParams = {
        file: new File(['test'], 'test.pdf', { type: 'application/pdf' }),
        parentId: 1,
        path: '/home/user',
        type: 'normal',
      };

      expect(params.parentId).toBe(1);
      expect(params.type).toBe('normal');
    });

    it('RenameParams 应该支持正确的重命名参数', () => {
      const params: RenameParams = {
        fileId: 1,
        newName: '新文件名.pdf',
      };

      expect(params.fileId).toBe(1);
      expect(params.newName).toBe('新文件名.pdf');
    });

    it('CreateFolderParams 应该支持正确的创建文件夹参数', () => {
      const params: CreateFolderParams = {
        name: '新建文件夹',
        parentId: 1,
        parentPath: '/home/user',
      };

      expect(params.name).toBe('新建文件夹');
    });

    it('ShareParams 应该支持正确的分享参数', () => {
      const params: ShareParams = {
        fileId: 1,
        users: [1, 2, 3],
        pcAccessUrl: 'https://example.com',
        appAccessUrl: 'myapp://open',
      };

      expect(params.users).toHaveLength(3);
    });

    it('PasteParams 应该支持复制和移动操作', () => {
      const copyParams: PasteParams = {
        copyOrMoveSourcePath: ['/path/to/source'],
        copyOrMoveDescPath: '/path/to/destination',
        fileOperType: 'copy',
      };

      const moveParams: PasteParams = {
        copyOrMoveSourcePath: ['/path/to/source'],
        copyOrMoveDescPath: '/path/to/destination',
        fileOperType: 'move',
      };

      expect(copyParams.fileOperType).toBe('copy');
      expect(moveParams.fileOperType).toBe('move');
    });

    it('DeleteParams 应该支持删除多个文件', () => {
      const params: DeleteParams = {
        path: ['/file1.pdf', '/file2.pdf', '/file3.pdf'],
      };

      expect(params.path).toHaveLength(3);
    });

    it('RestoreParams 应该支持恢复多个文件', () => {
      const params: RestoreParams = {
        fileId: ['1', '2', '3'],
      };

      expect(params.fileId).toHaveLength(3);
    });

    it('LogQueryParams 应该支持正确的日志查询参数', () => {
      const params: LogQueryParams = {
        fileId: 1,
        pageSize: 20,
        pageNo: 1,
        type: 1,
      };

      expect(params.fileId).toBe(1);
      expect(params.pageSize).toBe(20);
    });
  });
});

/**
 * useFileStore 单元测试
 * 测试文件系统状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useFileStore } from '@/store/modules/file';

describe('useFileStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('应该有空的当前路径初始状态', () => {
      const store = useFileStore();
      expect(store.currentShowPath.value).toEqual([]);
    });

    it('应该默认隐藏右键菜单', () => {
      const store = useFileStore();
      expect(store.contextMenuShow.value).toBe(false);
    });

    it('应该默认隐藏非文件区域右键菜单', () => {
      const store = useFileStore();
      expect(store.contextOtherMenuShow.value).toBe(false);
    });

    it('应该有空的复制文件列表', () => {
      const store = useFileStore();
      expect(store.contextCopyTargetList.value).toEqual([]);
    });

    it('应该有空的剪切文件列表', () => {
      const store = useFileStore();
      expect(store.contextMoveTargetList.value).toEqual([]);
    });

    it('应该有空的聚焦对象', () => {
      const store = useFileStore();
      expect(store.target.value).toEqual({});
    });

    it('应该默认不显示更名输入', () => {
      const store = useFileStore();
      expect(store.fileChangeNameFlag.value).toBe(false);
    });

    it('应该默认列表展示方式', () => {
      const store = useFileStore();
      expect(store.showType.value).toBe('list');
    });

    it('应该有空的选中文件列表', () => {
      const store = useFileStore();
      expect(store.checkedList.value).toEqual([]);
    });

    it('应该默认不显示权限面板', () => {
      const store = useFileStore();
      expect(store.authorityFlag.value).toBe(false);
    });

    it('应该默认左侧菜单索引为 0', () => {
      const store = useFileStore();
      expect(store.leftMenuKey.value).toBe(0);
    });

    it('应该默认没有未读标识', () => {
      const store = useFileStore();
      expect(store.hasUnRead.value).toBe('');
    });

    it('应该默认不需要重新加载', () => {
      const store = useFileStore();
      expect(store.needRequest.value).toBe(false);
    });
  });

  describe('Getters - Computed Values', () => {
    it('应该正确计算是否全选', () => {
      const store = useFileStore();
      expect(store.isAllChecked.value).toBe(false);

      store.checkedList.value = [{ id: '1' }] as any;
      expect(store.isAllChecked.value).toBe(true);
    });
  });

  describe('Actions - needRequestFuc', () => {
    it('应该切换 needRequest 状态', () => {
      const store = useFileStore();
      const initial = store.needRequest.value;

      store.needRequestFuc();

      expect(store.needRequest.value).toBe(!initial);
    });
  });

  describe('Actions - setCurrentShowPath', () => {
    it('应该正确设置当前路径', () => {
      const store = useFileStore();
      const path = [
        { id: '1', name: '根目录', path: '/' },
        { id: '2', name: '文件夹', path: '/folder' }
      ];

      store.setCurrentShowPath(path);

      expect(store.currentShowPath.value).toEqual(path);
    });
  });

  describe('Actions - showContexMenu', () => {
    it('应该正确显示右键菜单', async () => {
      const store = useFileStore();
      const clickStatus = {
        pageX: 100,
        pageY: 200,
        view: { innerHeight: 768, innerWidth: 1366 }
      };

      store.showContexMenu(clickStatus);

      await new Promise(resolve => setTimeout(resolve, 150));

      expect(store.contextMenuShow.value).toBe(true);
      expect(store.contextOtherMenuShow.value).toBe(false);
    });
  });

  describe('Actions - showcontextOtherMenu', () => {
    it('应该正确显示非文件区域右键菜单', async () => {
      const store = useFileStore();
      const clickStatus = {
        pageX: 100,
        pageY: 200,
        view: { innerHeight: 768, innerWidth: 1366 }
      };

      store.showcontextOtherMenu(clickStatus);

      await new Promise(resolve => setTimeout(resolve, 150));

      expect(store.contextOtherMenuShow.value).toBe(true);
      expect(store.contextMenuShow.value).toBe(false);
    });
  });

  describe('Actions - hideContextMenu', () => {
    it('应该正确隐藏所有右键菜单', async () => {
      const store = useFileStore();
      store.contextMenuShow.value = true;
      store.contextOtherMenuShow.value = true;

      store.hideContextMenu();

      await new Promise(resolve => setTimeout(resolve, 150));

      expect(store.contextMenuShow.value).toBe(false);
      expect(store.contextOtherMenuShow.value).toBe(false);
    });
  });

  describe('Actions - setRootPath', () => {
    it('应该正确设置根目录地址', () => {
      const store = useFileStore();
      store.setRootPath('/test/path');

      expect(store.rootPath.value).toBe('/test/path');
    });
  });

  describe('Actions - setcontextCopyTargetList', () => {
    it('应该正确设置复制文件列表', () => {
      const store = useFileStore();
      const files = [{ id: '1', name: 'file.txt' }] as any;

      store.setcontextCopyTargetList(files);

      expect(store.contextCopyTargetList.value).toEqual(files);
    });
  });

  describe('Actions - setcontextMoveTargetList', () => {
    it('应该正确设置剪切文件列表', () => {
      const store = useFileStore();
      const files = [{ id: '1', name: 'file.txt' }] as any;

      store.setcontextMoveTargetList(files);

      expect(store.contextMoveTargetList.value).toEqual(files);
    });
  });

  describe('Actions - setTarget', () => {
    it('应该正确设置聚焦对象', () => {
      const store = useFileStore();
      const file = {
        id: '1',
        name: 'test.txt',
        authRel: {
          readAuth: true,
          downAuth: true,
          editAuth: true,
          delAuth: true,
          createAuth: true,
          ownerAuth: true,
          loggerAuth: true
        }
      } as any;

      store.setTarget(file);

      expect(store.target.value).toBeDefined();
      expect((store.target.value as any).isReadAuth).toBe(true);
      expect((store.target.value as any).isDownAuth).toBe(true);
    });

    it('应该处理空对象', () => {
      const store = useFileStore();
      store.setTarget({});

      expect(store.target.value).toEqual({});
    });
  });

  describe('Actions - setFileChangeNameFlagTrue/False', () => {
    it('应该正确设置更名标识为真', () => {
      const store = useFileStore();
      store.setFileChangeNameFlagTrue();

      expect(store.fileChangeNameFlag.value).toBe(true);
    });

    it('应该正确设置更名标识为假', () => {
      const store = useFileStore();
      store.setFileChangeNameFlagTrue();
      store.setFileChangeNameFlagFalse();

      expect(store.fileChangeNameFlag.value).toBe(false);
    });
  });

  describe('Actions - changeSortType', () => {
    it('应该正确更改排序方式', () => {
      const store = useFileStore();
      store.changeSortType(['按名称', true]);

      expect(store.sortType.value).toEqual(['按名称', true]);
    });
  });

  describe('Actions - changeShowType', () => {
    it('应该正确更改展示方式', () => {
      const store = useFileStore();
      store.changeShowType('grid');

      expect(store.showType.value).toBe('grid');
    });
  });

  describe('Actions - setCheckedList', () => {
    it('应该正确设置选中文件列表', () => {
      const store = useFileStore();
      const files = [{ id: '1' }, { id: '2' }] as any;

      store.setCheckedList(files);

      expect(store.checkedList.value).toEqual(files);
    });
  });

  describe('Actions - setLogFiles', () => {
    it('应该正确设置日志文件', () => {
      const store = useFileStore();
      const files = [{ id: '1', name: 'log.txt' }] as any;

      store.setLogFiles(files);

      expect(store.logFiles.value).toEqual(files);
    });
  });

  describe('Actions - changeAuthorityFlag', () => {
    it('应该正确切换权限侧边栏', () => {
      const store = useFileStore();
      expect(store.authorityFlag.value).toBe(false);

      store.changeAuthorityFlag();
      expect(store.authorityFlag.value).toBe(true);

      store.changeAuthorityFlag();
      expect(store.authorityFlag.value).toBe(false);
    });
  });

  describe('Actions - setLeftMenuKey', () => {
    it('应该正确设置左侧菜单索引', () => {
      const store = useFileStore();
      store.setLeftMenuKey(2);

      expect(store.leftMenuKey.value).toBe(2);
    });
  });

  describe('Actions - setHasUnRead', () => {
    it('应该正确设置未读标识', () => {
      const store = useFileStore();
      store.setHasUnRead('new-message');

      expect(store.hasUnRead.value).toBe('new-message');
    });
  });

  describe('Actions - setLeftReloadFlag', () => {
    it('应该正确设置左侧重新加载标识', () => {
      const store = useFileStore();
      store.setLeftReloadFlag(true);

      expect(store.leftReloadFlag.value).toBe(true);
    });
  });

  describe('Actions - resetState', () => {
    it('应该正确重置状态', () => {
      const store = useFileStore();

      store.currentShowPath.value = [{ id: '1' }] as any;
      store.target.value = { id: '1' } as any;
      store.checkedList.value = [{ id: '1' }] as any;
      store.contextMenuShow.value = true;
      store.contextOtherMenuShow.value = true;

      store.resetState();

      expect(store.currentShowPath.value).toEqual([]);
      expect(store.target.value).toEqual({});
      expect(store.checkedList.value).toEqual([]);
      expect(store.contextMenuShow.value).toBe(false);
      expect(store.contextOtherMenuShow.value).toBe(false);
    });
  });
});

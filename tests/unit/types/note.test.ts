/**
 * 笔记类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  NoteLabel,
  Note,
  NoteQuery,
  NoteListResp,
  NoteSaveParams,
  NoteShare,
  NoteRecord,
  NOTE_OPERATION_TYPE,
  LABEL_OPERATION_TYPE,
  NOTE_TYPE,
  NOTE_TYPE_OPTIONS,
  NOTE_CATEGORY_OPTIONS,
  NOTE_VISIBILITY_OPTIONS,
  COLOR_TAG_OPTIONS,
} from '@/types/api/note';

describe('note.ts 类型定义测试', () => {
  describe('NoteLabel 笔记标签', () => {
    it('应该允许创建完整的标签对象', () => {
      const label: NoteLabel = {
        id: 1,
        name: '工作',
        color: '#1890ff',
        icon: '💼',
        userId: 'U001',
        sortOrder: 1,
        useCount: 50,
        createTime: '2026-04-01 00:00:00',
        updateTime: '2026-04-07 00:00:00',
      };

      expect(label.name).toBe('工作');
      expect(label.color).toBe('#1890ff');
      expect(label.useCount).toBe(50);
    });

    it('应该支持最小化创建', () => {
      const label: NoteLabel = {
        name: '学习',
      };

      expect(label.id).toBeUndefined();
      expect(label.name).toBe('学习');
    });
  });

  describe('Note 笔记详情', () => {
    it('应该允许创建完整的笔记对象', () => {
      const note: Note = {
        id: 1,
        title: 'FlowEngine开发笔记',
        content: '# 标题\n\n内容...',
        summary: 'FlowEngine开发相关内容',
        noteType: 1,
        category: 'project',
        projectId: 100,
        labelIds: [1, 2, 3],
        colorTag: 'blue',
        isTop: 1,
        isStar: 1,
        visibility: 'team',
        likeCount: 50,
        commentCount: 10,
        viewCount: 500,
        status: 1,
        userId: 'U001',
        createBy: 'zhangsan',
        createTime: '2026-04-01 00:00:00',
        updateBy: 'zhangsan',
        updateTime: '2026-04-07 00:00:00',
        labels: [
          { id: 1, name: '技术', color: '#1890ff' },
          { id: 2, name: '项目', color: '#52c41a' },
        ],
      };

      expect(note.title).toBe('FlowEngine开发笔记');
      expect(note.noteType).toBe(1);
      expect(note.colorTag).toBe('blue');
      expect(note.labels).toHaveLength(2);
    });

    it('应该支持Markdown类型笔记', () => {
      const note: Note = {
        id: 2,
        title: 'Markdown示例',
        content: '# Markdown\n\n- 列表\n- 列表项',
        noteType: 1,
        status: 1,
      };

      expect(note.noteType).toBe(1);
    });

    it('应该支持纯文本类型笔记', () => {
      const note: Note = {
        id: 3,
        title: '纯文本笔记',
        content: '纯文本内容',
        noteType: 2,
        status: 1,
      };

      expect(note.noteType).toBe(2);
    });
  });

  describe('NoteQuery 笔记查询参数', () => {
    it('应该支持完整的查询参数', () => {
      const query: NoteQuery = {
        pageNo: 1,
        pageSize: 20,
        searchGlobal: 'FlowEngine',
        delFlag: '0',
      };

      expect(query.pageNo).toBe(1);
      expect(query.searchGlobal).toBe('FlowEngine');
    });

    it('应该支持空查询', () => {
      const query: NoteQuery = {};

      expect(query.pageNo).toBeUndefined();
    });
  });

  describe('NoteListResp 笔记列表响应', () => {
    it('应该正确表示笔记列表响应', () => {
      const resp: NoteListResp = {
        data: [
          { id: 1, title: '笔记1', noteType: 1, status: 1 },
          { id: 2, title: '笔记2', noteType: 0, status: 1 },
        ],
        total: 100,
        pageNo: 1,
        pageSize: 20,
      };

      expect(resp.data).toHaveLength(2);
      expect(resp.total).toBe(100);
    });
  });

  describe('NoteSaveParams 笔记保存参数', () => {
    it('应该支持创建新笔记', () => {
      const params: NoteSaveParams = {
        noteTitle: '新建笔记',
        noteContent: '笔记内容...',
        operationType: 0,
      };

      expect(params.noteTitle).toBe('新建笔记');
      expect(params.id).toBeUndefined();
    });

    it('应该支持更新现有笔记', () => {
      const params: NoteSaveParams = {
        id: 1,
        noteTitle: '更新笔记',
        noteContent: '更新内容...',
        noteLabel: '1,2,3',
        operationType: 0,
      };

      expect(params.id).toBe(1);
    });

    it('应该支持删除操作', () => {
      const params: NoteSaveParams = {
        id: 1,
        operationType: 1,
      };

      expect(params.operationType).toBe(1);
    });
  });

  describe('NoteShare 笔记分享信息', () => {
    it('应该正确表示链接分享', () => {
      const share: NoteShare = {
        id: 1,
        noteId: 100,
        shareCode: 'ABC123',
        shareTitle: '分享的笔记',
        shareType: 'link',
        shareScope: 'public',
        expireType: 'forever',
        maxAccessTimes: 100,
        accessTimes: 50,
        shareBy: 'zhangsan',
        shareTo: '',
        enabled: 1,
        createTime: '2026-04-07 10:00:00',
      };

      expect(share.shareType).toBe('link');
      expect(share.expireType).toBe('forever');
    });

    it('应该正确表示限天数分享', () => {
      const share: NoteShare = {
        id: 2,
        noteId: 101,
        shareType: 'link',
        shareScope: 'private',
        expireType: 'days',
        expireValue: 7,
        enabled: 1,
      };

      expect(share.expireType).toBe('days');
      expect(share.expireValue).toBe(7);
    });

    it('应该正确表示限次数分享', () => {
      const share: NoteShare = {
        id: 3,
        noteId: 102,
        shareType: 'link',
        shareScope: 'public',
        expireType: 'times',
        expireValue: 10,
        maxAccessTimes: 10,
        enabled: 1,
      };

      expect(share.expireType).toBe('times');
      expect(share.maxAccessTimes).toBe(10);
    });
  });

  describe('NoteRecord 笔记操作记录', () => {
    it('应该正确表示操作记录', () => {
      const record: NoteRecord = {
        id: 1,
        noteId: 100,
        operateType: 'create',
        operateDesc: '创建笔记',
        operateDetail: '创建了新笔记：FlowEngine开发笔记',
        operateBy: 'zhangsan',
        operateName: '张三',
        operateIp: '192.168.1.100',
        createTime: '2026-04-07 10:00:00',
      };

      expect(record.operateType).toBe('create');
      expect(record.operateBy).toBe('zhangsan');
    });

    it('应该支持各种操作类型', () => {
      const types = ['create', 'update', 'delete', 'restore', 'share', 'like', 'comment'];

      types.forEach((type) => {
        const record: NoteRecord = {
          id: 1,
          noteId: 100,
          operateType: type,
          createTime: '2026-04-07',
        };

        expect(record.operateType).toBe(type);
      });
    });
  });

  describe('NOTE_OPERATION_TYPE 操作类型枚举', () => {
    it('应该包含正确的操作类型', () => {
      expect(NOTE_OPERATION_TYPE.SAVE).toBe(0);
      expect(NOTE_OPERATION_TYPE.DELETE).toBe(1);
      expect(NOTE_OPERATION_TYPE.RECOVER).toBe(2);
    });

    it('应该使用as const断言', () => {
      expect(NOTE_OPERATION_TYPE).toEqual({
        SAVE: 0,
        DELETE: 1,
        RECOVER: 2,
      });
    });
  });

  describe('LABEL_OPERATION_TYPE 标签操作类型枚举', () => {
    it('应该包含正确的标签操作类型', () => {
      expect(LABEL_OPERATION_TYPE.ADD).toBe(1);
      expect(LABEL_OPERATION_TYPE.DELETE).toBe(2);
    });
  });

  describe('NOTE_TYPE 笔记类型枚举', () => {
    it('应该包含正确的笔记类型', () => {
      expect(NOTE_TYPE.RICH_TEXT).toBe(0);
      expect(NOTE_TYPE.MARKDOWN).toBe(1);
      expect(NOTE_TYPE.PLAIN_TEXT).toBe(2);
    });
  });

  describe('NOTE_TYPE_OPTIONS 笔记类型选项', () => {
    it('应该包含正确的选项', () => {
      expect(NOTE_TYPE_OPTIONS).toHaveLength(3);
      expect(NOTE_TYPE_OPTIONS[0]).toEqual({ value: 0, label: '富文本' });
      expect(NOTE_TYPE_OPTIONS[1]).toEqual({ value: 1, label: 'Markdown' });
      expect(NOTE_TYPE_OPTIONS[2]).toEqual({ value: 2, label: '纯文本' });
    });
  });

  describe('NOTE_CATEGORY_OPTIONS 笔记分类选项', () => {
    it('应该包含正确的分类选项', () => {
      expect(NOTE_CATEGORY_OPTIONS).toHaveLength(3);
      expect(NOTE_CATEGORY_OPTIONS[0]).toEqual({ value: 'personal', label: '个人' });
      expect(NOTE_CATEGORY_OPTIONS[1]).toEqual({ value: 'project', label: '项目' });
      expect(NOTE_CATEGORY_OPTIONS[2]).toEqual({ value: 'shared', label: '共享' });
    });
  });

  describe('NOTE_VISIBILITY_OPTIONS 可见范围选项', () => {
    it('应该包含正确的可见范围选项', () => {
      expect(NOTE_VISIBILITY_OPTIONS).toHaveLength(3);
      expect(NOTE_VISIBILITY_OPTIONS[0]).toEqual({ value: 'private', label: '私有' });
      expect(NOTE_VISIBILITY_OPTIONS[1]).toEqual({ value: 'team', label: '团队' });
      expect(NOTE_VISIBILITY_OPTIONS[2]).toEqual({ value: 'public', label: '公开' });
    });
  });

  describe('COLOR_TAG_OPTIONS 颜色标签选项', () => {
    it('应该包含正确的颜色标签选项', () => {
      expect(COLOR_TAG_OPTIONS).toHaveLength(7);
      expect(COLOR_TAG_OPTIONS[0]).toEqual({ value: 'red', label: '红色', color: '#f5222d' });
      expect(COLOR_TAG_OPTIONS[1]).toEqual({ value: 'orange', label: '橙色', color: '#fa8c16' });
      expect(COLOR_TAG_OPTIONS[6]).toEqual({ value: 'pink', label: '粉色', color: '#eb2f96' });
    });

    it('应该包含彩虹色系', () => {
      const colors = COLOR_TAG_OPTIONS.map((opt) => opt.color);
      expect(colors).toContain('#f5222d');
      expect(colors).toContain('#52c41a');
      expect(colors).toContain('#1890ff');
    });
  });
});

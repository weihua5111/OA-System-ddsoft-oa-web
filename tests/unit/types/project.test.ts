/**
 * 项目管理模块类型定义测试
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import type {
  ApiResult,
  CheckInQuery,
  CheckInRecord,
  CheckInStatistics,
  DictItem,
  DutyQuery,
  DutyRecord,
  DutyUser,
  FlowCount,
  FlowInstance,
  FlowListType,
  FlowQuery,
  FlowStatusType,
  GanttConfig,
  GanttTask,
  KanbanBoard,
  KanbanColumn,
  KanbanTask,
  Meeting,
  MeetingCount,
  MeetingQuery,
  MeetingRoom,
  MeetingStatus,
  NewsArticle,
  NewsCategory,
  NewsQuery,
  PageResult,
  Project,
  ProjectAnalysisData,
  ProjectHomeConfig,
  ProjectPanelItem,
  ProjectQuery,
  ProjectStatistics,
  RankingItem,
  RankingPeriod,
  RankingQuery,
  RankingType,
  Schedule,
  ScheduleQuery,
  ScheduleType,
  Task,
  TaskCount,
  TaskJoinType,
  TaskQuery,
  TaskStatistics,
  TaskStatus
} from '@/types/api/project/index';

describe('project/index.ts 类型定义测试', () => {
  describe('ApiResult 通用API响应', () => {
    it('应该正确表示成功响应', () => {
      const result: ApiResult<{ id: string }> = {
        code: 200,
        message: 'success',
        data: { id: '123' }
      };

      expect(result.code).toBe(200);
      expect(result.data.id).toBe('123');
    });

    it('应该支持字符串类型的code', () => {
      const result: ApiResult = {
        code: '0000',
        message: 'success',
        data: null
      };

      expect(typeof result.code).toBe('string');
    });
  });

  describe('PageResult 分页结果', () => {
    it('应该正确表示分页数据', () => {
      const result: PageResult<Project> = {
        list: [],
        total: 100,
        page: 1,
        pageSize: 10
      };

      expect(result.total).toBe(100);
      expect(result.page).toBe(1);
    });
  });

  describe('Project 项目信息', () => {
    it('应该允许创建完整的项目信息', () => {
      const project: Project = {
        id: 'P001',
        title: 'FlowEngine工作流平台',
        name: 'FlowEngine',
        description: '企业级工作流管理平台',
        progress: 75,
        status: 'ongoing',
        leaderId: 1,
        leaderName: '张三',
        createUser: {
          id: 1,
          name: '张三',
          photo: 'https://example.com/photo.jpg'
        },
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        deadline: '2026-12-31',
        updateDate: '2026-04-01',
        memberCount: 10,
        taskCount: 100,
        completedTaskCount: 75,
        color: '#1890ff',
        priority: 'high',
        createTime: '2026-01-01 00:00:00'
      };

      expect(project.title).toBe('FlowEngine工作流平台');
      expect(project.progress).toBe(75);
      expect(project.priority).toBe('high');
    });

    it('应该支持可选字段', () => {
      const project: Project = {
        id: 'P001',
        title: '简单项目',
        progress: 0,
        status: 'planning'
      };

      expect(project.description).toBeUndefined();
      expect(project.leaderId).toBeUndefined();
    });
  });

  describe('Task 任务信息', () => {
    it('应该允许创建完整的任务信息', () => {
      const task: Task = {
        id: 'T001',
        taskId: 'TASK001',
        title: '完成模块设计',
        description: '详细设计文档',
        status: 'ongoing',
        statusText: '进行中',
        color: '#1890ff',
        priority: 'high',
        urgency: 'urgent',
        createUser: {
          id: 1,
          name: '张三',
          photo: 'https://example.com/photo.jpg'
        },
        responsibleUser: {
          id: 2,
          name: '李四',
          photo: 'https://example.com/photo2.jpg'
        },
        userId: 2,
        userName: '李四',
        userPhoto: 'https://example.com/photo2.jpg',
        startDate: '2026-04-01',
        deadline: '2026-04-15',
        startTime: '2026-04-01 09:00:00',
        endTime: '2026-04-15 18:00:00',
        projectId: 'P001',
        projectName: 'FlowEngine',
        parentTaskId: 'T000',
        joinType: 'responsible',
        consumeTime: '48h',
        procId: 'PROC001',
        stepId: 'STEP001',
        formId: 'FORM001',
        frmVer: 'v1.0',
        instId: 'INST001',
        curStep: '审批中',
        readOnly: '0',
        tableGroupName: 'default',
        abstractInFo: '任务摘要',
        createTime: '2026-04-01 00:00:00'
      };

      expect(task.title).toBe('完成模块设计');
      expect(task.status).toBe('ongoing');
      expect(task.priority).toBe('high');
    });
  });

  describe('TaskStatus 任务状态枚举', () => {
    it('应该支持所有任务状态', () => {
      const statuses: TaskStatus[] = ['unassigned', 'unstarted', 'ongoing', 'timeout', 'completed'];

      statuses.forEach(status => {
        expect(['unassigned', 'unstarted', 'ongoing', 'timeout', 'completed']).toContain(status);
      });
    });
  });

  describe('TaskJoinType 任务参与方式枚举', () => {
    it('应该支持所有参与方式', () => {
      const types: TaskJoinType[] = ['participate', 'assign', 'cc', 'responsible'];

      types.forEach(type => {
        expect(['participate', 'assign', 'cc', 'responsible']).toContain(type);
      });
    });
  });

  describe('TaskCount 任务统计', () => {
    it('应该包含完整的任务统计数据', () => {
      const count: TaskCount = {
        countAll: 100,
        countUnread: 10,
        countUnAssign: 5,
        countUnstarted: 20,
        countOngoing: 40,
        countTimeOut: 5,
        countFinished: 20
      };

      expect(count.countAll).toBe(100);
      expect(count.countFinished).toBe(20);
    });
  });

  describe('FlowInstance 流程实例信息', () => {
    it('应该正确表示流程实例', () => {
      const instance: FlowInstance = {
        taskId: 'TASK001',
        taskid: 'TASK001',
        name: '请假申请流程',
        title: '张三-请假申请',
        procId: 'PROC001',
        procid: 'PROC001',
        stepId: 'STEP001',
        stepid: 'STEP001',
        formId: 'FORM001',
        formid: 'FORM001',
        frmVer: 'v1.0',
        frmver: 'v1.0',
        instId: 'INST001',
        instid: 'INST001',
        curStep: '部门经理审批',
        curstep: '部门经理审批',
        curHandler: '李四',
        curhandler: '李四',
        userId: 1,
        userName: '张三',
        userPhoto: 'https://example.com/photo.jpg',
        startDate: '2026-04-01',
        startdate: '2026-04-01',
        urgency: 'normal',
        abstractInFo: '请假摘要',
        consumeTime: '2天',
        status: 'pending',
        readOnly: '0'
      };

      expect(instance.name).toBe('请假申请流程');
      expect(instance.curStep).toBe('部门经理审批');
    });
  });

  describe('Meeting 会议信息', () => {
    it('应该允许创建完整的会议信息', () => {
      const meeting: Meeting = {
        id: 'M001',
        title: '项目周会',
        room: {
          id: 'R001',
          name: '会议室A',
          capacity: 20,
          location: '3楼',
          equipment: ['投影仪', '白板']
        },
        status: 'not_started',
        statusText: '未开始',
        beginDate: '2026-04-10 10:00:00',
        endDate: '2026-04-10 11:00:00',
        deadline: '2026-04-10 11:00:00',
        organizer: {
          id: 1,
          name: '张三',
          photo: 'https://example.com/photo.jpg'
        },
        attendees: [
          { id: 2, name: '李四', photo: 'https://example.com/photo2.jpg' },
          { id: 3, name: '王五', photo: 'https://example.com/photo3.jpg' }
        ],
        description: '讨论项目进度',
        location: '会议室A',
        signUpCount: 15,
        createTime: '2026-04-07 00:00:00'
      };

      expect(meeting.title).toBe('项目周会');
      expect(meeting.room?.name).toBe('会议室A');
      expect(meeting.attendees).toHaveLength(2);
    });
  });

  describe('MeetingStatus 会议状态枚举', () => {
    it('应该支持所有会议状态', () => {
      const statuses: MeetingStatus[] = ['not_started', 'starting', 'ongoing', 'completed'];

      statuses.forEach(status => {
        expect(['not_started', 'starting', 'ongoing', 'completed']).toContain(status);
      });
    });
  });

  describe('Schedule 日程事件', () => {
    it('应该正确表示日程事件', () => {
      const schedule: Schedule = {
        id: 'S001',
        title: '团队培训',
        description: '新技术培训',
        type: 'meeting',
        startTime: '2026-04-15 14:00:00',
        endTime: '2026-04-15 17:00:00',
        date: '2026-04-15',
        color: '#1890ff',
        bgcolor: '#e6f7ff',
        location: '培训室',
        attendees: ['张三', '李四'],
        status: 'scheduled',
        createTime: '2026-04-07 00:00:00'
      };

      expect(schedule.type).toBe('meeting');
      expect(schedule.color).toBe('#1890ff');
    });
  });

  describe('ScheduleType 日程类型枚举', () => {
    it('应该支持所有日程类型', () => {
      const types: ScheduleType[] = ['meeting', 'task', 'reminder', 'other'];

      types.forEach(type => {
        expect(['meeting', 'task', 'reminder', 'other']).toContain(type);
      });
    });
  });

  describe('CheckInRecord 打卡记录', () => {
    it('应该正确表示打卡记录', () => {
      const record: CheckInRecord = {
        id: 'C001',
        userId: 1,
        userName: '张三',
        date: '2026-04-07',
        startDate: '2026-04-07 09:00:00',
        endDate: '2026-04-07 18:00:00',
        checkInTime: '2026-04-07 08:55:00',
        checkOutTime: '2026-04-07 18:05:00',
        checkInFlag: 1,
        checkOutFlag: 1,
        checkInStatus: '正常',
        checkOutStatus: '正常',
        checkInDevice: 'Mobile',
        checkOutDevice: 'Mobile',
        checkInIp: '192.168.1.100',
        checkOutIp: '192.168.1.100',
        checkInAddress: '公司地址',
        checkOutAddress: '公司地址',
        createTime: '2026-04-07 18:05:00'
      };

      expect(record.checkInFlag).toBe(1);
      expect(record.checkOutFlag).toBe(1);
      expect(record.checkInDevice).toBe('Mobile');
    });

    it('应该支持null的打卡时间', () => {
      const record: CheckInRecord = {
        id: 'C002',
        userId: 2,
        userName: '李四',
        date: '2026-04-07',
        startDate: '2026-04-07 09:00:00',
        endDate: '2026-04-07 18:00:00',
        checkInTime: null,
        checkOutTime: null,
        checkInFlag: 0,
        checkOutFlag: 0,
        checkInStatus: '未打卡',
        checkOutStatus: '未打卡',
        checkInDevice: 'PC',
        checkOutDevice: 'PC',
        createTime: '2026-04-07 23:59:59'
      };

      expect(record.checkInTime).toBeNull();
      expect(record.checkOutTime).toBeNull();
    });
  });

  describe('CheckInStatistics 打卡统计', () => {
    it('应该包含完整的打卡统计数据', () => {
      const stats: CheckInStatistics = {
        normal: 80,
        late: 10,
        early: 5,
        absent: 5,
        total: 100
      };

      expect(stats.normal).toBe(80);
      expect(stats.total).toBe(100);
    });
  });

  describe('DutyRecord 值班记录', () => {
    it('应该正确表示值班记录', () => {
      const record: DutyRecord = {
        id: 'D001',
        date: '2026-04-07',
        time: '08:00-20:00',
        type: 'day',
        typeText: '白班',
        leaderList: [
          {
            id: 1,
            name: '张三',
            userName: 'zhangsan',
            nickName: '小张',
            photo: 'photo1.jpg',
            deptName: '技术部',
            postName: '经理'
          }
        ],
        ontudyList: [
          {
            id: 2,
            name: '李四',
            userName: 'lisi',
            nickName: '小李',
            photo: 'photo2.jpg',
            deptName: '技术部',
            postName: '工程师'
          }
        ],
        isEdit: 1,
        status: 'scheduled',
        createTime: '2026-04-01 00:00:00'
      };

      expect(record.type).toBe('day');
      expect(record.leaderList).toHaveLength(1);
      expect(record.ontudyList).toHaveLength(1);
    });
  });

  describe('RankingItem 排行榜项', () => {
    it('应该正确表示排行榜项', () => {
      const item: RankingItem = {
        rank: 1,
        userId: 1,
        userName: '张三',
        nickName: '小张',
        avatar: 'https://example.com/avatar.jpg',
        department: '技术部',
        value: 100,
        unit: '任务',
        trend: 'up',
        change: 10,
        medal: 'gold'
      };

      expect(item.rank).toBe(1);
      expect(item.trend).toBe('up');
      expect(item.medal).toBe('gold');
    });
  });

  describe('RankingType 排名类型枚举', () => {
    it('应该支持所有排名类型', () => {
      const types: RankingType[] = ['task', 'workflow', 'checkin'];

      types.forEach(type => {
        expect(['task', 'workflow', 'checkin']).toContain(type);
      });
    });
  });

  describe('RankingPeriod 排名周期枚举', () => {
    it('应该支持所有排名周期', () => {
      const periods: RankingPeriod[] = ['day', 'week', 'month', 'year'];

      periods.forEach(period => {
        expect(['day', 'week', 'month', 'year']).toContain(period);
      });
    });
  });

  describe('NewsArticle 新闻文章', () => {
    it('应该正确表示新闻文章', () => {
      const article: NewsArticle = {
        id: 'N001',
        title: '公司新闻标题',
        category: {
          id: 'C001',
          name: '公司新闻',
          code: 'company_news',
          parentId: '0',
          sort: 1
        },
        categoryId: 'C001',
        author: {
          id: 1,
          name: '张三',
          photo: 'https://example.com/photo.jpg'
        },
        coverImage: 'https://example.com/cover.jpg',
        summary: '新闻摘要',
        content: '新闻内容...',
        publishStatus: 'published',
        publishTime: '2026-04-07 10:00:00',
        viewCount: 1000,
        likeCount: 100,
        commentCount: 50,
        createTime: '2026-04-07 09:00:00'
      };

      expect(article.title).toBe('公司新闻标题');
      expect(article.viewCount).toBe(1000);
    });
  });

  describe('KanbanBoard 看板数据', () => {
    it('应该包含看板列和任务', () => {
      const board: KanbanBoard = {
        columns: [
          { id: 'C1', name: '待办', status: 'todo', statusText: '待办', color: '#999', order: 1, taskCount: 5 },
          {
            id: 'C2',
            name: '进行中',
            status: 'doing',
            statusText: '进行中',
            color: '#1890ff',
            order: 2,
            taskCount: 10
          },
          { id: 'C3', name: '已完成', status: 'done', statusText: '已完成', color: '#52c41a', order: 3, taskCount: 20 }
        ],
        tasks: [
          {
            id: 'T1',
            title: '任务1',
            description: '任务描述',
            status: 'todo',
            priority: 'high',
            color: '#ff4d4f',
            assignee: { id: 1, name: '张三', photo: 'photo.jpg' },
            deadline: '2026-04-15',
            tags: ['紧急', '重要'],
            attachments: 2,
            comments: 5,
            subtasks: { total: 5, completed: 3 }
          }
        ]
      };

      expect(board.columns).toHaveLength(3);
      expect(board.tasks).toHaveLength(1);
      expect(board.tasks[0].subtasks?.total).toBe(5);
    });
  });

  describe('GanttTask 甘特图任务项', () => {
    it('应该正确表示甘特图任务', () => {
      const task: GanttTask = {
        id: 'G1',
        title: '项目阶段一',
        name: '阶段一',
        startDate: '2026-04-01',
        endDate: '2026-04-30',
        deadline: '2026-04-30',
        progress: 50,
        status: 'ongoing',
        statusText: '进行中',
        parentId: null,
        children: [
          {
            id: 'G1-1',
            title: '子任务1',
            startDate: '2026-04-01',
            endDate: '2026-04-15',
            progress: 100,
            status: 'completed',
            statusText: '已完成',
            parentId: 'G1'
          }
        ],
        assignees: [{ id: 1, name: '张三', photo: 'photo.jpg' }],
        dependencies: ['G0'],
        color: '#1890ff',
        isMilestone: false,
        isCritical: true
      };

      expect(task.progress).toBe(50);
      expect(task.isCritical).toBe(true);
      expect(task.children).toHaveLength(1);
    });
  });

  describe('GanttConfig 甘特图视图配置', () => {
    it('应该支持所有视图模式', () => {
      const configs: GanttConfig[] = [
        { viewMode: 'day', showProgress: true, showCriticalPath: true, showDependencies: true },
        { viewMode: 'week', showProgress: true, showCriticalPath: false, showDependencies: false },
        { viewMode: 'month', showProgress: false, showCriticalPath: false, showDependencies: false }
      ];

      configs.forEach(config => {
        expect(['day', 'week', 'month']).toContain(config.viewMode);
      });
    });
  });

  describe('ProjectPanelItem 首页面板布局项', () => {
    it('应该正确表示面板布局项', () => {
      const panel: ProjectPanelItem = {
        instanceId: 'PI001',
        panelId: 'P001',
        panelCode: 'project_stats',
        panelName: '项目统计',
        componentPath: '/components/ProjectStats',
        configJson: '{"refreshInterval": 300}',
        dataApi: '/api/project/stats',
        span: 6,
        height: 300,
        x: 0,
        y: 0,
        sort: 1,
        collapsed: false,
        refreshing: false
      };

      expect(panel.span).toBe(6);
      expect(panel.height).toBe(300);
    });
  });
});

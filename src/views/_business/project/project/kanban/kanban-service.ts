/**
 * 看板数据访问层
 *
 * 当前实现：localStorage 持久化，按 projectId 隔离每个项目的看板。
 *
 * 以后换为后台：只需替换 loadBoard / saveBoard 的内部实现为对应后端接口，
 * 组件层调用方式保持不变（接口契约见 KanbanBoard / KanbanCard）。
 * 建议后端提供：GET /kanban/{projectId} 与 PUT /kanban/{projectId}，
 * 入参/出参直接复用本文件的 KanbanBoard 结构即可。
 */
import type { ColumnId, KanbanBoard, KanbanCard, Priority } from './kanban-types';

const STORAGE_PREFIX = 'kanban:board:';

/** 生成短随机 id（避免引入额外依赖，保证可离线运行） */
function genId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function storageKey(projectId: string): string {
  return `${STORAGE_PREFIX}${projectId}`;
}

/** 默认演示数据：首次进入某项目且无本地数据时填充，便于直接体验拖拽与看板 */
function seedBoard(): KanbanBoard {
  return {
    todo: [
      {
        id: genId(),
        title: '梳理项目需求文档',
        description: '与产品确认 MVP 范围，输出需求清单与验收标准。',
        priority: 'high',
        assignee: { name: '陈伟华', color: '#0088fe' },
        createdAt: Date.now()
      },
      {
        id: genId(),
        title: '搭建本地开发环境',
        description: '安装依赖、配置代码规范与提交钩子。',
        priority: 'medium',
        assignee: { name: '李娜', color: '#18a058' },
        createdAt: Date.now()
      },
      {
        id: genId(),
        title: '收集竞品资料',
        description: '',
        priority: 'low',
        assignee: null,
        createdAt: Date.now()
      }
    ],
    'in-progress': [
      {
        id: genId(),
        title: '设计看板交互原型',
        description: '三列布局、卡片拖拽、新增/编辑弹窗。',
        priority: 'high',
        assignee: { name: '王强', color: '#7c5cff' },
        createdAt: Date.now()
      }
    ],
    done: [
      {
        id: genId(),
        title: '项目立项评审',
        description: '已完成立项与资源评估。',
        priority: 'medium',
        assignee: { name: '陈伟华', color: '#0088fe' },
        createdAt: Date.now()
      }
    ]
  };
}

/** 读取指定项目的看板；本地无数据则写入并返回默认演示数据 */
export function loadBoard(projectId: string): KanbanBoard {
  try {
    const raw = localStorage.getItem(storageKey(projectId));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KanbanBoard>;
      // 兜底：保证三列结构始终存在，防止旧数据缺列导致渲染异常
      return {
        todo: parsed.todo ?? [],
        'in-progress': parsed['in-progress'] ?? [],
        done: parsed.done ?? []
      };
    }
  } catch (err) {
    console.warn('[kanban] 读取本地看板数据失败，已回退默认数据', err);
  }
  const seeded = seedBoard();
  saveBoard(projectId, seeded);
  return seeded;
}

/** 保存指定项目的看板到本地 */
export function saveBoard(projectId: string, board: KanbanBoard): void {
  try {
    localStorage.setItem(storageKey(projectId), JSON.stringify(board));
  } catch (err) {
    console.warn('[kanban] 保存本地看板数据失败', err);
  }
}

/** 创建一张新卡片（附带 id 与创建时间） */
export function createCard(partial: Omit<KanbanCard, 'id' | 'createdAt'>): KanbanCard {
  return {
    id: genId(),
    createdAt: Date.now(),
    ...partial
  };
}

/** 在任意列中查找卡片及其所在列 */
export function findCard(
  board: KanbanBoard,
  cardId: string
): { column: ColumnId; index: number; card: KanbanCard } | null {
  for (const column of Object.keys(board) as ColumnId[]) {
    const index = board[column].findIndex(c => c.id === cardId);
    if (index !== -1) {
      return { column, index, card: board[column][index] };
    }
  }
  return null;
}

/** 将卡片从源列移动到目标列的目标位置（同一列内重排时自动修正偏移） */
export function moveCard(board: KanbanBoard, cardId: string, toColumn: ColumnId, toIndex: number): void {
  const located = findCard(board, cardId);
  if (!located) return;

  const [card] = board[located.column].splice(located.index, 1);
  const target = board[toColumn];

  // 同列且从前方移走时，目标下标需前移一位
  let insertAt = toIndex;
  if (located.column === toColumn && located.index < toIndex) {
    insertAt = toIndex - 1;
  }
  insertAt = Math.max(0, Math.min(insertAt, target.length));
  target.splice(insertAt, 0, card);
}

export type { ColumnId, KanbanBoard, KanbanCard, Priority };

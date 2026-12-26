/**
 * 【对齐trunk trunk/src/utils/sortWorker:Web Worker排序】
 * SortWorker - 文件列表排序 Web Worker
 *
 * 用于在后台线程中对大量文件进行排序，避免阻塞主线程
 * 当文件数量超过1000时启用Worker排序以提升性能
 */

import type { SortType } from '@/types/api/file';

/** Worker消息类型 */
type WorkerMessageType = 'SORT' | 'READY';

/** 排序参数 */
interface SortParams {
  list: any[];
  sortKey: SortType;
  ascending: boolean;
}

/** Worker请求消息 */
interface WorkerRequest {
  type: WorkerMessageType;
  requestId?: number;
  data?: SortParams;
}

/** Worker响应消息 */
interface WorkerResponse {
  type: string;
  requestId?: number;
  result?: any[];
  error?: string;
}

/** 文件项类型（与主线程类型对应） */
interface WorkerFileItem {
  id?: string | number;
  fileShowName?: string;
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  fileHref?: string;
  createDate?: string;
  updateDate?: string;
  [key: string]: any;
}

/** 请求ID计数器 */
const requestIdCounter = 0;

/**
 * 【对齐trunk trunk/src/utils/sortWorker:Web Worker排序】
 * 排序函数 - 在Worker线程中执行
 */
function sortFiles(list: any[], sortKey: SortType, ascending: boolean): any[] {
  if (!list || list.length === 0) return [];

  // 数据去重
  const deduplicatedList = deduplicateById(list);

  let sorted: WorkerFileItem[];

  switch (sortKey) {
    case '按修改时间':
      sorted = [...deduplicatedList].sort((a, b) => {
        const timeA = a.updateDate ? new Date(a.updateDate).getTime() : 0;
        const timeB = b.updateDate ? new Date(b.updateDate).getTime() : 0;
        return timeA - timeB;
      });
      break;

    case '按创建时间':
      sorted = [...deduplicatedList].sort((a, b) => {
        const timeA = a.createDate ? new Date(a.createDate).getTime() : 0;
        const timeB = b.createDate ? new Date(b.createDate).getTime() : 0;
        return timeA - timeB;
      });
      break;

    case '按名称':
    case '按名字':
      sorted = [...deduplicatedList].sort((a, b) => {
        const nameA = a.fileShowName || a.fileName || '';
        const nameB = b.fileShowName || b.fileName || '';
        return nameA.localeCompare(nameB);
      });
      break;

    default:
      sorted = deduplicatedList;
  }

  // 处理升降序
  // 创建时间默认降序，其他默认降序
  const shouldReverse = sortKey === '按创建时间' ? ascending : !ascending;
  if (shouldReverse) {
    sorted.reverse();
  }

  // 文件夹排在前面
  const dirList = sorted.filter(item => item.fileType === 'dir');
  const fileList = sorted.filter(item => item.fileType !== 'dir');

  return [...dirList, ...fileList];
}

/**
 * 数据去重函数
 */
function deduplicateById(list: WorkerFileItem[]): WorkerFileItem[] {
  if (!list || list.length === 0) return [];

  // 仅用 has 判重，值写入 true；Map 值类型按实际写入声明为 boolean（原泛型误写为 WorkerFileItem）
  const seen = new Map<string, boolean>();
  const result: WorkerFileItem[] = [];

  for (const item of list) {
    if (item && item.id !== undefined) {
      const id = String(item.id);
      if (!seen.has(id)) {
        seen.set(id, true);
        result.push(item);
      }
    }
  }

  return result;
}

/**
 * 处理Worker消息
 */
addEventListener('message', ({ data }: MessageEvent<WorkerRequest>) => {
  const { type, requestId, data: requestData } = data;

  try {
    switch (type) {
      case 'SORT': {
        if (!requestData) {
          throw new Error('排序参数不能为空');
        }

        const { list, sortKey, ascending } = requestData;
        const sortedList = sortFiles(list, sortKey, ascending);

        // 如果有requestId，需要返回响应
        if (requestId !== undefined) {
          const response: WorkerResponse = {
            type: 'SORT_RESULT',
            requestId,
            result: sortedList
          };
          postMessage(response);
        } else {
          // 兼容旧的无requestId方式
          const response: WorkerResponse = {
            type: 'SORT_RESULT',
            result: sortedList
          };
          postMessage(response);
        }
        break;
      }

      default:
        console.warn(`[SortWorker] 未知消息类型: ${type}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[SortWorker] 排序错误:', errorMessage);

    if (requestId !== undefined) {
      const response: WorkerResponse = {
        type: 'SORT_ERROR',
        requestId,
        error: errorMessage
      };
      postMessage(response);
    }
  }
});

/**
 * 通知主线程Worker已就绪
 */
postMessage({ type: 'READY' });

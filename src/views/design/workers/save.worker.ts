/**
 * SaveWorker - 保存性能优化 Web Worker
 *
 * 20260321-陈伟华-在 Worker 线程中执行数据序列化，避免阻塞主线程
 */

/**
 * 20260321-陈伟华-请求类型
 */
type RequestType = 'SERIALIZE' | 'PARSE' | 'DIFF_CALCULATE';

/**
 * 20260321-陈伟华-请求配置
 */
interface WorkerRequest {
  type: RequestType;
  requestId: number;
  data?: any;
  options?: any;
}

/**
 * 20260321-陈伟华-处理序列化请求
 */
function handleSerialize(data: any): string {
  return JSON.stringify(data);
}

/**
 * 20260321-陈伟华-处理反序列化请求
 */
function handleParse(jsonString: string): any {
  return JSON.parse(jsonString);
}

/**
 * 20260321-陈伟华-计算差异
 */
function handleDiffCalculate(oldData: any, newData: any): any {
  const result = {
    added: [] as any[],
    updated: [] as any[],
    deleted: [] as string[],
    hasDiff: false
  };

  const oldObjects = oldData.objects || [];
  const newObjects = newData.objects || [];

  // 构建索引
  const oldMap = new Map<string, any>();
  for (const obj of oldObjects) {
    if (obj.id) {
      oldMap.set(obj.id, obj);
    }
  }

  const newMap = new Map<string, any>();
  for (const obj of newObjects) {
    if (obj.id) {
      newMap.set(obj.id, obj);
    }
  }

  // 查找新增和更新的元素
  for (const obj of newObjects) {
    if (!obj.id) continue;

    const oldObj = oldMap.get(obj.id);

    if (!oldObj) {
      result.added.push(obj);
      result.hasDiff = true;
    } else if (JSON.stringify(oldObj) !== JSON.stringify(obj)) {
      result.updated.push({ id: obj.id, changes: { old: oldObj, new: obj } });
      result.hasDiff = true;
    }
  }

  // 查找删除的元素
  for (const obj of oldObjects) {
    if (obj.id && !newMap.has(obj.id)) {
      result.deleted.push(obj.id);
      result.hasDiff = true;
    }
  }

  return result;
}

/**
 * 20260321-陈伟华-处理消息
 */
addEventListener('message', ({ data }: MessageEvent<WorkerRequest>) => {
  const { type, requestId, data: requestData, options } = data;

  try {
    let result: any;

    switch (type) {
      case 'SERIALIZE':
        result = handleSerialize(requestData);
        break;

      case 'PARSE':
        result = handleParse(requestData);
        break;

      case 'DIFF_CALCULATE':
        result = handleDiffCalculate(requestData.oldData, requestData.newData);
        break;

      default:
        throw new Error(`Unknown request type: ${type}`);
    }

    postMessage({
      type: `${type}_RESULT`,
      requestId,
      result
    });
  } catch (error) {
    postMessage({
      type: `${type}_ERROR`,
      requestId,
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

/**
 * 20260321-陈伟华-通知主线程：Worker 已就绪
 */
postMessage({ type: 'READY' });

/**
 * 批量删除工具函数
 * 【对齐trunk trunk/src/components/File/DocumentPage/DeleteProgressModal.vue:批量删除进度】
 */
import { fetchDel } from '@/service/api/file';

export interface DeleteProgress {
  total: number;
  deleted: number;
  failed: number;
  isCompleted: boolean;
  hasError: boolean;
}

export interface DeleteResult {
  success: boolean;
  deletedCount: number;
  failedCount: number;
  errorMessage?: string;
}

export type ProgressCallback = (progress: DeleteProgress) => void;

/**
 * 批量删除文件，支持分批删除并实时报告进度
 * @param filePaths 要删除的文件路径列表
 * @param onProgress 进度回调函数
 * @param batchSize 每批删除数量，默认5个
 * @returns 删除结果
 */
export async function smartDelete(
  filePaths: string[],
  onProgress: ProgressCallback,
  batchSize: number = 5
): Promise<DeleteResult> {
  const total = filePaths.length;
  let deleted = 0;
  let failed = 0;

  const initialProgress: DeleteProgress = {
    total,
    deleted: 0,
    failed: 0,
    isCompleted: false,
    hasError: false
  };

  onProgress(initialProgress);

  const batches: string[][] = [];
  for (let i = 0; i < total; i += batchSize) {
    batches.push(filePaths.slice(i, i + batchSize));
  }

  for (const batch of batches) {
    try {
      const res = await fetchDel({ path: batch });

      // 历史代码按后端信封 res.code 判断；当前 request 扁平返回类型仅声明
      // data/error/response，这里做只读断言，运行时访问表达式与原来完全一致。
      const resCode = (res as unknown as { code?: number | string }).code;
      if (resCode === 0 || resCode === '0') {
        deleted += batch.length;
      } else {
        failed += batch.length;
      }
    } catch (error) {
      console.error('批量删除失败:', error);
      failed += batch.length;
    }

    onProgress({
      total,
      deleted,
      failed,
      isCompleted: deleted + failed >= total,
      hasError: failed > 0
    });

    if (deleted + failed < total) {
      await sleep(100);
    }
  }

  const finalProgress: DeleteProgress = {
    total,
    deleted,
    failed,
    isCompleted: true,
    hasError: failed > 0
  };

  onProgress(finalProgress);

  return {
    success: failed === 0,
    deletedCount: deleted,
    failedCount: failed,
    errorMessage: failed > 0 ? `删除失败 ${failed} 个文件` : undefined
  };
}

/**
 * 延迟函数
 * @param ms 毫秒数
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 批量删除文件（简化版，不报告进度）
 * @param filePaths 要删除的文件路径列表
 * @param batchSize 每批删除数量，默认5个
 * @returns 删除结果
 */
export async function batchDelete(filePaths: string[], batchSize: number = 5): Promise<DeleteResult> {
  return smartDelete(filePaths, () => {}, batchSize);
}

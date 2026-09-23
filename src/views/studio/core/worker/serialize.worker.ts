/**
 * 大页 JSON.stringify 卸载（文档 11 D19.15 / P2-T38-01）。
 * 主线程只做 structured clone + 收结果；stringify 在 Worker 内完成。
 * 20260923-chenweihua
 */

interface Request {
  id: number;
  value: unknown;
}

interface Response {
  id: number;
  result?: string;
  error?: string;
}

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, value } = event.data;
  try {
    const result = JSON.stringify(value);
    const reply: Response = { id, result };
    (self as DedicatedWorkerGlobalScope).postMessage(reply);
  } catch (err) {
    const reply: Response = {
      id,
      error: err instanceof Error ? err.message : String(err)
    };
    (self as DedicatedWorkerGlobalScope).postMessage(reply);
  }
};

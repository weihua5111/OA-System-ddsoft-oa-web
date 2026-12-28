/**
 * 20261227-W5：命令面板 → 工作台的 prompt 请求总线。
 * 当用户已在 /audit/workspace 时，面板直接投递 prompt（避免同 query 不触发 watch）；
 * 不在工作台时由面板 router.push('/audit/workspace?prompt=...')，工作台挂载后消费。
 */
import { ref } from 'vue';
import type { AuditNavRole } from '../nav';

export interface WorkspacePromptRequest {
  nonce: number;
  prompt: string;
  role?: AuditNavRole;
}

export const workspacePromptRequest = ref<WorkspacePromptRequest | null>(null);

export function requestWorkspacePrompt(prompt: string, role?: AuditNavRole): void {
  workspacePromptRequest.value = { nonce: Date.now() + Math.floor(Math.random() * 1000), prompt, role };
}

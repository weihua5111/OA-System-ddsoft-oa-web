/**
 * 文件管理域能力注册表（20261228-chenweihua）。
 * 仅登记后端 spec/actions 已存在的 file.* 六条能力；file.delete 为 L4 且 agent_allowed=false，
 * 因此 handoffOnly，不进入 /action/invoke，由传统视图完成人工确认办理。
 */
import { FILEMANAGER_DEFAULT_CLASSIC_ROUTE, FILEMANAGER_ROUTES } from '../semantic/objects';
import type { FileCapability } from './types';

const CAPABILITY_DEFS: FileCapability[] = [
  {
    id: 'file.list',
    title: '查询文件列表',
    description: '查询当前用户可见的文件（本人创建、公开或已授权），返回文件摘要、数量与来源引用。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'keyword', label: '文件名关键词', type: 'string' },
      { name: 'limit', label: '最多返回条数', type: 'integer', min: 1, max: 30 }
    ],
    fallbackRoute: FILEMANAGER_DEFAULT_CLASSIC_ROUTE,
    resultKind: 'list',
    keywords: ['查询文件列表', '我的文件', '文件列表', '查文件', '搜索文件', '可见文件', 'file list']
  },
  {
    id: 'file.detail',
    title: '查看文件详情',
    description: '按文件 ID 查看单个可见文件的元数据；沿用经典详情接口的读权限校验并剔除物理路径。',
    kind: 'READ',
    riskLevel: 0,
    requiresConfirmation: false,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [{ name: 'id', label: '文件 ID', type: 'integer', required: true, min: 1 }],
    fallbackRoute: FILEMANAGER_DEFAULT_CLASSIC_ROUTE,
    resultKind: 'detail',
    keywords: ['查看文件详情', '文件详情', '文件信息', '文件元数据', 'file detail']
  },
  {
    id: 'file.folder.create',
    title: '新建文件夹',
    description: '以当前用户身份创建文件夹（L1，前端二次确认后经网关执行，留空父目录 ID 表示根目录）。',
    kind: 'WRITE',
    riskLevel: 1,
    requiresConfirmation: true,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'folderName', label: '文件夹名称', type: 'string', required: true },
      { name: 'parentId', label: '父目录 ID', type: 'integer', min: 1 }
    ],
    fallbackRoute: FILEMANAGER_DEFAULT_CLASSIC_ROUTE,
    resultKind: 'write',
    keywords: ['新建文件夹', '创建文件夹', '新建目录', 'create folder']
  },
  {
    id: 'file.rename',
    title: '重命名文件',
    description: '重命名本人文件（L2 COMMAND，提交后由网关确认闸门生成确认单，批准后才写入）。',
    kind: 'WRITE',
    riskLevel: 2,
    requiresConfirmation: true,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'id', label: '文件 ID', type: 'integer', required: true, min: 1 },
      { name: 'fileName', label: '新文件名', type: 'string', required: true }
    ],
    fallbackRoute: FILEMANAGER_DEFAULT_CLASSIC_ROUTE,
    resultKind: 'write',
    keywords: ['重命名文件', '文件改名', '改名', 'rename file']
  },
  {
    id: 'file.move',
    title: '移动文件',
    description: '把本人文件移动到目标目录（L2 COMMAND，需网关确认；目标目录留空表示根目录）。',
    kind: 'WRITE',
    riskLevel: 2,
    requiresConfirmation: true,
    requiresHumanApproval: false,
    handoffOnly: false,
    inputs: [
      { name: 'id', label: '文件 ID', type: 'integer', required: true, min: 1 },
      { name: 'parentId', label: '目标目录 ID', type: 'string', required: true, allowEmpty: true }
    ],
    fallbackRoute: FILEMANAGER_DEFAULT_CLASSIC_ROUTE,
    resultKind: 'write',
    keywords: ['移动文件', '移动到', '调整目录', 'move file']
  },
  {
    id: 'file.delete',
    title: '删除文件',
    description: '删除本人文件至回收站（L4 COMMAND，后端 agent_allowed=false，需人工在传统视图确认办理）。',
    kind: 'WRITE',
    riskLevel: 4,
    requiresConfirmation: true,
    requiresHumanApproval: true,
    handoffOnly: true,
    handoffReason:
      '后端契约为 L4 且 agent_allowed=false，删除须人工核对文件并走回收站确认，工作台不调用 /action/invoke。',
    inputs: [{ name: 'id', label: '文件 ID', type: 'integer', required: true, min: 1 }],
    fallbackRoute: FILEMANAGER_ROUTES.traditional,
    resultKind: 'handoff',
    keywords: ['删除文件', '移除文件', '删除', 'delete file']
  }
];

const registry = new Map<string, FileCapability>();

export function registerFileCapability(capability: FileCapability): void {
  if (!capability?.id?.trim()) throw new Error('能力注册失败：缺少 id');
  registry.set(capability.id, capability);
}

for (const def of CAPABILITY_DEFS) registerFileCapability(def);

export function listFileCapabilities(): FileCapability[] {
  return Array.from(registry.values());
}

export function getFileCapability(id: string): FileCapability | undefined {
  return registry.get(id);
}

export interface FileCapabilityInputValidation {
  ok: boolean;
  errors: string[];
  args: Record<string, unknown>;
}

function isEmptyValue(raw: unknown): boolean {
  return raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
}

function coerceInput(
  input: FileCapability['inputs'][number],
  raw: unknown
): { error?: string; present: boolean; value?: unknown } {
  if (isEmptyValue(raw)) {
    if (input.required) {
      if (input.allowEmpty) return { present: true, value: '' };
      return { present: false, error: `请填写「${input.label}」` };
    }
    return { present: false };
  }
  if (input.type === 'integer') {
    const text = typeof raw === 'number' ? raw : String(raw).trim();
    let num = Number.NaN;
    if (typeof text === 'number') num = text;
    else if (/^-?\d+$/.test(text)) num = Number(text);
    if (!Number.isInteger(num)) return { present: false, error: `「${input.label}」必须为整数` };
    if (input.min !== undefined && num < input.min) {
      return { present: false, error: `「${input.label}」不能小于 ${input.min}` };
    }
    if (input.max !== undefined && num > input.max) {
      return { present: false, error: `「${input.label}」不能大于 ${input.max}` };
    }
    return { present: true, value: num };
  }
  return { present: true, value: typeof raw === 'string' ? raw.trim() : String(raw).trim() };
}

/** 只保留 Action input schema 声明的字段，避免 additionalProperties=false 拒绝网关调用。 */
export function validateFileCapabilityInput(
  capability: FileCapability,
  rawInput: Record<string, unknown> = {}
): FileCapabilityInputValidation {
  const errors: string[] = [];
  const args: Record<string, unknown> = {};
  const source = rawInput && typeof rawInput === 'object' ? rawInput : {};
  for (const input of capability.inputs) {
    const coerced = coerceInput(input, source[input.name]);
    if (coerced.error) errors.push(coerced.error);
    else if (coerced.present) args[input.name] = coerced.value;
  }
  return { ok: errors.length === 0, errors, args };
}

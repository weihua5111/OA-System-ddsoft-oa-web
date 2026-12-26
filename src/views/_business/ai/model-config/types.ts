/** 模型配置页公共类型。 */
export interface ConnectionTestState {
  state: "testing" | "ok" | "fail";
  message: string;
  durationMs?: number;
}

export interface EditableModel {
  key: string;
  modelKey: string;
  displayName: string;
  modelType: string;
  contextLength: number;
  maxOutput: number;
  checked: boolean;
}

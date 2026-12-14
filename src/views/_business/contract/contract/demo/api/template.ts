import { genSid, mockDb } from '../mock/db';
import { fuzzyMatch, pageSlice, request } from '../utils/request';
import type { ContractTemplate, PageQuery, PageResult } from '../types';

export interface TemplateQuery extends PageQuery {
  keyword?: string;
  category?: string;
  riskLevel?: string;
}

export function getTemplateList(query: TemplateQuery): Promise<PageResult<ContractTemplate>> {
  return request(() => {
    let list = [...mockDb.templates];
    list = fuzzyMatch(list, query.keyword, t => `${t.name} ${t.description}`);
    if (query.category) list = list.filter(t => t.category === query.category);
    if (query.riskLevel) list = list.filter(t => t.riskLevel === query.riskLevel);
    return pageSlice(list, query);
  });
}

export function getTemplateCategories(): Promise<string[]> {
  return request(() => Array.from(new Set(mockDb.templates.map(t => t.category))));
}

export function getTemplateById(id: string): Promise<ContractTemplate | undefined> {
  return request(() => mockDb.findById(mockDb.templates, id));
}

export async function previewTemplate(id: string): Promise<ContractTemplate | undefined> {
  const t = await getTemplateById(id);
  if (t) t.useCount += 1;
  return t;
}

export function createTemplate(input: Partial<ContractTemplate>): Promise<ContractTemplate> {
  return request(() => {
    const t: ContractTemplate = {
      id: genSid('tp'),
      name: input.name ?? '',
      category: input.category ?? '通用',
      riskLevel: input.riskLevel ?? 'medium',
      useCount: 0,
      description: input.description ?? '',
      sections: input.sections ?? [],
      updatedAt: new Date().toISOString().slice(0, 10)
    };
    mockDb.templates.push(t);
    return t;
  });
}

export function deleteTemplate(id: string): Promise<boolean> {
  return request(() => mockDb.remove(mockDb.templates, id));
}

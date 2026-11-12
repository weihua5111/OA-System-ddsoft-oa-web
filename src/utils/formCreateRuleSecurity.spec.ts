import { describe, expect, it } from 'vitest';
import { stripFormCreateFunctions } from '@/utils/formCreateRuleSecurity';

describe('stripFormCreateFunctions', () => {
  it('剥离 parseFn 会复活执行的全部函数字符串前缀', () => {
    expect(stripFormCreateFunctions('$FN:alert(1)')).toBe('');
    expect(stripFormCreateFunctions('$EXEC:alert(1)')).toBe('');
    expect(stripFormCreateFunctions('$FNX:alert(1)')).toBe('');
    expect(stripFormCreateFunctions('[[FORM-CREATE-PREFIX-function(){return 1}-FORM-CREATE-SUFFIX]]')).toBe('');
    expect(stripFormCreateFunctions('function () { return 1 }')).toBe('');
    expect(stripFormCreateFunctions('function($inject){return $inject}')).toBe('');
    expect(stripFormCreateFunctions('  $FN:alert(1)')).toBe('');
  });

  it('普通字符串与形似前缀的业务值不受影响', () => {
    expect(stripFormCreateFunctions('admin')).toBe('admin');
    expect(stripFormCreateFunctions('functionality')).toBe('functionality');
    expect(stripFormCreateFunctions('$GLOBAL:myEvent')).toBe('$GLOBAL:myEvent');
    expect(stripFormCreateFunctions(123)).toBe(123);
    expect(stripFormCreateFunctions(null)).toBe(null);
  });

  it('递归覆盖 rule 树与 options 的任意深度', () => {
    const rule = [
      {
        type: 'input',
        field: 'name',
        value: '$FN:fetch("https://evil")',
        props: {
          type: 'text',
          rule: [{ type: 'input', update: 'function(){return 1}' }]
        },
        on: { change: '$EXEC:alert(1)' }
      }
    ];
    const out = stripFormCreateFunctions(rule);
    expect(out[0].value).toBe('');
    expect(out[0].on.change).toBe('');
    expect(out[0].props.rule[0].update).toBe('');
    expect(out[0].field).toBe('name');
    expect(out[0].props.type).toBe('text');
  });
});

import { isNosebridgeError } from '../errors';

function coded(code: string): Error {
  return Object.assign(new Error('boom'), { code });
}

describe('isNosebridgeError', () => {
  it('accepts errors with a string code', () => {
    expect(isNosebridgeError(coded('NOT_REGISTERED'))).toBe(true);
  });

  it('matches a specific code', () => {
    expect(isNosebridgeError(coded('NOT_REGISTERED'), 'NOT_REGISTERED')).toBe(true);
    expect(isNosebridgeError(coded('NOT_REGISTERED'), 'SESSION_IDLE')).toBe(false);
  });

  it('rejects plain errors and non-errors', () => {
    expect(isNosebridgeError(new Error('x'))).toBe(false);
    expect(isNosebridgeError({ code: 'NOT_REGISTERED', message: 'x' })).toBe(false);
    expect(isNosebridgeError(null)).toBe(false);
  });
});

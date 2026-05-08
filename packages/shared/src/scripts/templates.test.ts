import { describe, it, expect } from 'vitest';
import { interpolateScript, buildVoicePayload, SCRIPT_TEMPLATES } from './templates.js';

describe('interpolateScript', () => {
  it('replaces all 3 placeholders', () => {
    const out = interpolateScript('Ciao {firstName}, sono {agentName}, mi ha dato {referrerName}.', {
      firstName: 'Mario',
      referrerName: 'Luigi',
      agentName: 'Giuseppe',
    });
    expect(out).toBe('Ciao Mario, sono Giuseppe, mi ha dato Luigi.');
  });

  it('defaults agentName to Giuseppe', () => {
    const out = interpolateScript('Sono {agentName}', { firstName: 'X' });
    expect(out).toBe('Sono Giuseppe');
  });

  it('defaults referrerName to "un nostro cliente"', () => {
    const out = interpolateScript('mi ha dato {referrerName}', { firstName: 'X' });
    expect(out).toBe('mi ha dato un nostro cliente');
  });

  it('replaces multiple occurrences of the same placeholder', () => {
    const out = interpolateScript('{firstName} hi {firstName}', { firstName: 'Anna' });
    expect(out).toBe('Anna hi Anna');
  });
});

describe('buildVoicePayload', () => {
  it('produces firstMessage + systemPrompt for REFERRAL', () => {
    const p = buildVoicePayload('REFERRAL', { firstName: 'Mario', referrerName: 'Luigi' });
    expect(p.firstMessage).toContain('Mario');
    expect(p.firstMessage).toContain('Luigi');
    expect(p.firstMessage).toContain('Giuseppe');
    expect(p.systemPrompt).toContain('REFERRAL');
    expect(p.enabledTools).toContain('book_appointment');
  });

  it('produces RIATTIVAZIONE script with no referrer needed', () => {
    const p = buildVoicePayload('RIATTIVAZIONE', { firstName: 'Anna' });
    expect(p.firstMessage).toContain('Anna');
    expect(p.systemPrompt).toContain('RIATTIVAZIONE');
  });

  it('produces WIN_BACK script', () => {
    const p = buildVoicePayload('WIN_BACK', { firstName: 'Luca' });
    expect(p.systemPrompt).toContain('WIN-BACK');
    expect(p.firstMessage).toContain('Luca');
  });

  it('all 3 script templates have the 4 standard tools', () => {
    for (const t of Object.values(SCRIPT_TEMPLATES)) {
      expect(t.enabledTools).toEqual(
        expect.arrayContaining([
          'book_appointment',
          'transfer_to_human',
          'mark_do_not_call',
          'request_callback',
        ]),
      );
    }
  });
});

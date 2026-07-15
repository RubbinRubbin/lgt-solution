import { randomUUID } from 'node:crypto';
import type {
  OutboundCallRequest,
  OutboundCallResponse,
  VoiceProvider,
} from './types.js';

/**
 * Mock voice provider: registra in memoria e logga, niente chiamate vere.
 *
 * Usato in dev quando mancano le creds ElevenLabs (o FORCE_MOCK_VOICE=true).
 * Permette di iterare sull'orchestrazione senza bruciare crediti reali.
 */
export class MockVoiceProvider implements VoiceProvider {
  readonly name = 'mock';
  private readonly calls = new Map<string, OutboundCallRequest>();
  private readonly logger: { info: (obj: unknown, msg?: string) => void };

  constructor(logger: { info: (obj: unknown, msg?: string) => void }) {
    this.logger = logger;
  }

  async startOutboundCall(req: OutboundCallRequest): Promise<OutboundCallResponse> {
    const sid = `MOCK_CA_${randomUUID()}`;
    const conv = `MOCK_CV_${randomUUID()}`;
    this.calls.set(sid, req);
    this.logger.info(
      {
        event: 'mock.start_call',
        sid,
        to: req.toE164,
        scriptType: req.scriptType,
        firstName: req.vars.firstName,
      },
      'mock outbound call started',
    );
    return { providerCallId: sid, conversationId: conv };
  }

  /** Per test/debug: ritorna le chiamate "in corso" mock-side. */
  listActive(): Array<{ sid: string; req: OutboundCallRequest }> {
    return Array.from(this.calls.entries()).map(([sid, req]) => ({ sid, req }));
  }
}

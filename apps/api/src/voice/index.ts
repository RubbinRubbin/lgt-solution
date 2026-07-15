import { isProviderConfigured } from '@lgt/shared/env';
import type { ApiEnv } from '@lgt/shared/env';
import { ElevenLabsSipProvider } from './elevenlabs-sip-provider.js';
import { MockVoiceProvider } from './mock-provider.js';
import type { VoiceProvider } from './types.js';

let _provider: VoiceProvider | undefined;

/**
 * Ritorna il provider voce attivo.
 * Sceglie real (ElevenLabs SIP trunk su DIDWW) se le creds sono presenti,
 * altrimenti mock.
 */
export function getVoiceProvider(
  env: ApiEnv,
  logger: { info: (obj: unknown, msg?: string) => void },
): VoiceProvider {
  if (_provider) return _provider;

  if (isProviderConfigured(env, 'elevenlabs')) {
    logger.info({ provider: 'elevenlabs-sip' }, 'voice provider initialized');
    _provider = new ElevenLabsSipProvider({
      apiKey: env.ELEVENLABS_API_KEY!,
      agentId: env.ELEVENLABS_AGENT_ID!,
      agentPhoneNumberId: env.ELEVENLABS_AGENT_PHONE_NUMBER_ID!,
    });
  } else {
    logger.info(
      { provider: 'mock' },
      'voice provider initialized (mock — credentials missing or FORCE_MOCK_VOICE=true)',
    );
    _provider = new MockVoiceProvider(logger);
  }
  return _provider;
}

export type { VoiceProvider } from './types.js';
export type {
  OutboundCallRequest,
  OutboundCallResponse,
} from './types.js';

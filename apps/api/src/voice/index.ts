import { isProviderConfigured } from '@lgt/shared/env';
import type { ApiEnv } from '@lgt/shared/env';
import { ElevenLabsTwilioProvider } from './elevenlabs-twilio-provider.js';
import { MockVoiceProvider } from './mock-provider.js';
import type { VoiceProvider } from './types.js';

let _provider: VoiceProvider | undefined;

/**
 * Ritorna il provider voce attivo.
 * Sceglie real (ElevenLabs+Twilio) se le creds sono presenti, altrimenti mock.
 */
export function getVoiceProvider(
  env: ApiEnv,
  logger: { info: (obj: unknown, msg?: string) => void },
): VoiceProvider {
  if (_provider) return _provider;

  const twilioOk = isProviderConfigured(env, 'twilio');
  const elevenOk = isProviderConfigured(env, 'elevenlabs');

  if (twilioOk && elevenOk) {
    logger.info({ provider: 'elevenlabs+twilio' }, 'voice provider initialized');
    _provider = new ElevenLabsTwilioProvider({
      twilioAccountSid: env.TWILIO_ACCOUNT_SID!,
      twilioAuthToken: env.TWILIO_AUTH_TOKEN!,
      twilioPhoneNumber: env.TWILIO_PHONE_NUMBER!,
      elevenLabsApiKey: env.ELEVENLABS_API_KEY!,
      elevenLabsAgentId: env.ELEVENLABS_AGENT_ID!,
      elevenLabsAgentPhoneNumberId: env.ELEVENLABS_AGENT_PHONE_NUMBER_ID,
    });
  } else {
    logger.info(
      { provider: 'mock', twilioOk, elevenOk },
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
  TransferRequest,
} from './types.js';

import { buildVoicePayload } from '@lgt/shared/scripts';
import type {
  OutboundCallRequest,
  OutboundCallResponse,
  VoiceProvider,
} from './types.js';

/**
 * Voice provider reale: ElevenLabs Conversational Agents + DIDWW (SIP trunk).
 *
 * Flusso outbound:
 *   1. Chiamiamo ElevenLabs API "Outbound call via SIP trunk" passando agent_id,
 *      to_number, agent_phone_number_id, e dynamic variables (firstName,
 *      referrerName, agentName, internalCallId) + override first_message/prompt.
 *   2. ElevenLabs origina la chiamata sul Voice OUT trunk DIDWW e gestisce
 *      STT+LLM+TTS in tempo reale.
 *   3. Fine chiamata e tool call ci tornano via webhook (/webhooks/elevenlabs).
 *
 * Il warm transfer è gestito nativamente da ElevenLabs (system tool
 * `transfer_to_number` configurato sull'agent), non da questo provider.
 *
 * Doc:
 * - https://elevenlabs.io/docs/api-reference/sip-trunk/outbound-call
 * - https://doc.didww.com/integrations/elevenlabs (trunk IN/OUT DIDWW)
 */
export interface ElevenLabsSipConfig {
  apiKey: string;
  agentId: string;
  /** ID del numero importato in ElevenLabs come SIP trunk (dashboard → Phone Numbers). */
  agentPhoneNumberId: string;
}

interface SipOutboundCallResponse {
  success?: boolean;
  message?: string;
  conversation_id?: string;
  sip_call_id?: string;
}

export class ElevenLabsSipProvider implements VoiceProvider {
  readonly name = 'elevenlabs-sip';
  private readonly cfg: ElevenLabsSipConfig;

  constructor(cfg: ElevenLabsSipConfig) {
    this.cfg = cfg;
  }

  async startOutboundCall(req: OutboundCallRequest): Promise<OutboundCallResponse> {
    const payload = buildVoicePayload(req.scriptType, req.vars);

    const res = await fetch('https://api.elevenlabs.io/v1/convai/sip-trunk/outbound-call', {
      method: 'POST',
      headers: {
        'xi-api-key': this.cfg.apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        agent_id: this.cfg.agentId,
        agent_phone_number_id: this.cfg.agentPhoneNumberId,
        to_number: req.toE164,
        conversation_initiation_client_data: {
          dynamic_variables: {
            firstName: req.vars.firstName,
            referrerName: req.vars.referrerName ?? 'un nostro cliente',
            agentName: req.vars.agentName ?? 'Giuseppe',
            internalCallId: req.internalCallId,
          },
          conversation_config_override: {
            agent: {
              first_message: payload.firstMessage,
              prompt: { prompt: payload.systemPrompt },
            },
          },
        },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`ElevenLabs SIP outbound call failed (${res.status}): ${text}`);
    }
    const data = (await res.json()) as SipOutboundCallResponse;
    if (data.success === false) {
      throw new Error(`ElevenLabs SIP outbound call rejected: ${data.message ?? 'unknown'}`);
    }
    const providerCallId = data.sip_call_id ?? data.conversation_id;
    if (!providerCallId) {
      throw new Error('ElevenLabs response missing sip_call_id/conversation_id');
    }
    return {
      providerCallId,
      conversationId: data.conversation_id,
    };
  }
}

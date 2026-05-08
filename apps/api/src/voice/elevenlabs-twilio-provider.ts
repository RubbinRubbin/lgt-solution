import twilio, { type Twilio } from 'twilio';
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { buildVoicePayload } from '@lgt/shared/scripts';
import type {
  OutboundCallRequest,
  OutboundCallResponse,
  TransferRequest,
  VoiceProvider,
} from './types.js';

/**
 * Voice provider reale: ElevenLabs Conversational Agents + Twilio (telefonia PSTN).
 *
 * Flusso outbound:
 *   1. Chiamiamo ElevenLabs API "Outbound call via Twilio" passando agent_id,
 *      to_number, agent_phone_number_id, e dynamic variables (firstName,
 *      referrerName, agentName) + override.agent.first_message + override.agent.prompt.
 *   2. ElevenLabs orchestra la chiamata: Twilio compone il numero, ElevenLabs
 *      gestisce STT+LLM+TTS in tempo reale via Twilio Media Streams.
 *   3. Tutti gli eventi (status, recording, post-call) ci tornano via webhook.
 *
 * Doc:
 * - https://elevenlabs.io/docs/conversational-ai/phone-numbers/twilio-integration/outbound-calling
 * - https://elevenlabs.io/docs/api-reference/twilio/outbound-call
 */
export interface ElevenLabsTwilioConfig {
  twilioAccountSid: string;
  twilioAuthToken: string;
  twilioPhoneNumber: string;
  elevenLabsApiKey: string;
  elevenLabsAgentId: string;
  /** L'ID Twilio dato a ElevenLabs per associarlo all'agent (configurato nel dashboard ElevenLabs). */
  elevenLabsAgentPhoneNumberId?: string;
}

export class ElevenLabsTwilioProvider implements VoiceProvider {
  readonly name = 'elevenlabs+twilio';
  private readonly cfg: ElevenLabsTwilioConfig;
  private readonly twilio: Twilio;
  private readonly el: ElevenLabsClient;

  constructor(cfg: ElevenLabsTwilioConfig) {
    this.cfg = cfg;
    this.twilio = twilio(cfg.twilioAccountSid, cfg.twilioAuthToken);
    this.el = new ElevenLabsClient({ apiKey: cfg.elevenLabsApiKey });
  }

  async startOutboundCall(req: OutboundCallRequest): Promise<OutboundCallResponse> {
    const payload = buildVoicePayload(req.scriptType, req.vars);

    // Chiamata diretta all'API ElevenLabs "Outbound call via Twilio".
    // (L'SDK ufficiale non sempre espone questo endpoint immediatamente — usiamo fetch
    //  per essere robusti rispetto a versioni della SDK.)
    const res = await fetch(
      'https://api.elevenlabs.io/v1/convai/twilio/outbound-call',
      {
        method: 'POST',
        headers: {
          'xi-api-key': this.cfg.elevenLabsApiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          agent_id: this.cfg.elevenLabsAgentId,
          agent_phone_number_id: this.cfg.elevenLabsAgentPhoneNumberId,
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
      },
    );

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`ElevenLabs outbound call failed (${res.status}): ${text}`);
    }
    const data = (await res.json()) as { callSid?: string; conversation_id?: string };
    if (!data.callSid) {
      throw new Error('ElevenLabs response missing callSid');
    }
    return {
      twilioCallSid: data.callSid,
      elevenConversationId: data.conversation_id,
    };
  }

  /**
   * Transfer warm: usa Twilio per modificare la chiamata in corso e
   * connetterla in conferenza con l'operatore umano.
   *
   * Pattern: aggiorniamo la call esistente con TwiML che fa <Dial> → <Conference>,
   * poi chiamiamo l'operatore aggiungendolo alla stessa conference.
   */
  async transferToHuman(req: TransferRequest): Promise<void> {
    const conferenceName = `transfer-${req.twilioCallSid}`;

    // 1. Aggiorna la chiamata cliente per metterla in conference.
    await this.twilio.calls(req.twilioCallSid).update({
      twiml: `<Response><Dial><Conference startConferenceOnEnter="true" endConferenceOnExit="true" beep="false">${conferenceName}</Conference></Dial></Response>`,
    });

    // 2. Chiama l'operatore aggiungendolo alla stessa conference.
    await this.twilio.calls.create({
      from: this.cfg.twilioPhoneNumber,
      to: req.operatorE164,
      twiml: `<Response><Dial><Conference startConferenceOnEnter="true" endConferenceOnExit="true" beep="false">${conferenceName}</Conference></Dial></Response>`,
    });
  }

  async hangup(twilioCallSid: string): Promise<void> {
    await this.twilio.calls(twilioCallSid).update({ status: 'completed' });
  }
}

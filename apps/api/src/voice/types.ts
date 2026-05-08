/**
 * Interfacce dei voice provider. Sia il client reale (ElevenLabs+Twilio)
 * sia il mock implementano queste interface, in modo da poter swappare
 * a tempo di runtime in base alle env disponibili.
 */

import type { ScriptType, ScriptInterpolation } from '@lgt/shared/scripts';

export interface OutboundCallRequest {
  /** ID interno della chiamata nel nostro DB (Call.id) — usato per webhook routing */
  internalCallId: string;
  /** Numero destinatario E.164 */
  toE164: string;
  /** Tipo script da iniettare nell'agent */
  scriptType: ScriptType;
  /** Variabili da interpolare nello script */
  vars: ScriptInterpolation;
  /** Webhook URL per status update Twilio (opzionale, default da config) */
  statusCallbackUrl?: string;
}

export interface OutboundCallResponse {
  /** ID lato Twilio della chiamata (call SID) */
  twilioCallSid: string;
  /** ID lato ElevenLabs della conversation (può arrivare in callback) */
  elevenConversationId?: string;
}

export interface TransferRequest {
  /** call SID Twilio attiva */
  twilioCallSid: string;
  /** Numero operatore umano (E.164) */
  operatorE164: string;
}

export interface VoiceProvider {
  /** Inizia una chiamata outbound: Twilio chiama il numero, lo connette all'agent ElevenLabs. */
  startOutboundCall(req: OutboundCallRequest): Promise<OutboundCallResponse>;
  /** Trasferisce una chiamata in corso a un operatore umano (warm transfer). */
  transferToHuman(req: TransferRequest): Promise<void>;
  /** Termina una chiamata in corso. */
  hangup(twilioCallSid: string): Promise<void>;
  /** Provider name (telemetry / log) */
  readonly name: string;
}

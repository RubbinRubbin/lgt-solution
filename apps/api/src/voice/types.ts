/**
 * Interfacce dei voice provider. Sia il client reale (ElevenLabs SIP trunk
 * su DIDWW) sia il mock implementano queste interface, in modo da poter
 * swappare a tempo di runtime in base alle env disponibili.
 *
 * Il warm transfer NON è più responsabilità del provider: lo gestisce
 * ElevenLabs nativamente con il system tool `transfer_to_number` configurato
 * sull'agent (numero operatore dentro la config dell'agent).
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
}

export interface OutboundCallResponse {
  /** ID chiamata lato provider telefonico (SIP call id ElevenLabs) */
  providerCallId: string;
  /** ID lato ElevenLabs della conversation */
  conversationId?: string;
}

export interface VoiceProvider {
  /** Inizia una chiamata outbound: ElevenLabs chiama il numero via SIP trunk DIDWW. */
  startOutboundCall(req: OutboundCallRequest): Promise<OutboundCallResponse>;
  /** Provider name (telemetry / log) */
  readonly name: string;
}

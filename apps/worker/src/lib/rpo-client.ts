import * as fs from 'node:fs';
import * as https from 'node:https';
import { URL } from 'node:url';

/**
 * Client per il Registro Pubblico delle Opposizioni (RPO).
 *
 * RPO è il registro nazionale italiano (DPR 178/2010, gestito da Fondazione Bordoni
 * per il Ministero) cui i cittadini si iscrivono per OPPORSI al telemarketing.
 * Qualsiasi outbound commerciale deve interrogare RPO PRIMA della chiamata e
 * skipparla se il numero è iscritto. L'omissione è sanzionata in modo autonomo
 * dal Garante (provv. 27 feb 2025: 300k€ a società energetica).
 *
 * Accesso al web service:
 *   - autenticazione X.509 client cert (PKCS#12 .p12 con passphrase)
 *   - codice operatore univoco (rilasciato all'iscrizione)
 *   - endpoint SOAP-style (XML)
 *
 * Il body SOAP e il parsing risposta in questa implementazione sono STUB:
 *   - quando arriva la WSDL ufficiale + codice operatore + cert per LGT,
 *     allineare i tag al vero schema. La struttura I/O (input phoneE164,
 *     output boolean isOpposed) resta stabile, il resto è dettaglio interno.
 */

export interface RpoClient {
  /** Ritorna true se phoneE164 è iscritto al registro (= NON chiamare). */
  checkNumber(phoneE164: string): Promise<boolean>;
}

export interface RpoConfig {
  apiUrl: string;
  operatorCode: string;
  certPath: string;
  certPassword: string;
}

export function makeRpoClient(cfg: RpoConfig): RpoClient {
  const pfx = fs.readFileSync(cfg.certPath);

  return {
    checkNumber(phoneE164: string): Promise<boolean> {
      return new Promise((resolve, reject) => {
        const url = new URL(cfg.apiUrl);
        // STUB SOAP envelope: i tag esatti vanno allineati alla WSDL RPO ufficiale
        // quando il codice operatore + cert per LGT vengono rilasciati.
        const body = `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <verificaNumero codiceOperatore="${cfg.operatorCode}" numero="${phoneE164}"/>
  </soap:Body>
</soap:Envelope>`;
        const req = https.request(
          {
            hostname: url.hostname,
            port: url.port ? Number(url.port) : 443,
            path: url.pathname + url.search,
            method: 'POST',
            pfx,
            passphrase: cfg.certPassword,
            headers: {
              'Content-Type': 'text/xml; charset=utf-8',
              'Content-Length': Buffer.byteLength(body).toString(),
            },
          },
          (res) => {
            let data = '';
            res.on('data', (chunk: Buffer) => {
              data += chunk.toString('utf8');
            });
            res.on('end', () => {
              if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                const isOpposed =
                  /<iscritto[^>]*>\s*true\s*</i.test(data) ||
                  /esito[^>]*>\s*OPPOSTO/i.test(data);
                resolve(isOpposed);
              } else {
                reject(
                  new Error(
                    `RPO web service returned ${res.statusCode}: ${data.slice(0, 200)}`,
                  ),
                );
              }
            });
          },
        );
        req.on('error', reject);
        req.write(body);
        req.end();
      });
    },
  };
}

/**
 * Client mock: ritorna sempre false (= non opposto). Usato quando RPO_ENABLED=false
 * in dev/test/mock-mode pre-go-live. Logga ogni invocazione per audit.
 */
export class MockRpoClient implements RpoClient {
  constructor(
    private readonly logger?: { warn: (obj: unknown, msg?: string) => void },
  ) {}

  async checkNumber(phoneE164: string): Promise<boolean> {
    this.logger?.warn(
      { phoneTail: phoneE164.slice(-4) },
      'RPO mock: check skipped (RPO_ENABLED=false), treating as not opposed',
    );
    return false;
  }
}

export interface RpoFactoryConfig {
  RPO_ENABLED?: boolean;
  RPO_API_URL?: string;
  RPO_OPERATOR_CODE?: string;
  RPO_CERT_PATH?: string;
  RPO_CERT_PASSWORD?: string;
}

export function buildRpoClient(
  cfg: RpoFactoryConfig,
  logger: {
    warn: (obj: unknown, msg?: string) => void;
    info: (obj: unknown, msg?: string) => void;
  },
): RpoClient {
  if (
    cfg.RPO_ENABLED &&
    cfg.RPO_API_URL &&
    cfg.RPO_OPERATOR_CODE &&
    cfg.RPO_CERT_PATH &&
    cfg.RPO_CERT_PASSWORD
  ) {
    logger.info({}, 'RPO client: real (X.509 mTLS)');
    return makeRpoClient({
      apiUrl: cfg.RPO_API_URL,
      operatorCode: cfg.RPO_OPERATOR_CODE,
      certPath: cfg.RPO_CERT_PATH,
      certPassword: cfg.RPO_CERT_PASSWORD,
    });
  }
  if (cfg.RPO_ENABLED) {
    throw new Error(
      'RPO_ENABLED=true ma RPO_API_URL/RPO_OPERATOR_CODE/RPO_CERT_PATH/RPO_CERT_PASSWORD non sono tutti configurati',
    );
  }
  logger.warn(
    {},
    'RPO client: MOCK (RPO_ENABLED=false). Nessun check sarà eseguito — solo per dev/mock.',
  );
  return new MockRpoClient(logger);
}

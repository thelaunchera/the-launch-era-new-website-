// Gift-only diagnostic codes; never serialize an upstream exception or request.
export const codes=new Set(['CAMPAIGN_DISABLED','AUTH_FAILED','AUTH_UNAVAILABLE','DOWNLOAD_CONFIG_FAILED','R2_FAILED','R2_MISSING','R2_SIZE_MISMATCH','NEON_FAILED','EMAIL_FAILED','GIFT_FAILED']);
export class GiftDiagnostic extends Error{
 constructor(code){super(code);this.code=code}
}
export function giftCode(error){return error instanceof GiftDiagnostic&&codes.has(error.code)?error.code:'GIFT_FAILED'}
export function giftLog(code,reference,logger=console.warn){logger(JSON.stringify({event:'pp_business_surprise',code:codes.has(code)?code:'GIFT_FAILED',reference}))}

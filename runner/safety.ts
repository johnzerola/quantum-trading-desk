/** Deployment defaults: loopback observer until an authenticated gateway is reviewed. */
export function allowMutation(method: string, readOnly: boolean, origin: string | null, allowedOrigin: string) {
  if (['GET','HEAD','OPTIONS'].includes(method)) return true;
  return !readOnly && origin !== null && origin === allowedOrigin && allowedOrigin !== '*';
}
export function validateSavedState(saved: unknown) {
  if (!saved || typeof saved !== 'object') throw Error('Invalid persisted state; refusing empty-account recovery');
  const s=saved as Record<string,unknown>;
  if (!Array.isArray(s.operations) || !Array.isArray(s.strategies) || !s.limits || typeof s.limits !== 'object')
    throw Error('Incomplete persisted state; manual recovery required');
  return s;
}

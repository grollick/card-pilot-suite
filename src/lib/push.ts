import { supabase } from '@/integrations/supabase/client';
import { readPwaEnvironment, swAllowed, isIosDevice } from '@/lib/pwa';
export { DEFAULT_PREFERENCES, EVENT_LABELS } from '../../supabase/functions/_shared/push/rules';
export type RequestProof = { kind:'lead'|'booking'|'estimate_request'; id:string; token:string };
export async function pushApi(body: Record<string, unknown>, name='push-api') {
  const {data,error} = await supabase.functions.invoke(name,{body});
  if(error) { let detail:any; try { detail=await (error as any).context?.json(); } catch { /* no response */ } throw new Error(detail?.error || 'Could not save your notification choice.'); }
  if(data?.error)throw new Error(data.error);return data;
}
export function notificationEnvironment() {
  const env=readPwaEnvironment();
  const live=swAllowed({prod:import.meta.env.PROD,...env});
  const ios=isIosDevice(navigator.userAgent,navigator.maxTouchPoints);
  return {live,ios,needsInstall:ios&&!env.standalone,supported:live&&'Notification' in window&&'PushManager' in window};
}
export function publicKeyBytes(key:string) {
  const s=atob(key.replace(/-/g,'+').replace(/_/g,'/')); return Uint8Array.from(s,c=>c.charCodeAt(0));
}
// Called only by a person's tap. The permission call happens before any network await.
export async function turnOnPush(proof?:RequestProof,news=false) {
  const env=notificationEnvironment();
  if(env.needsInstall)throw new Error('Add guzzl.pro to your Home Screen first, then open it there.');
  if(!env.supported)throw new Error('Phone notifications work on guzzl.pro after publishing.');
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error('Notifications are off. You can allow them in your browser settings.');
  const [{publicKey},reg]=await Promise.all([pushApi({action:'config'}),navigator.serviceWorker.ready]);
  const subscription=await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKeyBytes(publicKey)});
  await pushApi({action:'subscribe',subscription:subscription.toJSON(),proof,news,label:env.ios?'iPhone / iPad':/Android/.test(navigator.userAgent)?'Android phone':/Macintosh/.test(navigator.userAgent)?'Mac browser':'Desktop browser'});
  return subscription;
}
export async function removeCurrentPush(proof?:RequestProof) {
  if(!('serviceWorker' in navigator))return;
  const reg=await navigator.serviceWorker.getRegistration(); const subscription=await reg?.pushManager?.getSubscription();
  if(subscription)await pushApi({action:'remove',endpoint:subscription.endpoint,proof});
}

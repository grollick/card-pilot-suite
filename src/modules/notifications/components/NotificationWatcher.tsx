import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
/** A foreground push updates the bell immediately; no permission or worker registration here. */
export default function NotificationWatcher() {
 const qc=useQueryClient();
 useEffect(()=>{
  if(!('serviceWorker' in navigator))return;
  const receive=(e:MessageEvent)=>{if(e.data?.type==='GUZZL_NOTIFICATION')void qc.invalidateQueries({queryKey:['business-notifications']});};
  navigator.serviceWorker.addEventListener('message',receive);
  return ()=>navigator.serviceWorker.removeEventListener('message',receive);
 },[qc]);
 return null;
}

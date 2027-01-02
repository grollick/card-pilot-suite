import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FIVE_STAR_REVIEW_EVENT, isFiveStarReviewBell } from '@/lib/reviewBooster';
/** A foreground push updates the bell immediately; no permission or worker registration here. */
export default function NotificationWatcher() {
 const qc=useQueryClient();
 useEffect(()=>{
  if(!('serviceWorker' in navigator))return;
  const receive=(e:MessageEvent)=>{
   if(e.data?.type!=='GUZZL_NOTIFICATION')return;
   void qc.invalidateQueries({queryKey:['business-notifications']});
   // The hook for the 5-star celebration (it arrives with the motion pack): nothing listens yet.
   if(isFiveStarReviewBell({type:'new_review',title:e.data.title}))window.dispatchEvent(new CustomEvent(FIVE_STAR_REVIEW_EVENT,{detail:{id:e.data.id}}));
  };
  navigator.serviceWorker.addEventListener('message',receive);
  return ()=>navigator.serviceWorker.removeEventListener('message',receive);
 },[qc]);
 return null;
}

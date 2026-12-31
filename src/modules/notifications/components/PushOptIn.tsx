import { useState } from 'react';
import { Bell, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import InstallSteps from '@/components/pwa/InstallSteps';
import { turnOnPush, removeCurrentPush, notificationEnvironment, type RequestProof } from '@/lib/push';
import { toast } from 'sonner';
export default function PushOptIn({proof,compact=false}:{proof?:RequestProof;compact?:boolean}) {
 const env=notificationEnvironment(); const [busy,setBusy]=useState(false),[on,setOn]=useState(false),[news,setNews]=useState(false),[steps,setSteps]=useState(false),[closed,setClosed]=useState(false);
 if(!env.live||closed)return null;
 const enable=async()=>{setBusy(true);try{await turnOnPush(proof,news);setOn(true);toast.success('Notifications are on.');}catch(e){toast.error((e as Error).message);}finally{setBusy(false);}};
 return <section aria-label={proof?'Request alerts':'Phone notifications'} className="relative rounded-xl border border-primary/25 bg-primary/5 p-4 pr-11 text-foreground space-y-3 text-left">
  <button aria-label="Dismiss notification prompt" className="absolute top-1 right-1 p-3 text-muted-foreground" onClick={()=>setClosed(true)}><X className="h-4 w-4"/></button>
  <div className="flex items-center gap-2"><Bell className="h-4 w-4 text-primary"/><h2 className="text-sm font-semibold">{on?'Notifications are on':proof?'Get an alert when the pro replies':'Get notified when a customer reaches out'}</h2></div>
  <p className="text-xs text-muted-foreground">{proof?'Optional. Only updates about this request. You can turn them off here.':'Choose the alerts you want in Settings → Notifications.'}</p>
  {!on&&proof&&<div className="flex items-center gap-2"><Switch id={'request-news-'+proof.id} checked={news} onCheckedChange={setNews}/><Label htmlFor={'request-news-'+proof.id} className="text-xs">Also send me news and tips from guzzl.pro (optional)</Label></div>}
  {env.needsInstall?<><p className="text-xs">On iPhone, alerts work after adding guzzl.pro to your Home Screen.</p><Button variant="outline" size="sm" onClick={()=>setSteps(v=>!v)}>Show install steps</Button>{steps&&<InstallSteps ios/>}</>:on?<Button size="sm" variant="outline" disabled={busy} onClick={async()=>{setBusy(true);try{await removeCurrentPush(proof);setOn(false);}catch(e){toast.error((e as Error).message);}finally{setBusy(false);}}}>Turn off these alerts</Button>:<Button size="sm" onClick={enable} disabled={busy||!env.supported}>{busy?'Turning on…':'Turn on notifications'}</Button>}
 </section>;
}

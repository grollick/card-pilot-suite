import { useState, useEffect } from 'react';
import { useQuery,useMutation,useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { DEFAULT_PREFERENCES,EVENT_LABELS,pushApi } from '@/lib/push';
import PushOptIn from './PushOptIn';
const time=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const minutes=(s:string)=>{const [h,m]=s.split(':').map(Number);return h*60+m;};
export default function NotificationSettings(){
 const {user}=useAuth();const qc=useQueryClient();
 const settings=useQuery({queryKey:['push-preferences',user?.id],enabled:!!user,queryFn:async()=>{const {data,error}=await supabase.from('push_preferences').select('*').eq('user_id',user!.id).maybeSingle();if(error)throw error;return {...DEFAULT_PREFERENCES,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,...data};}});
 const devices=useQuery({queryKey:['push-devices',user?.id],enabled:!!user,queryFn:async()=>{const {data,error}=await supabase.from('push_subscriptions').select('id,device_label,created_at,last_sent_at').eq('user_id',user!.id).order('created_at',{ascending:false});if(error)throw error;return data||[];},refetchInterval:15000});
 const [prefs,setPrefs]=useState({...DEFAULT_PREFERENCES});useEffect(()=>{if(settings.data)setPrefs(settings.data);},[settings.data]);
 const save=useMutation({mutationFn:async()=>{try{new Intl.DateTimeFormat('en',{timeZone:prefs.timezone});}catch{throw new Error('Enter a valid time zone, such as America/Toronto.');}const {error}=await supabase.from('push_preferences').upsert({...prefs,user_id:user!.id,updated_at:new Date().toISOString()});if(error)throw error;},onSuccess:()=>{qc.invalidateQueries({queryKey:['push-preferences']});toast.success('Notification settings saved.');},onError:e=>toast.error(e.message)});
 const remove=useMutation({mutationFn:async(id:string)=>{const {error}=await supabase.from('push_subscriptions').delete().eq('id',id).eq('user_id',user!.id);if(error)throw error;},onSuccess:()=>qc.invalidateQueries({queryKey:['push-devices']}),onError:e=>toast.error(e.message)});
 const test=useMutation({mutationFn:()=>pushApi({action:'test'}),onSuccess:()=>toast.success('Test sent. Look for a phone notification.'),onError:e=>toast.error(e.message)});
 return <section className="min-w-0 w-full rounded-xl border bg-card p-5 space-y-5"><h2 className="text-lg font-semibold">Phone notifications</h2><PushOptIn/>
 <p className="text-sm text-muted-foreground">Your bell keeps customer alerts even when phone notifications are off. News and tips starts off.</p>
 {settings.isLoading?<p role="status">Loading your choices…</p>:settings.isError?<p role="alert">Could not load your choices. <Button onClick={()=>settings.refetch()}>Try again</Button></p>:<>
 <div className="space-y-3">{Object.entries(EVENT_LABELS).map(([key,label])=><div key={key} className="flex items-center justify-between gap-4"><Label htmlFor={'push-'+key}>{label}</Label><Switch id={'push-'+key} checked={prefs[key as keyof typeof prefs]===true} onCheckedChange={v=>setPrefs(p=>({...p,[key]:v}))}/></div>)}</div>
 <div className="space-y-3 border-t pt-4"><div className="flex items-center justify-between"><Label htmlFor="quiet-enabled">Quiet hours</Label><Switch id="quiet-enabled" checked={prefs.quiet_enabled} onCheckedChange={v=>setPrefs(p=>({...p,quiet_enabled:v}))}/></div>
 {prefs.quiet_enabled&&<><div className="grid grid-cols-2 gap-3"><div><Label htmlFor="quiet-start">From</Label><Input id="quiet-start" type="time" value={time(prefs.quiet_start)} onChange={e=>setPrefs(p=>({...p,quiet_start:minutes(e.target.value)}))}/></div><div><Label htmlFor="quiet-end">Until</Label><Input id="quiet-end" type="time" value={time(prefs.quiet_end)} onChange={e=>setPrefs(p=>({...p,quiet_end:minutes(e.target.value)}))}/></div></div><Label htmlFor="push-timezone">Time zone</Label><Input id="push-timezone" value={prefs.timezone} onChange={e=>setPrefs(p=>({...p,timezone:e.target.value}))}/><p className="text-xs text-muted-foreground">Alerts wait until quiet hours end, then go out at the next hourly check. Test alerts skip quiet hours.</p></>}
 </div><Button onClick={()=>save.mutate()} disabled={save.isPending}>Save notification settings</Button></>}
 <div className="border-t pt-4 space-y-3"><h3 className="font-semibold">Your devices</h3>{devices.isError?<p role="alert">Could not load devices.</p>:devices.data?.length?devices.data.map(d=><div key={d.id} className="flex items-center justify-between gap-3 rounded-lg border p-3"><div><p className="text-sm font-medium">{d.device_label}</p><p className="text-xs text-muted-foreground">Added {new Date(d.created_at).toLocaleDateString()}</p></div><Button size="sm" variant="outline" onClick={()=>remove.mutate(d.id)} disabled={remove.isPending} aria-label={'Remove '+d.device_label}>Remove</Button></div>):<p className="text-sm text-muted-foreground">No devices yet. Turn notifications on above.</p>}<Button variant="outline" disabled={test.isPending||!devices.data?.length} onClick={()=>test.mutate()}>Send me a test</Button></div></section>;
}

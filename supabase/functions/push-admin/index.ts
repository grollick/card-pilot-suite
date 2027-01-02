import { z } from 'npm:zod@3';
import { db,json,corsHeaders,activeUser,isActiveAdmin,recordBell } from '../_shared/push/server.ts';
import { safeLink } from '../_shared/push/rules.ts';
import { audienceTargets } from '../_shared/push/audience.ts';
import { dispatch } from '../_shared/push/deliver.ts';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
const Audience = z.object({ type:z.enum(['me','pros','plan','location','trade','seekers','everyone']), plan:z.enum(['free','pro','ultra','agency']).optional(), city:z.string().trim().max(100).optional(), region:z.string().trim().max(100).optional(), trade:z.string().trim().max(100).optional() }).superRefine((a,c)=>{
 if(a.type==='plan'&&!a.plan || a.type==='location'&&!a.city&&!a.region || a.type==='trade'&&!a.trade) c.addIssue({code:'custom',message:'Choose an audience filter.'});
});
const Compose = z.object({ title:z.string().trim().min(1).max(80),body:z.string().trim().min(1).max(160),link:z.string().default('/').refine(x=>safeLink(x)!==null),image:z.string().max(2000).optional().refine(x=>!x||!!safeLink(x)),audience:Audience });
const Schema = z.discriminatedUnion('action',[
 z.object({action:z.literal('count'),audience:Audience}),
 z.object({action:z.literal('send'),compose:Compose,confirmed:z.boolean().default(false),scheduledFor:z.string().datetime().optional()}),
 z.object({action:z.literal('history')}),z.object({action:z.literal('cancel'),id:z.string().uuid()}),
 z.object({action:z.literal('tick')})
]);
export async function expandBroadcast(client:any, b:any) {
 const targets = await audienceTargets(client,b.audience,b.created_by);
 for(let offset=0;offset<targets.length;offset+=100) {
  const batch=targets.slice(offset,offset+100);
  const {error}=await client.from('push_queue').upsert(batch.map(t=>({ ...t,broadcast_id:b.id,category:b.audience.type==='me'?'test':'news',title:b.title,body:b.body,link:b.link,image_url:b.image_url,tag:'broadcast:'+b.id,dedupe_key:'broadcast:'+b.id+':'+(t.user_id||t.subscription_id) })),{onConflict:'dedupe_key',ignoreDuplicates:true});
  if(error) throw error;
  for(const t of batch) if(t.user_id) await recordBell(client,t.user_id,b.title,b.body,b.link,'broadcast:'+b.id+':'+t.user_id);
 }
 const {error}=await client.from('push_broadcasts').update({status:'sent',sent_at:new Date().toISOString(),target_count:targets.length}).eq('id',b.id);
 if(error)throw error;
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try {
  const parsed=Schema.safeParse(await req.json()); if(!parsed.success)return json({error:'Please check the title, message, link and audience.'},400);
  const b=parsed.data, client=db();
  if(b.action==='tick') {
   const failure=authenticateCronRequest(req);if(failure)return new Response(failure.body,{status:failure.status,headers:corsHeaders});
   const {data:due,error}=await client.from('push_broadcasts').select('*').eq('status','scheduled').lte('scheduled_for',new Date().toISOString()).order('scheduled_for').limit(10);if(error)throw error;
   for(const row of due||[]) {
    if(!await isActiveAdmin(client,row.created_by,['admin','founder'])) {await client.from('push_broadcasts').update({status:'cancelled'}).eq('id',row.id);continue;}
    const {data:claimed,error}=await client.rpc('start_push_broadcast',{p_id:row.id});if(error)throw error;
    if(claimed)await expandBroadcast(client,row);
   }
   const {data:stuck,error:stuckError}=await client.from('push_broadcasts').select('*').eq('status','sending').lt('created_at',new Date(Date.now()-10*60000).toISOString()).limit(10);if(stuckError)throw stuckError;
   for(const row of stuck||[])if(await isActiveAdmin(client,row.created_by,['admin','founder']))await expandBroadcast(client,row);
   // The same hourly visit sends licence and insurance expiry reminders; a failure there never holds up alerts.
   try{await client.rpc('send_trust_expiry_reminders');}catch{/* next hour */}
   // And checks booking deposits still pending: a reminder to the pro, or a cancel only where the pro switched that on.
   try{const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;const r=await fetch(Deno.env.get('SUPABASE_URL')!+'/functions/v1/create-booking',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,apikey:key},body:JSON.stringify({action:'deposit_sweep'})});await r.text();}catch{/* next hour */}
   // And deletes photo-quote uploads older than a day that were never sent.
   try{const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;const r=await fetch(Deno.env.get('SUPABASE_URL')!+'/functions/v1/photo-quote',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,apikey:key},body:JSON.stringify({action:'sweep'})});await r.text();}catch{/* next hour */}
   // And sends the review requests that are due (a completed booking or job queued them) and their one reminder.
   try{const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;const r=await fetch(Deno.env.get('SUPABASE_URL')!+'/functions/v1/review-booster',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,apikey:key},body:JSON.stringify({action:'process'})});await r.text();}catch{/* next hour */}
   // And sends the service reminders that came due in the last day, to customers who asked for them.
   try{const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;const r=await fetch(Deno.env.get('SUPABASE_URL')!+'/functions/v1/card-growth',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,apikey:key},body:JSON.stringify({action:'process_reminders'})});await r.text();}catch{/* next hour */}
   await dispatch(client);return json({ok:true});
  }
  const user=await activeUser(req,client);
  if(!user)return json({error:'Please sign in again.'},401);
  if(!await isActiveAdmin(client,user.id,['admin','founder']))return json({error:'Only an admin can send platform notifications.'},403);
  if(b.action==='count')return json({count:(await audienceTargets(client,b.audience,user.id)).length});
  if(b.action==='history') {
   const {data:rows,error}=await client.from('push_broadcasts').select('*').order('created_at',{ascending:false}).limit(50);if(error)throw error;
   const {data:stats,error:sErr}=await client.from('push_broadcast_stats').select('*').in('broadcast_id',(rows||[]).map(r=>r.id));if(sErr)throw sErr;
   return json({rows:(rows||[]).map(r=>({...r,stats:stats?.find(s=>s.broadcast_id===r.id)||{sent:0,delivered:0,clicked:0,failed:0,waiting:0,skipped:0}}))});
  }
  if(b.action==='cancel') {
   const {data,error}=await client.from('push_broadcasts').update({status:'cancelled'}).eq('id',b.id).eq('status','scheduled').select('id');if(error)throw error;
   return data?.length?json({ok:true}):json({error:'That notification has already started.'},409);
  }
  if(b.compose.audience.type!=='me'&&!b.confirmed)return json({error:'Confirm the audience before sending.'},400);
  if(b.scheduledFor && (+new Date(b.scheduledFor)<Date.now()+60000 || +new Date(b.scheduledFor)>Date.now()+90*86400000))return json({error:'Choose a time from one minute to 90 days ahead.'},400);
  const {data:row,error}=await client.rpc('create_push_broadcast',{p_user:user.id,p_compose:{title:b.compose.title,body:b.compose.body,link:safeLink(b.compose.link),image_url:b.compose.image?('https://guzzl.pro'+safeLink(b.compose.image)):null,audience:b.compose.audience},p_schedule:b.scheduledFor||null});
  if(error)return json({error:error.code==='P0001'?error.message:'Could not save the broadcast.'},error.code==='P0001'?429:500);
  if(!b.scheduledFor){await expandBroadcast(client,row);await dispatch(client);}
  return json({ok:true,id:row.id});
 }catch(e){return json({error:e instanceof SyntaxError?'Invalid request':'Could not send notifications. Please try again.'},e instanceof SyntaxError?400:500);}
});

import {describe,it,expect,vi,beforeEach} from 'vitest';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {render,screen,fireEvent} from '@testing-library/react';
import {DEFAULT_PREFERENCES,quietNow,nextQuietEnd,eventAllowed,deadSubscription,safeLink,safePushEndpoint} from '../../supabase/functions/_shared/push/rules';
import {allRows,audienceTargets} from '../../supabase/functions/_shared/push/audience';
import {swAllowed} from '@/lib/pwa';
const mocks=vi.hoisted(()=>({on:vi.fn(()=>Promise.resolve()),remove:vi.fn(()=>Promise.resolve()),env:{live:true,ios:false,needsInstall:false,supported:true}}));
vi.mock('@/lib/push',()=>({turnOnPush:mocks.on,removeCurrentPush:mocks.remove,notificationEnvironment:()=>mocks.env}));
vi.mock('sonner',()=>({toast:{success:vi.fn(),error:vi.fn()}}));
import PushOptIn from '@/modules/notifications/components/PushOptIn';
beforeEach(()=>vi.clearAllMocks());
describe('phone notification choices',()=>{
 it('never asks permission on page load; a tap opts in',async()=>{
  render(<PushOptIn/>);expect(mocks.on).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Turn on notifications'}));expect(mocks.on).toHaveBeenCalledWith(undefined,false);await screen.findByText('Notifications are on');
 });
 it('keeps a signed-out request scoped to that request with news off',async()=>{
  const proof={kind:'booking' as const,id:'11111111-1111-4111-8111-111111111111',token:'test-proof'};
  render(<PushOptIn proof={proof}/>);expect(screen.getByRole('switch')).toHaveAttribute('aria-checked','false');fireEvent.click(screen.getByRole('button',{name:'Turn on notifications'}));expect(mocks.on).toHaveBeenCalledWith(proof,false);await screen.findByText('Notifications are on');
 });
 it('only adds news with a separate explicit choice',async()=>{
  const proof={kind:'lead' as const,id:'id',token:'proof'};render(<PushOptIn proof={proof}/>);fireEvent.click(screen.getByRole('switch'));fireEvent.click(screen.getByRole('button',{name:'Turn on notifications'}));expect(mocks.on).toHaveBeenCalledWith(proof,true);await screen.findByText('Notifications are on');
 });
 it('explains iPhone install without requesting permission',()=>{mocks.env.needsInstall=true;render(<PushOptIn/>);expect(screen.queryByRole('button',{name:'Turn on notifications'})).not.toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Show install steps'}));expect(screen.getByText('Add to Home Screen',{exact:false})).toBeInTheDocument();expect(mocks.on).not.toHaveBeenCalled();mocks.env.needsInstall=false;});
 it('never shows in preview and never registers a preview worker',()=>{mocks.env.live=false;render(<PushOptIn/>);expect(screen.queryByRole('region')).not.toBeInTheDocument();expect(swAllowed({prod:true,inIframe:false,hostname:'id-preview--abc.lovable.app',search:''})).toBe(false);mocks.env.live=true;});
});
describe('event switches and quiet hours',()=>{
 it('news defaults off, customer alerts default on',()=>{expect(eventAllowed('news',{})).toBe(false);expect(eventAllowed('new_lead',{})).toBe(true);});
 it.each(['new_lead','new_booking','booking_change','new_review','new_message','news'])('respects the %s switch',key=>{expect(eventAllowed(key,{[key]:false})).toBe(false);expect(eventAllowed(key,{[key]:true})).toBe(true);});
 it('request and test updates are not marketing',()=>{expect(eventAllowed('request_update',{})).toBe(true);expect(eventAllowed('test',{})).toBe(true);});
 it('spans midnight in the pro time zone, including exact boundaries',()=>{const p={...DEFAULT_PREFERENCES,quiet_enabled:true};expect(quietNow(p,new Date('2026-12-31T02:00:00Z'))).toBe(true);expect(quietNow(p,new Date('2026-12-31T11:59:00Z'))).toBe(true);expect(quietNow(p,new Date('2026-12-31T12:00:00Z'))).toBe(false);expect(nextQuietEnd(p,new Date('2026-12-31T11:58:00Z')).toISOString()).toBe('2026-12-31T12:00:00.000Z');});
 it('supports same-day quiet hours and disabled hours',()=>{const p={...DEFAULT_PREFERENCES,quiet_enabled:true,quiet_start:540,quiet_end:1020,timezone:'UTC'};expect(quietNow(p,new Date('2026-12-31T09:00:00Z'))).toBe(true);expect(quietNow(p,new Date('2026-12-31T17:00:00Z'))).toBe(false);expect(quietNow({...p,quiet_enabled:false},new Date('2026-12-31T10:00:00Z'))).toBe(false);});
 it('handles daylight savings and a full-day-free choice',()=>{expect(quietNow({...DEFAULT_PREFERENCES,quiet_enabled:true},new Date('2026-07-01T01:00:00Z'))).toBe(true);expect(quietNow({...DEFAULT_PREFERENCES,quiet_enabled:true,quiet_start:0,quiet_end:0})).toBe(false);});
});
describe('routing and delivery safety',()=>{
 it('only allows same-site tap links',()=>{expect(safeLink('/app/bookings?id=1')).toBe('/app/bookings?id=1');expect(safeLink('https://guzzl.pro/marketplace')).toBe('/marketplace');for(const v of ['https://evil.example.com','//evil.example.com','javascript:alert(1)','/\\evil.example.com'])expect(safeLink(v)).toBeNull();});
 it('permits only the browser push services, not arbitrary fetches',()=>{expect(safePushEndpoint('https://fcm.googleapis.com/fcm/send/example')).toBe(true);expect(safePushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/example')).toBe(true);expect(safePushEndpoint('https://web.push.apple.com/example')).toBe(true);expect(safePushEndpoint('http://127.0.0.1/private')).toBe(false);expect(safePushEndpoint('https://evil.example.com/fcm/send/x')).toBe(false);});
 it('cleans up dead subscriptions but not temporary errors',()=>{expect(deadSubscription(404)).toBe(true);expect(deadSubscription(410)).toBe(true);expect(deadSubscription(429)).toBe(false);expect(deadSubscription(500)).toBe(false);});
 it('paginates past a short Data API response',async()=>{const pages=[[{id:'1'},{id:'2'}],[{id:'3'}],[]];const offsets:number[]=[];const rows=await allRows(()=>({range:(start:number)=>{offsets.push(start);return Promise.resolve({data:pages.shift()});}}));expect(rows).toHaveLength(3);expect(offsets).toEqual([0,2,3]);});
 it('deduplicates seeker news devices and requires news opt-in',async()=>{let calls=0;const eq=vi.fn();const client={from:()=>{const q:any={select:()=>q,is:()=>q,eq:(...a:any[])=>{eq(...a);return q;},order:()=>q,range:()=>Promise.resolve({data:calls++===0?[{id:'1',endpoint:'same'},{id:'2',endpoint:'same'},{id:'3',endpoint:'other'}]:[]})};return q;}};expect(await audienceTargets(client,{type:'seekers'},'admin')).toEqual([{user_id:null,subscription_id:'1'},{user_id:null,subscription_id:'3'}]);expect(eq).toHaveBeenCalledWith('news',true);});
});
// Server guards are also exercised by the live browser test; these protect their inclusion in future edits.
describe('server-only contracts',()=>{
 it('admin sends check the active user and protected role on the server',()=>{const s=readFileSync('supabase/functions/push-admin/index.ts','utf8');expect(s).toContain("isActiveAdmin(client,user.id,['admin','founder'])");expect(s.indexOf('isActiveAdmin(client,user.id')).toBeLessThan(s.indexOf("b.action==='count'"));});
 it('daily cap is locked in the database and cannot be called by a browser',()=>{const s=readFileSync('drizzle/migrations/0046_push_broadcast_daily_cap.sql','utf8');expect(s).toContain('pg_advisory_xact_lock');expect(s).toContain('v_count >= 3');expect(s).toContain('FROM PUBLIC,anon,authenticated');});
 it('scheduled callbacks authenticate and recheck the sender',()=>{const s=readFileSync('supabase/functions/push-admin/index.ts','utf8');expect(s).toContain('authenticateCronRequest(req)');expect(s).toContain("isActiveAdmin(client,row.created_by,['admin','founder'])");expect(s).toContain("rpc('start_push_broadcast'");});
});

describe('notification worker',()=>{
 it('shows an alert, reports it once, and reuses an app window for a tap',async()=>{
  const handlers:Record<string,(e:any)=>void>={};
  const navigate=vi.fn(()=>Promise.resolve()),focus=vi.fn(()=>Promise.resolve());
  const fetch=vi.fn(()=>Promise.resolve({ok:true}));
  const showNotification=vi.fn(()=>Promise.resolve());
  const self={location:{origin:'https://guzzl.pro'},registration:{showNotification},clients:{matchAll:()=>Promise.resolve([{url:'https://guzzl.pro/app',navigate,focus,postMessage:vi.fn()}]),openWindow:vi.fn()},addEventListener:(name:string,fn:any)=>handlers[name]=fn};
  runInNewContext(readFileSync('public/push-worker.js','utf8'),{self,fetch,URL});
  let work:Promise<void>;
  handlers.push({data:{json:()=>({title:'Example lead',body:'Tap to see it.',link:'/app/contacts/example',id:'example-event',receipt:'example-receipt'})},waitUntil:(p:Promise<void>)=>work=p});
  await work!;expect(showNotification).toHaveBeenCalledWith('Example lead',expect.objectContaining({icon:'/pwa/icon-192.png',badge:'/pwa/icon-192.png'}));
  expect(fetch).toHaveBeenCalledTimes(1);
  const close=vi.fn();handlers.notificationclick({notification:{close,data:{link:'/app/bookings',id:'example-event',receipt:'example-receipt'}},waitUntil:(p:Promise<void>)=>work=p});
  await work!;expect(close).toHaveBeenCalled();expect(navigate).toHaveBeenCalledWith('https://guzzl.pro/app/bookings');expect(focus).toHaveBeenCalled();expect(self.clients.openWindow).not.toHaveBeenCalled();expect(fetch).toHaveBeenCalledTimes(2);
 });
 it('a separate card-form request cannot inherit another request identity or its old quote link',()=>{
  const server=readFileSync('supabase/functions/_shared/push/server.ts','utf8');expect(server).toContain("kind === 'lead' ? crypto.randomUUID() : id");
  const schema=readFileSync('drizzle/migrations/0049_push_separate_card_request_scopes.sql','utf8');expect(schema).toContain('ORDER BY t.created_at DESC LIMIT 1');expect(schema).toContain("'Your quote is ready', v_body, '/' || COALESCE(v_handle,'')");
 });
});

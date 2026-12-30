import json,sys,glob,collections,re
files=sys.argv[1:]
rows=[json.loads(l) for f in files for g in glob.glob(f) for l in open(g)]
errs=[r for r in rows if 'error' in r]
rows=[r for r in rows if 'error' not in r]
tot=sum(r['n'] for r in rows); fails=[(r['combo'],f) for r in rows for f in r['fails']]
print('combos',len(rows),'errors',len(errs),'texts',tot,'fails',len(fails),'combos with fails',sum(1 for r in rows if r['fails']), 'broken words',sum(len(r['broken']) for r in rows),'sideways',sum(1 for r in rows if r['scrollW']>0),'unpainted',sum(r['unpainted'] for r in rows))
if fails: print('worst',min(f['ratio'] for _,f in fails))
by=collections.Counter(); ex={}
for c,f in fails:
    k=re.sub(r':\d+$','',f['src']); by[k]+=1
    e=ex.setdefault(k,{'pal':collections.Counter(),'mode':collections.Counter(),'min':99,'t':set(),'tpl':set()})
    e['pal'][c[2]]+=1; e['mode'][c[1]]+=1; e['tpl'].add(c[0])
    if f['ratio']<e['min']: e['min']=f['ratio']; e['ex']=(f['color'],f['bg'],f['op'],f['fs'])
    if len(e['t'])<3: e['t'].add(f['text'][:18])
for k,n in by.most_common(int(sys.argv[0] and 400)):
    e=ex[k]; print(n,k,dict(e['pal']),dict(e['mode']),'tpl',len(e['tpl']),'min',e['min'],e['ex'],sorted(e['t']))
bw=collections.Counter()
for r in rows:
    for b in r['broken']: bw[(re.sub(r':\d+$','',b['src']),b['word'],r['combo'][0] if 'V2' in b['src'] else '*')]+=1
print('BROKEN'); 
for k,n in bw.most_common(80): print(n,k)
for e in errs[:5]: print('ERR',e)

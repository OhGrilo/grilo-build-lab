# Mede, com o calculo de rota do Grilo Tree, quantos pontos de passagem cada arvore do PQP gastou a mais.
import sys,json,glob,os,collections
root,esp=sys.argv[1:3]; parte,tot=map(int,sys.argv[3].split('/'))
sys.path.insert(0,esp); import tree as T
N=T.N
def travel(i): 
    n=N[i]; t=json.dumps(n.get('stats') or n.get('effects') or n.get('name') or '').lower()
    return n['node_type']=='small' and ('attribute' in (n['name'] or '').lower() or n['name'] in ('Strength','Dexterity','Intelligence'))
fs=sorted(glob.glob(root+'/otimizador/escolhas/*_melhor.json'))[parte::tot]
G={}
for f in fs:
    r=json.load(open(f,encoding='utf-8')); v=r['vencedor']; c=r['classe']
    if c not in G: G[c]=T.graph({'classe':c})
    _,start,g=G[c]
    own={str(x) for x in v['principal']}&set(g); own.add(start)
    if len(set(T.visit(g,[start],own))|{start})!=len(own): print(json.dumps([os.path.basename(f),None,'desligada']));continue
    ganho=0;det=[];nv=0
    for t in sorted(own-{start}):
        if N[t]['node_type'] not in('notable','keystone'): continue
        # ramo que so existe por causa de t
        cur=set(own)
        resto=cur-{t}; vivos=set(T.visit(g,[start],resto))|{start}; ramo=cur-vivos
        # sobe tirando passagem que virou ponta
        m=True
        while m:
            m=False
            for u in sorted(vivos-{start}):
                if travel(u) and sum(x in vivos for x in g[u])<=1 and any(x in ramo for x in g[u]): vivos.discard(u);ramo.add(u);m=True
        val={u for u in ramo if not travel(u)}
        if not val or len(val)>4: continue
        nv+=1
        try: novo=T.solve(g,vivos,val)
        except Exception as e: continue
        if len(novo)<len(ramo): ganho=max(ganho,len(ramo)-len(novo)); det.append([N[t]['name'],len(ramo),len(novo)])
    print(json.dumps([os.path.basename(f),ganho,det[:3],nv,sum(travel(u) for u in own)]))

import sys
import json,gzip,re,sys,collections
S=sys.argv[-1].rstrip("/")+"/";E=S+"esp/" # ultimo argumento: pasta de trabalho, com esp/ (os zips abertos) e cmp/pob.json (saida de dump.lua)
P=json.load(open(S+"cmp/pob.json",encoding="utf8"))
D=json.load(gzip.open(E+"zip-grilo-skills-v1.1/grilo-skills/catalogo.json.gz","rt",encoding="utf8"))
N=json.load(open(E+"zip-grilo-tree-v1.2/grilo-tree/nodes.json",encoding="utf8"))
raiz=sys.argv[1]
A=json.loads(open(raiz+"/dados/arvore.js",encoding="utf8").read().split("window.ARVORE = ",1)[1].rstrip().rstrip(";"))
nt=lambda s:re.sub(r"\s+"," ",re.sub(r"\[([^\]|]*\|)?([^\]]*)\]",r"\2",str(s))).strip().lower()
# arvore
a,b=set(N),set(A["nos"]);print("ARVORE esp",len(a),"pqp",len(b),"comuns",len(a&b),"so esp",len(a-b),"so pqp",len(b-a))
print(" tipos so pqp",collections.Counter((A["nos"][k].get("a") or "-")+"|"+str(bool(A["nos"][k].get("s"))) for k in b-a).most_common(8));print(" ex so pqp",[(k,A["nos"][k]["n"]) for k in sorted(b-a)[:12]]);print(" so esp",[(k,N[k]["name"],N[k]["node_type"]) for k in sorted(a-b)[:12]])
dn=[k for k in a&b if nt(N[k]["name"])!=nt(A["nos"][k]["n"])];ds=[k for k in a&b if sorted(map(nt,"\n".join(N[k]["stats"]).split("\n")))!=sorted(map(nt,"\n".join(A["nos"][k].get("s") or []).split("\n")))]
viz=lambda k:set(map(str,A["nos"][k].get("l") or []))
und=collections.defaultdict(set)
for k in b:
  for v in viz(k):und[k].add(v);und[v].add(k)
dl=[k for k in a&b if (set(N[k]["connections"])&b)!=(und[k]&a)]
print(" nome dif",len(dn),"efeito dif",len(ds),"ligacao dif",len(dl))
for k in dn[:6]:print("  nome",k,N[k]["name"],"|",A["nos"][k]["n"])
for k in ds[:14]:print("  efeito",k,N[k]["name"],N[k]["stats"],"|",A["nos"][k].get("s"))
for k in dl[:8]:print("  lig",k,N[k]["name"],N[k]["ascendancy_name"],sorted(set(N[k]["connections"])^und[k])[:6])
# gemas
G=[g for g in D["gems"] if g["is_live_poe2"]];pn=collections.defaultdict(list)
for i,g in P["gems"].items():pn[g["name"]].append((i,g))
gn=set(g["name"] for g in G);print("GEMAS esp vivas",len(G),len(gn),"pqp",len(P["gems"]),len(pn),"so esp",len(gn-set(pn)),"so pqp",len(set(pn)-gn));print(" so esp",sorted(gn-set(pn))[:25]);print(" so pqp",sorted(set(pn)-gn)[:25])
dp=[];
for g in G:
  if g["name"] in pn and len(pn[g["name"]])==1:
    q=pn[g["name"]][0][1];w=g["req_weights"] or {}
    if any((w.get(k) or 0)!=(q.get(k) or 0) for k in("str","dex","int")):dp.append((g["name"],w,[q.get(k) for k in("str","dex","int")],g["gem_kind"]))
print(" peso de atributo dif",len(dp),dp[:8])
T={x["skill_id"]:x for x in D["skill_effect_types"]};K=P["skills"]
print("EFEITOS esp",len(T),"pob",len(K),"comuns",len(T.keys()&K.keys()),"so esp",len(T.keys()-K.keys()),"so pob",len(K.keys()-T.keys()))
c=collections.Counter();ex=collections.defaultdict(list)
for i in T.keys()&K.keys():
  t,k=T[i],K[i]
  for x,y in(("skill_types","tipos"),("minion_skill_types","min")):
    if set(t[x] or [])!=set(k[y]):c[x]+=1;ex[x].append((i,sorted(set(t[x] or [])^set(k[y]))[:6]))
  for x,y in(("require_skill_types","req"),("exclude_skill_types","exc"),("add_skill_types","add")):
    if list(t[x] or [])!=k[y]:c[x]+=1;ex[x].append((i,t[x],k[y]))
  if bool(t["cannot_be_supported"])!=k["nao"]:c["cannot"]+=1
  if bool(t["ignore_minion_types"])!=k["ign"]:c["ign"]+=1
print(" dif",dict(c));[print("  ",x,ex[x][:4]) for x in ex]
M={x["skill_id"]:x for x in D["skill_mechanics"]};n=dl=0;e=[]
for i in M.keys()&K.keys():
  for l in M[i].get("level_scaling") or []:
    q=K[i]["niveis"].get(str(l.get("gem_level")))if K[i]["niveis"] else None
    if not q:continue
    n+=1
    rq=l.get("required_level",l.get("level_requirement"))
    if rq is not None and rq!=q.get("req"):dl+=1;e.append((i,l,q))
print("NIVEIS comparados",n,"dif",dl,str(e[:2])[:500]);x=next(M[i]["level_scaling"] for i in M if M[i].get("level_scaling"));print(str(x[:2])[:600])

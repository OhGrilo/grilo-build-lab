import io,contextlib,sys,collections,glob,os
with contextlib.redirect_stdout(io.StringIO()):exec(open(sys.argv[2],encoding="utf8").read())
gt=open(raiz+"/dados/gemas.js",encoding="utf8").read()
vivos={g["name"]:g["is_live_poe2"] for g in sorted(D["gems"],key=lambda g:g["is_live_poe2"])}
sp=sorted(set(pn)-gn);se=sorted(gn-set(pn))
nt2=lambda n:('"'+n+'"') in gt
print("so pqp que o PoE2DB tem",sum(map(nt2,sp)),"de",len(sp),"| so esp que o PoE2DB tem",[n for n in se if nt2(n)])
print("so pqp e PoE2DB nao tem",[n for n in sp if not nt2(n)][:80])
fams=lambda n:set((pn[n][0][1].get("familia") or n).split(", ")) if n in pn else {n}
fe=collections.defaultdict(set)
for x in D["gem_granted_effects"]:
  for q in x["gem_families"] or []:fe[x["gem_name"]].update(q.split(", "))
lim={g["name"] for g in D["gems"] if g["max_copies_per_char"]==1}
def expr(tok,ty):
  s=[]
  for x in tok:
    if x=="NOT":s.append(not s.pop())
    elif x in("AND","OR"):
      b,a=s.pop(),s.pop();s.append((a and b) if x=="AND" else (a or b))
    else:s.append(x in ty)
  return any(s)
res=collections.defaultdict(list);usados=collections.Counter();nb=0;tipo=collections.Counter()
import json as J
for f in sorted(glob.glob(raiz+"/otimizador/escolhas/*.json")):
  r=J.load(open(f,encoding="utf8"));v=r.get("vencedor");
  if not v:continue
  nb+=1;b=os.path.basename(f)[:-5]
  grupos=[(v["gema"],v.get("id"),v["suportes"]+[l["nome"] if isinstance(l,dict) else l for l in (v.get("linhagem") or r.get("linhagem") or []) if l])]
  c=(v.get("ciclo") or {}).get("enquanto")
  if c:grupos.append((c["gema"],c.get("id"),c["suportes"]))
  cont=collections.Counter()
  for g,i,ss in grupos:
    ss=list(dict.fromkeys(ss)) if g==v["gema"] else ss
    for s in ss:usados[s]+=1;cont[s]+=1
    for x in range(len(ss)):
      for y in range(x):
        if ss[x]!=ss[y]:
          a1=fams(ss[x])&fams(ss[y]);a2=(fe[ss[x]]or{ss[x]})&(fe[ss[y]]or{ss[y]})
          if a1 or a2:res["familia"].append((b,g,ss[y],ss[x],sorted(a1|a2),"pob" if a1 else "so esp"))
    if len(ss)>5:res["mais de 5"].append((b,g,ss))
  for s,n in cont.items():
    if n>1 and s in lim:res["linhagem 2x"].append((b,s))
print(nb,{k:len(x) for k,x in res.items()})
for k in res:
  print(k);[print("  ",x) for x in res[k][:12]]
print("suportes usados que o esp diz nao vivos",{s:n for s,n in usados.items() if s in vivos and not vivos[s]},"desconhecidos",{s:n for s,n in usados.items() if s not in vivos})

import io,contextlib,sys,collections
with contextlib.redirect_stdout(io.StringIO()):exec(open(sys.argv[2],encoding="utf8").read())
al=collections.Counter()
for i in T.keys()&K.keys():
  x,y=T[i]["require_skill_types"] or [],K[i]["req"]
  if len(x)==len(y):
    for u,v in zip(x,y):
      if u!=v:al[(u,v)]+=1
print("trocas de nome",al.most_common(20))
m={v:u for (u,v),_ in reversed(al.most_common()) if (v,v) not in al}
m.update({"Damage":"Hit"})
f=lambda l:[m.get(z,z) for z in l]
res=collections.defaultdict(list)
for i in T.keys()&K.keys():
  t,k=T[i],K[i]
  for x,y in(("require_skill_types","req"),("exclude_skill_types","exc"),("add_skill_types","add")):
    if f(t[x] or [])!=f(k[y]):res[x].append((i,t[x],k[y]))
  d=set(f(t["skill_types"] or []))^set(f(k["tipos"]))
  if d:res["tipos"].append((i,sorted(d)))
for x in res:print("resta",x,len(res[x]),res[x][:6])
print(collections.Counter(z for _,d in res["tipos"] for z in d).most_common(15))
todos=collections.defaultdict(list)
for g in D["gems"]:todos[g["name"]].append(g)
sp=sorted(set(pn)-gn);print("so pqp",len(sp),"existem no esp como nao vivas",sum(n in todos for n in sp),"ausentes",[n for n in sp if n not in todos][:40])
se=sorted(gn-set(pn));print("so esp",se)
L=[(i,l["gem_level"],l.get("required_level"),K[i]["niveis"][str(l["gem_level"])]["req"]) for i in M.keys()&K.keys() for l in M[i].get("level_scaling") or [] if K[i]["niveis"] and str(l.get("gem_level")) in K[i]["niveis"] and l.get("required_level") is not None]
L=[x for x in L if max(1,x[3] or 0)!=max(1,x[2])];print("nivel exigido difere",len(L),len({x[0] for x in L}),L[:8])
O=[]
for i in M.keys()&K.keys():
  for l in M[i].get("level_scaling") or []:
    q=K[i]["niveis"].get(str(l.get("gem_level"))) if K[i]["niveis"] else None
    if q:
      if (l.get("cooldown") or 0)!=(q.get("cd") or 0):O.append((i,l["gem_level"],"cd",l.get("cooldown"),q.get("cd")))
      if (l.get("mana_cost") or 0)!=(q.get("mana") or 0):O.append((i,l["gem_level"],"mana",l.get("mana_cost"),q.get("mana")))
print("recarga/custo difere",len(O),len({x[0] for x in O}),O[:6])
cp=[(g["name"],g["max_copies_per_char"],g["gem_kind"]) for g in G if g["max_copies_per_char"]];print("limite por personagem",len(cp),collections.Counter((c,k) for _,c,k in cp))
# familias
fam=collections.defaultdict(set)
for x in D["gem_granted_effects"]:fam[x["gem_name"]].update(x["gem_families"] or [])
dif=[(n,sorted(fam[n]),pn[n][0][1].get("familia")) for n in fam if n in pn and fam[n] and ", ".join(sorted(fam[n]))!=", ".join(sorted((pn[n][0][1].get("familia") or "").split(", ")))]
print("familias diferentes",len(dif),dif[:10]);mu=[(n,sorted(fam[n]),pn[n][0][1].get("familia")) for n in fam if len(fam[n])>1 and n in pn];print("multi-familia",len(mu),mu[:12])

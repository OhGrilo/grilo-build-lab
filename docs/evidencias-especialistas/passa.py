import sys,json,glob,os,collections,importlib.util
raiz=sys.argv[1];E=sys.argv[2]
def mod(n,p):
  s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
sys.dont_write_bytecode=True
S=mod("skills",E+"/zip-grilo-skills-v1.1/grilo-skills/skills.py");Ge=mod("gear",E+"/zip-grilo-gear/grilo-gear/gear.py")
TIPO=dict(crossbow=("Crossbow",None),bow=("Bow","Quiver"),spear=("Spear","Buckler"),quarterstaff=("Quarterstaff",None),talisman=("Talisman",None),mace2=("Two Hand Mace",None),mace1=("One Hand Mace","Shield"),sword2=("Two Hand Sword",None),sword1=("One Hand Sword","Shield"),dagger=("Dagger","Dagger"),mace1d=("One Hand Mace",)*2,sword1d=("One Hand Sword",)*2,staff=("Staff",None),wand=("Wand","Focus"),sceptre=("Sceptre","Focus"))
A=json.loads(open(raiz+"/dados/arvore.js",encoding="utf8").read().split("window.ARVORE = ",1)[1].rstrip().rstrip(";"))
est=collections.Counter();rest=collections.defaultdict(set);msgs=collections.Counter();maos=collections.Counter();maosx=[];prob=collections.defaultdict(set);nb=0;bases=collections.defaultdict(set)
for f in sorted(glob.glob(raiz+"/otimizador/escolhas/*.json")):
  r=json.load(open(f,encoding="utf8"));v=r.get("vencedor")
  if not v:continue
  nb+=1;b=os.path.basename(f)[:-5];ss=list(v["suportes"])
  l=v.get("linhagem") or {}
  for t in l.get("trocas",[]):
    if t.get("sai") in ss:ss[ss.index(t["sai"])]=t["entra"]
    elif t.get("entra") not in ss:ss.append(t["entra"])
  try:g=S.gem(v["id"]) if v.get("id") in S.G else S.gem(v["gema"])
  except ValueError as e:prob["habilidade ausente no esp: "+v["gema"]].add(b);continue
  for s in ss:
    try:sg=S.gem(s)
    except ValueError as e:prob["suporte ausente no esp: "+s].add(b);continue
    c=S.check(g,sg);est[c["estado"]]+=1
    ruins={p[-1] for p in c["pares"]};ok="passou" in ruins
    if c["pares"] and not ok:rest[(v["gema"],s,tuple(sorted(ruins)))].add(b)
    elif not c["pares"]:rest[(v["gema"],s,"sem vinculo")].add(b)
  nomes=[A["nos"][str(i)]["n"] for i in v["principal"]+v["ascensao"] if str(i) in A["nos"]]
  m,o=TIPO[v["arma"]];kit={"arma":{"tipo":m}}
  for it in v.get("itens") or []:
    if it["slot"]=="Weapon 2" and it.get("base"):
      ty={x["item_class"] for x in Ge.index("bases").get(Ge.norm(it["base"]),[])};
      if len(ty)==1:kit["apoio"]={"tipo":ty.pop()}
      else:prob["base ambigua "+it["base"]+str(ty)].add(b)
    if it["slot"]=="Weapon 1":
      ty={x["item_class"] for x in Ge.index("bases").get(Ge.norm(it["base"]),[])}
      if m not in ty:prob["arma "+it["base"]+" "+str(ty)+" != "+m].add(b)
      if len(ty)==1:kit["arma"]={"tipo":ty.pop()}
  try:e=Ge.evaluate(dict(passivas=nomes),{k:Ge.inspect_item(x) for k,x in kit.items()})["erros"]
  except ValueError as x:e=[str(x)]
  for z in e:maos[z+" "+str({k:x["tipo"] for k,x in kit.items()})]+=1;maosx.append(b)
print(nb,"builds; pares",dict(est));print("nenhum efeito passa:",len(rest));[print("  ",k,len(x),sorted(x)[:3]) for k,x in sorted(rest.items(),key=lambda z:-len(z[1]))[:40]]
print("maos",dict(maos),maosx[:10]);[print(k,len(x),sorted(x)[:3]) for k,x in list(prob.items())[:30]]

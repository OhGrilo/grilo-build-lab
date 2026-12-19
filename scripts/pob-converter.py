# Converte atribuições compostas do LuaJIT modificado do Path of Building (x += 1) para Lua padrão (x = x + (1)).
# Uso: python scripts/pob-converter.py <pasta-da-copia-do-pob>. Só mexe na cópia.
import re, sys, pathlib
raiz = pathlib.Path(sys.argv[1])
LHS = r'[A-Za-z_][\w\.]*(?:\[[^\]]*\])*'
pad = re.compile(r'(' + LHS + r')\s*(\+|-|\*|/|\.\.)=\s+')
fim = re.compile(r'\s+(end|elseif|else)\b|\s*--')
total = 0
for f in raiz.rglob('*.lua'):
    if f.parts[len(raiz.parts)] == 'lua' if len(f.parts) > len(raiz.parts) else False: continue
    txt = f.read_text(encoding='utf-8', errors='surrogateescape')
    linhas = txt.split('\n'); mudou = False
    for i, l in enumerate(linhas):
        pos = 0; out = ''
        while True:
            m = pad.search(l, pos)
            if not m: out += l[pos:]; break
            e = fim.search(l, m.end())
            fimExpr = e.start() if e else len(l)
            expr = l[m.end():fimExpr].rstrip()
            out += l[pos:m.start()] + f'{m.group(1)} = {m.group(1)} {m.group(2)} ({expr})'
            pos = m.end() + len(l[m.end():fimExpr].rstrip())
            total += 1; mudou = True
        linhas[i] = out
    if mudou: f.write_text('\n'.join(linhas), encoding='utf-8', errors='surrogateescape')
print('convertidas', total)

# Acesso seguro "a?.b" / "a?.[k]" -> "(a or {}).b" / "(a or {})[k]" (fora de comentários).
EXP = r'[A-Za-z_]\w*(?:\.[A-Za-z_]\w*|\[[^\]\n]*\])*'
seg = re.compile('(' + EXP + r')\?\.(\[)?')
n2 = 0
for f in raiz.rglob('*.lua'):
    txt = f.read_text(encoding='utf-8', errors='surrogateescape')
    linhas = txt.split('\n'); mudou = False
    for i, l in enumerate(linhas):
        c = l.find('--')
        cod, com = (l, '') if c < 0 else (l[:c], l[c:])
        while True:
            m = seg.search(cod)
            if not m: break
            novo = f'({m.group(1)} or {{}})' + ('[' if m.group(2) else '.')
            cod = cod[:m.start()] + novo + cod[m.end():]
            n2 += 1; mudou = True
        linhas[i] = cod + com
    if mudou: f.write_text('\n'.join(linhas), encoding='utf-8', errors='surrogateescape')
print('acesso seguro convertido', n2)

# "continue" (extensão) -> "goto continue_N" + rótulo antes do "end" do laço (achado pela indentação do "for/while").
n3 = 0
for f in raiz.rglob('*.lua'):
    linhas = f.read_text(encoding='utf-8', errors='surrogateescape').split('\n'); mudou = False
    i = 0
    while i < len(linhas):
        cod = linhas[i].split('--')[0]
        if re.search(r'(?<!goto )(?<!::)\bcontinue\b(?!::)', cod) and '"' not in cod and "'" not in cod:
            # laço: primeira linha acima, com indentação menor, que começa com for/while
            ind = len(linhas[i]) - len(linhas[i].lstrip('\t'))
            j = i - 1
            while j >= 0:
                lj = linhas[j]; indj = len(lj) - len(lj.lstrip('\t'))
                if lj.strip() and indj < ind and re.match(r'\s*(for|while)\b', lj): break
                j -= 1
            indl = len(linhas[j]) - len(linhas[j].lstrip('\t'))
            k = i + 1
            while not (linhas[k].strip() == 'end' and len(linhas[k]) - len(linhas[k].lstrip('\t')) == indl): k += 1
            n3 += 1; rot = f'continue_grilo{n3}'
            linhas[i] = re.sub(r'(?<!goto )(?<!::)\bcontinue\b(?!::)', f'goto {rot}', linhas[i], count=1)
            linhas.insert(k, '\t' * (indl + 1) + f'::{rot}::')
            mudou = True
        i += 1
    if mudou: f.write_text('\n'.join(linhas), encoding='utf-8', errors='surrogateescape')
print('continue convertido', n3)

# Lambda curta "|a, b| -> expr" -> "function(a, b) return expr end" (expressão até o "}" ou "," de fecho na mesma linha).
lam = re.compile(r'\|([A-Za-z0-9_, ]*)\|\s*->\s*([^}\n]*?)\s*(\}|$)')
n4 = 0
for f in raiz.rglob('*.lua'):
    txt = f.read_text(encoding='utf-8', errors='surrogateescape')
    novo, k = lam.subn(lambda m: f'function({m.group(1)}) return {m.group(2)} end {m.group(3)}', txt)
    if k: f.write_text(novo, encoding='utf-8', errors='surrogateescape'); n4 += k
print('lambda convertida', n4)

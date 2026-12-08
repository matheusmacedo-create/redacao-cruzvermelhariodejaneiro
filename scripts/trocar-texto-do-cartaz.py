"""
Troca um texto dos cartazes do desengasgo (lib/captacao/modelos/*.pdf), que não
têm arquivo de origem: são PDFs do Chrome, com um Tj por letra. O texto novo usa
a fonte já embutida na arte, então só valem letras que o cartaz já usa naquele
peso; faltando alguma, o script para e diz qual. Não mexe no lugar do QR.

    pip install pikepdf
    python3 scripts/trocar-texto-do-cartaz.py entrada.pdf saida.pdf "texto antigo=>texto novo"

Depois: gere de novo a miniatura (public/images/desengasgo/) e rode
`npx tsx scripts/conferir-captacao-qr.ts`.
"""
import sys, re, pikepdf
from pikepdf import Operator, String, Name

def cmap(fonte):
    m = {}
    t = fonte.ToUnicode.read_bytes().decode('latin1')
    for a, b in re.findall(r'<([0-9A-Fa-f]{4})>\s*<([0-9A-Fa-f]{4})>\s*\n', t):
        m[chr(int(b, 16))] = int(a, 16)
    for bloco in re.findall(r'beginbfrange(.*?)endbfrange', t, re.S):
        for a, b, c in re.findall(r'<([0-9A-Fa-f]{4})>\s*<([0-9A-Fa-f]{4})>\s*<([0-9A-Fa-f]{4})>', bloco):
            for i in range(int(b, 16) - int(a, 16) + 1):
                m[chr(int(c, 16) + i)] = int(a, 16) + i
    return m

def larguras(fonte):
    d = fonte.DescendantFonts[0]
    w, W, i = {}, list(d.W), 0
    while i < len(W):
        if isinstance(W[i + 1], pikepdf.Array):
            for k, v in enumerate(W[i + 1]): w[int(W[i]) + k] = float(v)
            i += 2
        else:
            for g in range(int(W[i]), int(W[i + 1]) + 1): w[g] = float(W[i + 2])
            i += 3
    return w, float(d.get('/DW', 1000))

def texto_do_bloco(ops, i, inv):
    s, j = '', i
    while str(ops[j][1]) != 'ET':
        if str(ops[j][1]) == 'Tj':
            b = bytes(ops[j][0][0])
            s += ''.join(inv.get(int.from_bytes(b[k:k+2], 'big'), '?') for k in range(0, len(b), 2))
        j += 1
    return s, j

def trocar(arq, saida, trocas):
    pdf = pikepdf.open(arq); pagina = pdf.pages[0]; pg = pagina
    # No A3 o Chrome guarda a arte inteira num Form XObject.
    if '/Font' not in pg.Resources:
        pg = next(x for x in pg.Resources.XObject.values() if x.get('/Subtype') == '/Form' and '/Font' in x.Resources)
    ops = [(list(o), op) for o, op in pikepdf.parse_content_stream(pg)]
    feitas = 0
    for de, para in trocas:
        i = 0
        while i < len(ops):
            if str(ops[i][1]) == 'BT':
                nome, tam = ops[i + 1][0]
                f = pg.Resources.Font[str(nome)]
                m = cmap(f); inv = {v: k for k, v in m.items()}
                s, fim = texto_do_bloco(ops, i, inv)
                if s == de:
                    falta = [c for c in para if c not in m]
                    if falta: sys.exit(f'{arq}: a fonte {nome} não tem {falta}')
                    w, dw = larguras(f)
                    novo = [ops[i], ops[i + 1], ops[i + 2]]
                    for k, c in enumerate(para):
                        g = m[c]
                        novo.append(([String(g.to_bytes(2, 'big'))], Operator('Tj')))
                        if k < len(para) - 1:
                            novo.append(([round(w.get(g, dw) / 1000 * float(tam), 4), 0], Operator('Td')))
                    ops[i:fim] = novo
                    feitas += 1
                    break
            i += 1
    if feitas != len(trocas): sys.exit(f'{arq}: {feitas} de {len(trocas)} trocas')
    if pg is pagina: pg.Contents = pdf.make_stream(pikepdf.unparse_content_stream(ops))
    else: pg.write(pikepdf.unparse_content_stream(ops))
    pdf.save(saida)

if __name__ == '__main__':
    a = sys.argv
    trocar(a[1], a[2], [tuple(x.split('=>')) for x in a[3:]])

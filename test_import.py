# -*- coding: utf-8 -*-
"""v157: PDF / Word (.docx) fayldan Milliy sertifikat testini avtomatik savollarga ajratish.
Kutubxonalar: PDF — PyMuPDF (fitz) yoki pdfplumber (qaysi biri bo'lsa); Word — faqat standart kutubxona (zipfile).
parse_file(name, raw, layout=None) -> {'ok', 'kind', 'questions', 'passages', 'warnings', 'stats'}
Word'da to'g'ri javob QALIN (bold) belgilangan bo'lsa — o'zi aniqlanadi. PDF'da javob belgisi yo'q — admin kiritadi.
"""
import re, io, zipfile
import xml.etree.ElementTree as ET

LAYOUT_ONA = [(1, 32, 'Y1'), (33, 35, 'Y2'), (36, 39, 'O1'), (40, 44, 'O1AB'), (45, 45, 'O2')]
MAX_Q = 45


def _qtype(layout, n):
    for a, b, t in layout:
        if a <= n <= b: return t
    return 'Y1'


# ------------------------------------------------------------------ umumiy: variantlarni ajratish
def split_options(body):
    """PDF uchun: matndan A) B) C) D) (E, F) ni ajratadi (alohida qatorda ham, bir qatorda ham)."""
    flat = re.sub(r'\s+', ' ', body).strip()
    pos, nxt = [], 'A'
    for m in re.finditer(r'(?:(?<=\s)|^)([A-F])\)\s', flat):
        if m.group(1) == nxt:
            pos.append((m.group(1), m.start(), m.end())); nxt = chr(ord(nxt) + 1)
    if len(pos) < 2: return flat, []
    stem = flat[:pos[0][1]].strip(); opts = []
    for i, (L, s, e) in enumerate(pos):
        t = flat[e:(pos[i + 1][1] if i + 1 < len(pos) else len(flat))].strip()
        opts.append({'k': L, 't': t})
    return stem, opts


# ------------------------------------------------------------------ PDF
def _pdf_pages(raw):
    """Har bir bet uchun so'zlar: [{'text','x0','x1','top'}]."""
    try:
        import fitz
        doc = fitz.open(stream=raw, filetype='pdf'); pages = []
        for pg in doc:
            ws = [{'text': w[4], 'x0': w[0], 'x1': w[2], 'top': w[1]} for w in pg.get_text('words') if str(w[4]).strip()]
            pages.append(ws)
        return pages
    except ImportError:
        pass
    import pdfplumber
    pages = []
    with pdfplumber.open(io.BytesIO(raw)) as pdf:
        for pg in pdf.pages:
            pages.append([{'text': w['text'], 'x0': w['x0'], 'x1': w['x1'], 'top': w['top']} for w in pg.extract_words(x_tolerance=1.5, y_tolerance=2)])
    return pages


def _pdf_lines(words):
    rows = []
    for w in sorted(words, key=lambda w: (round(w['top']), w['x0'])):
        for r in rows:
            if abs(r['top'] - w['top']) < 3.2: r['w'].append(w); break
        else: rows.append({'top': w['top'], 'w': [w]})
    out = []
    for r in sorted(rows, key=lambda r: r['top']):
        ws = sorted(r['w'], key=lambda w: w['x0'])
        gap = max([ws[i + 1]['x0'] - ws[i]['x1'] for i in range(len(ws) - 1)] or [0])
        out.append((r['top'], ' '.join(w['text'] for w in ws), ws[0]['x0'], gap))
    return out


def parse_pdf(raw, layout):
    Q_RE = re.compile(r'^(\d{1,2})\.$')
    pages = _pdf_pages(raw)
    MID = 297.0
    stream, matching_opts = [], []
    for pi, ws in enumerate(pages, 1):
        ws = [w for w in ws if 52 < w['top'] < 795]
        if not ws: continue
        anchors = [w for w in ws if Q_RE.match(w['text']) and (w['x0'] < 76 or 285 < w['x0'] < 330)]
        if pi == 1: ws = [w for w in ws if w['top'] > 100]
        ya = min([a['top'] for a in anchors], default=None)
        zone = [w for w in ws if ya is None or w['top'] < ya - 2]
        qreg = [w for w in ws if ya is not None and w['top'] >= ya - 2]
        if zone: stream.append(('Z', '\n'.join(l[1] for l in _pdf_lines(zone))))
        if qreg:
            left = [w for w in qreg if w['x0'] < MID - 4]
            right = [w for w in qreg if w['x0'] >= MID - 4]
            rl = _pdf_lines(right)
            if rl and re.match(r'^[A-F]\)', rl[0][1]) and not any(Q_RE.match(w['text']) and w['x0'] > 285 for w in right):
                matching_opts = [re.sub(r'^\W*(?=[A-F]\))', '', l[1]) for l in rl if re.search(r'(?:^|\s)[A-F]\)', l[1])]
                right = []
            for col in (left, right):
                for top, text, x0, gap in _pdf_lines(col): stream.append(('Q', text, gap))
    qs, cur, passage_buf, passage_id, passages = {}, None, '', None, []
    for it in stream:
        kind, text = it[0], it[1]; gap = it[2] if len(it) > 2 else 0
        if kind == 'Z':
            passage_buf = (passage_buf + '\n' + text) if (passage_buf and cur is None) else text
            passage_id = None; cur = None
            continue
        m = re.match(r'^(\d{1,2})\.\s*(.*)$', text)
        if m and 1 <= int(m.group(1)) <= MAX_Q and (int(m.group(1)) not in qs):
            n = int(m.group(1))
            if passage_buf and passage_id is None: passages.append(passage_buf); passage_id = len(passages) - 1
            cur = {'n': n, 'raw': [m.group(2)] if m.group(2) else [], 'pid': passage_id, 'wide': gap > 45}
            qs[n] = cur
        elif cur is not None:
            cur['raw'].append(text)
            if gap > 45: cur['wide'] = True
    out = []
    for n in sorted(qs):
        q = qs[n]; body = '\n'.join(q['raw']); stem, opts = split_options(body); t = _qtype(layout, n); flags = []
        if t == 'Y1' and len(opts) != 4: flags.append('variantlar to‘liq ajralmadi (%d ta)' % len(opts))
        if t == 'Y2': opts = []
        if len(stem) < 8 and t != 'Y2': flags.append('savol matni qisqa/topilmadi')
        if q.get('wide') and t != 'Y2': flags.append('jadval/ustunli ko‘rinish — PDF bilan solishtiring')
        item = {'n': n, 'type': t, 'text': stem, 'options': opts, 'answer': '', 'flags': flags}
        if t in ('O1', 'O1AB'): item['answers'] = []
        if q['pid'] is not None and t == 'Y1': item['passage_ref'] = q['pid']
        out.append(item)
    for it in out:
        if it['type'] == 'Y2': it['match_options'] = [{'k': x[0], 't': re.sub(r'^[A-F]\)\s*', '', x).strip()} for x in matching_opts]
    return out, passages


# ------------------------------------------------------------------ DOCX (zipfile + ElementTree)
_W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def _is_bold(r):
    rpr = r.find(_W + 'rPr')
    if rpr is None: return False
    b = rpr.find(_W + 'b')
    if b is None: return False
    return b.get(_W + 'val', '1') not in ('0', 'false', 'off')


def _runs(el):
    for ch in el:
        if ch.tag == _W + 'r': yield ch
        elif ch.tag in (_W + 'hyperlink', _W + 'ins', _W + 'smartTag', _W + 'fldSimple'):
            for x in _runs(ch): yield x
        elif ch.tag == _W + 'sdt':
            c = ch.find(_W + 'sdtContent')
            if c is not None:
                for x in _runs(c): yield x


def _para(p):
    chars = []; diagram = False
    for r in _runs(p):
        b = _is_bold(r)
        for ch in r:
            if ch.tag == _W + 't' and ch.text: chars.extend((c, b) for c in ch.text)
            elif ch.tag == _W + 'tab': chars.append(('\t', b))
            elif ch.tag == _W + 'br': chars.append(('\n', b))
        if r.find('.//' + _W + 'drawing') is not None or r.find('.//' + _W + 'pict') is not None or r.find('.//' + _W + 'object') is not None:
            diagram = True
    boxes = []
    for tb in p.iter(_W + 'txbxContent'):
        t = ' '.join(''.join(x.text or '' for x in pp.iter(_W + 't')) for pp in tb.iter(_W + 'p')).strip()
        if t and t not in boxes: boxes.append(t)
    txt = ''.join(c for c, _ in chars)
    return {'t': txt, 'b': [b for c, b in chars], 'boxes': boxes, 'diagram': diagram}


def _docx_lines(raw):
    z = zipfile.ZipFile(io.BytesIO(raw))
    if 'word/document.xml' not in z.namelist(): raise ValueError('Bu Word (.docx) fayl emas.')
    root = ET.fromstring(z.read('word/document.xml'))
    body = root.find(_W + 'body'); lines = []
    def walk(el):
        for ch in el:
            if ch.tag == _W + 'p': lines.append(_para(ch))
            elif ch.tag == _W + 'tbl':
                for tc in ch.iter(_W + 'tc'):
                    for p in tc.findall(_W + 'p'): lines.append(_para(p))
                    lines.append({'t': '\u0001CELL', 'b': [], 'boxes': [], 'diagram': False})
            elif ch.tag == _W + 'sdt':
                c = ch.find(_W + 'sdtContent')
                if c is not None: walk(c)
    walk(body)
    return lines


_Q_START = re.compile(r'^\s*(\d{1,2})\s*[.)]\s*(?=\S)')
_LABEL = re.compile(r'(?<![A-Za-z0-9’\'‘ʻ])([A-F])\)')


def _docx_options(block):
    text = ''.join(c for c, _ in block); bolds = [b for _, b in block]
    pos, nxt = [], 'A'
    for m in _LABEL.finditer(text):
        if m.group(1) == nxt: pos.append((m.group(1), m.start(), m.end())); nxt = chr(ord(nxt) + 1)
    if len(pos) < 2: return text, []
    opts = []
    for i, (L, s, e) in enumerate(pos):
        end = pos[i + 1][1] if i + 1 < len(pos) else len(text)
        seg = text[e:end]; sb = bolds[e:end]
        core = [(c, b) for c, b in zip(seg, sb) if not c.isspace() and ord(c) not in (0xFFFC, 0xFFFD)]
        score = (sum(1 for _, b in core if b) / len(core)) if core else 0.0
        if bolds[s]: score = max(score, 0.9)   # variant harfi qalin — ham belgi
        opts.append({'k': L, 't': re.sub(r'\s+', ' ', seg.replace('�', '')).strip(), 'score': round(score, 2)})
    return text[:pos[0][1]], opts


def _pick(opts):
    if not opts: return '', 'variantlar topilmadi'
    ranked = sorted(opts, key=lambda o: -o['score']); b = ranked[0]; s2 = ranked[1]['score'] if len(ranked) > 1 else 0
    if b['score'] < 0.05: return '', 'to‘g‘ri javob qalin qilinmagan'
    if s2 >= 0.5 or (s2 > 0.04 and b['score'] < 3 * s2): return '', 'bir nechta variant qalin (%s)' % ', '.join(o['k'] for o in ranked if o['score'] >= 0.05)
    return b['k'], ''


def _clean_ans(s):
    s = re.sub(r'_+', ' ', s).strip(' \t.;')
    return re.sub(r'\s+', ' ', s).strip()


def parse_docx(raw, layout):
    lines = _docx_lines(raw)
    starts, last = [], 0
    for i, ln in enumerate(lines):
        m = _Q_START.match(ln['t'])
        if m and int(m.group(1)) == last + 1:
            starts.append((int(m.group(1)), i)); last = int(m.group(1))
    out, pass_list, pidx, pidx_next = [], [], None, None
    y2_opts = []
    for si, (n, i0) in enumerate(starts):
        if pidx_next is not None: pidx, pidx_next = pidx_next, None
        i1 = starts[si + 1][1] if si + 1 < len(starts) else len(lines)
        t = _qtype(layout, n); block, boxes, trail = [], [], []
        seen_d, cut, diagram, rawlines = False, False, False, []
        for ln in lines[i0:i1]:
            if ln['t'] == '\u0001CELL': continue
            m = _Q_START.match(ln['t']) if ln is lines[i0] else None
            tt, bb = ln['t'], ln['b']
            if m: tt, bb = tt[m.end():], bb[m.end():]
            if cut or (seen_d and not tt.strip() and t == 'Y1'):
                cut = True
                if tt.strip(): trail.append(tt.strip())
                continue
            diagram = diagram or ln['diagram']
            block.extend(zip(tt, bb)); block.append(('\n', False)); boxes += ln['boxes']; rawlines.append(tt)
            if diagram and not tt.strip(): block.append(('�', False))
            if re.search(r'(?:^|\s)D\)', tt): seen_d = True
        tl = ' '.join(trail)
        if len(tl) > 60 and t == 'Y1': pass_list.append('\n'.join(trail)); pidx_next = len(pass_list) - 1
        text = ''.join(c for c, _ in block)
        item = {'n': n, 'type': t, 'text': '', 'options': [], 'answer': '', 'flags': []}
        if pidx is not None and t == 'Y1': item['passage_ref'] = pidx
        if t == 'Y1':
            stem, opts = _docx_options(block); ans, err = _pick(opts)
            item['text'] = re.sub(r'\s+', ' ', stem.replace('�', '')).strip()
            item['options'] = [{'k': o['k'], 't': o['t']} for o in opts]; item['answer'] = ans
            if err: item['flags'].append(err)
            if len(opts) != 4: item['flags'].append('variantlar soni %d' % len(opts))
        elif t == 'Y2':
            stmt, ol = [], []
            for x in rawlines:
                mm = re.match(r'^\s*([A-F])\)\s*(.+?)\s*$', x)
                if mm: ol.append({'k': mm.group(1), 't': mm.group(2)})
                else: stmt.append(x)
            if ol: y2_opts = ol
            item['text'] = re.sub(r'\s+', ' ', ' '.join(stmt).split('Javob')[0]).strip()
        else:
            parts = [_clean_ans(x) for x in re.findall(r'(?:Javob|\bJ)\s*:([^\n]*)', text)]; parts = [x for x in parts if x]
            item['text'] = re.sub(r'\s+', ' ', re.sub(r'\s*\bJ\s*:[^\n]*', '', re.split(r'Javob\s*:', text)[0])).strip()
            if boxes: item['text'] += ' [so‘zlar: ' + ' | '.join(boxes) + ']'
            if t == 'O1':
                item['answers'] = [a.strip() for a in re.split(r'\s*/\s*', parts[0])] if parts else []
                if not item['answers']: item['flags'].append('javob yozilmagan')
            elif t == 'O1AB':
                a = parts[0] if parts else ''; b = parts[1] if len(parts) > 1 else ''
                if not b:
                    mm = re.search(r'\nb\)[^\n]*\n(.+)', text)
                    if mm:
                        pos = text.find(mm.group(1)); seg = block[pos:pos + len(mm.group(1))]
                        if any(bb and not c.isspace() for c, bb in seg): b = _clean_ans(mm.group(1))
                item['a_answers'] = [x.strip() for x in a.split('/')] if a else []
                item['b_answers'] = [x.strip() for x in b.split('/')] if b else []
                if not a or not b: item['flags'].append('a) yoki b) javobi topilmadi')
        if diagram and t == 'Y1': item['flags'].append('sxema/rasm bor — faylga qarab qo‘lda qo‘shing')
        out.append(item)
    full = '\n'.join(l['t'] for l in lines)
    mm = re.search(r'Javob\s*:\s*([^\n]*\b33\b[^\n]*)', full)
    pairs = dict((int(a), b) for a, b in re.findall(r'(\d{2})\s*[-–:]\s*([A-F])', mm.group(1))) if mm else {}
    for it in out:
        if it['type'] == 'Y2':
            it['answer'] = pairs.get(it['n'], '')
            if not it['answer']: it['flags'].append('moslashtirish javobi topilmadi')
            it['match_options'] = y2_opts
    return out, pass_list


# ------------------------------------------------------------------ kirish nuqtasi
def parse_file(name, raw, layout=None):
    layout = layout or LAYOUT_ONA
    name = (name or '').lower(); warns = []
    if raw[:4] == b'%PDF' or name.endswith('.pdf'):
        kind = 'pdf'; qs, passages = parse_pdf(raw, layout)
    elif raw[:2] == b'PK' or name.endswith('.docx'):
        kind = 'docx'; qs, passages = parse_docx(raw, layout)
    else:
        raise ValueError('Faqat PDF yoki Word (.docx) fayl yuklang.')
    if not qs: raise ValueError('Faylda savollar topilmadi. Savollar «1.», «2.» ... ko‘rinishida raqamlangan bo‘lishi kerak.')
    # moslashtirish ko'rsatmasi (umumiy matn)
    group_text = ''
    for i, p in enumerate(list(passages)):
        if re.search(r'moslasht', p, re.I) and len(p) < 500: group_text = re.sub(r'\s+', ' ', p).strip(); passages[i] = ''
    for q in qs:
        if q['type'] == 'Y2' and group_text: q['group_text'] = group_text
    found = {q['n'] for q in qs}
    miss = [i for i in range(1, 45) if i not in found and _qtype(layout, i) != 'O2']
    if miss: warns.append('Topilmagan raqamlar: %s' % ', '.join(map(str, miss)))
    def has_ans(q): return bool(q.get('answer') or q.get('answers') or (q.get('a_answers') and q.get('b_answers')))
    st = {'found': len(qs), 'answered': sum(1 for q in qs if has_ans(q)), 'flagged': sum(1 for q in qs if q['flags']),
          'passages': sum(1 for p in passages if p)}
    return {'ok': True, 'kind': kind, 'questions': qs, 'passages': passages, 'warnings': warns, 'stats': st}


if __name__ == '__main__':
    import sys, json
    p = sys.argv[1]; r = parse_file(p, open(p, 'rb').read()); print(json.dumps(r, ensure_ascii=False, indent=1))

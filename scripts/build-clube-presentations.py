"""Phase 12.4/12.5: editable 16:9 PPTX decks; same snapshots as chart exports."""
from pathlib import Path
import json, math, re, sys, random, zipfile
from PIL import Image
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

YEAR=2026
ROOT=Path('exports/wrapped/2026')
CHART=ROOT/'graficos'
VIS=ROOT/'recursos-visuais'
OUT=ROOT/'apresentacoes'
DATA=Path('data/clube')
def read(p): return json.loads(p.read_text(encoding='utf8'))
names=read(DATA/'presentation-names.json')
awards=read(DATA/'awards.json')
stats=read(DATA/'statistics.json')
input_data=read(DATA/'filter-input.json')
participation=read(DATA/'participation.json')
charts=read(CHART/'manifesto.json')
visuals=read(VIS/'manifesto.json')
spoilers=read(VIS/'gabi-de-ouro/SPOILERS/manifesto.json')
assert len({x['sourceCacheGeneratedAt'] for x in (awards,stats,charts,visuals,spoilers)})==1,'Snapshots differ'
assert charts['season']==visuals['season']==spoilers['season']==YEAR and charts['theme']=='dark'
assert charts['displayNames']==names
assert set(input_data['members'])<=set(names),'Unmapped member'
assert charts['diarySnapshots']==stats['diarySnapshots']==awards['diarySnapshots']==visuals['diarySnapshots']
season=next(s for s in stats['seasons'] if s['year']==YEAR)
annual=next(s for s in awards['seasons'] if s['year']==YEAR)
pseason=next(s for s in participation['seasons'] if s['year']==YEAR)
assert [a['id'] for a in annual['awards']]==["02","03","18","04","05","06","07","08","28","29","20","09","10","11","12","13","14","16","17","21","30","31","32","23","24","25","01"]
order=annual['awards']
assert order[-1]['id']=='01'
OUT.mkdir(parents=True,exist_ok=True)
logo=OUT/'letterboxd-logo.png'
assert logo.is_file(),'Official Letterboxd logo must be downloaded'
W,H=16,9
DARK='14181C'; PANEL='202830'; WHITE='F2F7F9'; MUTED='AABBCC'
GREEN='00E054'; ORANGE='FF8000'; BLUE='40BCF4'
GOLD='F5D47E'; RED='C61B50'; PURPLE='A74BF5'; NIGHT='12091F'
FONT='Aptos'; DISPLAY='Aptos Display'; SERIF='Georgia'
manifest={'year':YEAR,'snapshot':stats['sourceCacheGeneratedAt'],'diarySnapshots':stats['diarySnapshots'],'format':'PPTX 16:9','wrapped':[],'awards':[],'logoSource':'https://a.ltrbxd.com/logos/letterboxd-logo-h-neg-rgb-1000px.png','nonAffiliated':True}
def rgb(c): return RGBColor.from_string(c)
def box(s,x,y,w,h,c,line=None,shape=MSO_SHAPE.RECTANGLE,rot=0):
    q=s.shapes.add_shape(shape,Inches(x),Inches(y),Inches(w),Inches(h))
    q.fill.solid();q.fill.fore_color.rgb=rgb(c)
    if line:q.line.color.rgb=rgb(line)
    else:q.line.fill.background()
    q.rotation=rot
    return q
def text(s,t,x,y,w,h,size=28,c=WHITE,bold=False,align=PP_ALIGN.LEFT,font=FONT,italic=False):
    q=s.shapes.add_textbox(Inches(x),Inches(y),Inches(w),Inches(h))
    f=q.text_frame;f.clear();f.word_wrap=True;f.margin_left=f.margin_right=f.margin_top=f.margin_bottom=0
    f.vertical_anchor=MSO_ANCHOR.MIDDLE
    for i,l in enumerate(str(t).split('\n')):
        p=f.paragraphs[0] if i==0 else f.add_paragraph();p.alignment=align
        p.space_before=Pt(0);p.space_after=Pt(0)
        r=p.add_run();r.text=l;r.font.name=font;r.font.size=Pt(size);r.font.bold=bold;r.font.italic=italic;r.font.color.rgb=rgb(c)
    return q
def size_for(t,w,maxsize,minsize=18,lines=2):
    return max(minsize,min(maxsize,int(w*72*lines/(max(1,len(str(t)))*.58))))
def contain(s,file,x,y,w,h):
    file=Path(file);assert file.is_file(),str(file)
    with Image.open(file) as im:iw,ih=im.size
    sc=min(w/iw,h/ih);nw,nh=iw*sc,ih*sc
    return s.shapes.add_picture(str(file),Inches(x+(w-nw)/2),Inches(y+(h-nh)/2),Inches(nw),Inches(nh))
def deck():
    p=Presentation();p.slide_width=Inches(W);p.slide_height=Inches(H);return p
def new(p,bg=DARK):
    s=p.slides.add_slide(p.slide_layouts[6]);s.background.fill.solid();s.background.fill.fore_color.rgb=rgb(bg);return s
def fnum(v,d=1):
    if v is None or not isinstance(v,(int,float)) or not math.isfinite(v):return '—'
    return f'{v:,.{d}f}'.replace(',','X').replace('.',',').replace('X','.')
def display(w):
    if w.get('members') and isinstance(w['members'],list):return ' & '.join(names.get(u,u) for u in w['members'])
    return names.get(w['username'],w['username'])+' · '+w['genre'] if 'genre' in w else names.get(w['label'],w['label'])
def wrapped_header(s,title,kicker='WRAPPED 2026',subtitle=None):
    box(s,.55,.42,.15,.15,ORANGE,shape=MSO_SHAPE.OVAL);box(s,.70,.42,.15,.15,GREEN,shape=MSO_SHAPE.OVAL);box(s,.85,.42,.15,.15,BLUE,shape=MSO_SHAPE.OVAL)
    text(s,kicker,1.1,.29,9,.4,14,MUTED,True)
    text(s,title,.55,.79,14.9,1.0,size_for(title,14.9,40,28,1),WHITE,True,font=DISPLAY)
    if subtitle:text(s,subtitle,.58,1.69,14.7,.38,14,MUTED)
def footer(s,i,award=False):
    text(s,'CLUBE DO FILME  /  2026  •  Dados Letterboxd + TMDB',.55,8.55,12,.22,11,'C9A9AD' if award else MUTED)
    text(s,f'{i:02}',14.65,8.53,.8,.25,12,GOLD if award else MUTED,align=PP_ALIGN.RIGHT)
def graphic(p,rel,title=None,kicker='WRAPPED 2026',subtitle=None):
    m=next((m for m in charts['files'] if m['png']==rel),None);assert m,rel
    s=new(p);wrapped_header(s,title or m['title'],kicker,subtitle);contain(s,CHART/rel,.7,2.1,14.6,6.25)
    footer(s,len(p.slides));manifest['wrapped'].append({'slide':len(p.slides),'title':title or m['title'],'chart':rel,'empty':m['empty']})
    return s
def film_map(doc):return {x['filmUid']:x for x in doc['items']}
def poster_grid(p,collection,title,kicker='WRAPPED 2026'):
    items=film_map(visuals);ids=next((x['filmUids'] for x in visuals['collections'] if x['label']==collection),[])
    if not ids:return
    ids=ids[:12];s=new(p);wrapped_header(s,title,kicker,'Pôsteres disponíveis no TMDB • títulos sem imagem mantidos')
    cols=6 if len(ids)>6 else min(6,len(ids));rows=math.ceil(len(ids)/cols);cw=14.7/cols;ch=6.1/rows
    for i,uid in enumerate(ids):
        item=items.get(uid,{'title':uid});x=.65+(i%cols)*cw;y=2.1+(i//cols)*ch
        box(s,x+.06,y+.04,cw-.12,ch-.12,PANEL)
        if item.get('status')=='downloaded':contain(s,VIS/item['file'],x+.13,y+.1,cw-.26,ch-.72)
        else:text(s,'SEM PÔSTER',x+.13,y+.12,cw-.26,ch-.72,14,MUTED,True,PP_ALIGN.CENTER)
        title=item.get('title','—');text(s,title,x+.15,y+ch-.61,cw-.3,.48,size_for(title,cw-.3,14,9,2),WHITE,True,PP_ALIGN.CENTER)
    footer(s,len(p.slides));manifest['wrapped'].append({'slide':len(p.slides),'title':title,'collection':collection,'count':len(ids)})
def metrics(p):
    s=new(p);wrapped_header(s,'2026 em números',subtitle='Retrospectiva do grupo • todos os filmes do diário')
    d=season['both']['overall'];values=[('VISUALIZAÇÕES',d['viewings'],GREEN),('FILMES DISTINTOS',d['uniqueFilms'],ORANGE),('NOTA MÉDIA',fnum(d['ratings']['mean'],2)+' / 5',BLUE),('INTEGRANTES',annual['memberCount'],WHITE)]
    for i,(l,v,c) in enumerate(values):
        x=.7+(i%2)*7.45;y=2.3+(i//2)*2.8
        box(s,x,y,7.1,2.5,PANEL);text(s,l,x+.3,y+.3,6.5,.5,17,MUTED,True);text(s,str(v),x+.3,y+.85,6.5,1.35,60,c,True,font=DISPLAY)
    footer(s,len(p.slides));manifest['wrapped'].append({'slide':len(p.slides),'title':'2026 em números'})
def intro(p):
    s=new(p);im=contain(s,logo,.7,.55,3.65,.8);im.click_action.hyperlink.address='https://letterboxd.com/'
    box(s,.75,1.65,14.5,.06,GREEN)
    text(s,'CLUBE DO FILME',.8,2.15,14.4,.65,22,MUTED,True)
    text(s,'WRAPPED',.7,2.85,14.5,1.95,104,WHITE,True,font=DISPLAY)
    text(s,'2026',.73,4.7,14.3,1.8,110,GREEN,True,font=DISPLAY)
    text(s,'Um ano de cinema, em números.',.8,6.9,14.3,.7,30,WHITE)
    text(s,'Retrospectiva independente do clube • não afiliada ao Letterboxd',.8,8.27,14.3,.3,13,MUTED)
    manifest['wrapped'].append({'slide':1,'title':'Wrapped 2026'})
    metrics(p)
wrapped=deck();intro(wrapped)
# The related images are exactly the same exported plots reused on the award reveals.
related={
 '01':'coletivos/dashboard/ranking.png','02':'coletivos/wrapped/wrapped-runtime.png','03':'coletivos/wrapped/wrapped-calendar.png',
 '04':'coletivos/wrapped/wrapped-decades.png','05':'coletivos/dashboard/productionCountries/diversity-members.png','06':'coletivos/dashboard/genres/diversity-members.png',
 '07':'coletivos/dashboard/boxplot.png','08':'coletivos/dashboard/boxplot.png','09':'coletivos/dashboard/pearson.png','10':'coletivos/dashboard/jaccard.png',
 '11':'coletivos/dashboard/pearson.png','12':'coletivos/dashboard/bias.png','13':'coletivos/dashboard/bias.png','14':'coletivos/dashboard/difference.png',
 '15':'coletivos/dashboard/violins.png','16':'coletivos/dashboard/bias.png','17':'coletivos/dashboard/bias.png','18':'coletivos/dashboard/rewatches.png',
 '19':'coletivos/dashboard/people-ranking.png','20':'coletivos/wrapped/wrapped-popularity.png','21':'coletivos/dashboard/collective-affinity.png',
 '22':'coletivos/dashboard/categories.png','23':'coletivos/dashboard/tmdb-popularity.png','24':'coletivos/dashboard/tmdb-positive.png','25':'coletivos/dashboard/tmdb-negative.png',
 '26':'coletivos/dashboard/people-ranking.png','27':'coletivos/dashboard/people-ranking.png','28':'coletivos/dashboard/tmdb-runtime.png','29':'coletivos/dashboard/tmdb-runtime.png'
}
# Include all core Wrapped charts and every related plot once. No award winner labels on title slides.
core=['wrapped-calendar','wrapped-months','wrapped-ratings','wrapped-participation','wrapped-scopes','wrapped-extremes','wrapped-runtime','wrapped-popularity','wrapped-decades','wrapped-genres','wrapped-countries','wrapped-directors','wrapped-dna','wrapped-discoveries','wrapped-jaccard','wrapped-pearson','wrapped-mds','wrapped-tree','wrapped-consensus','wrapped-controversial']
related.update({'30':'coletivos/preferencias/genres/pref-heatmap.png','31':'coletivos/preferencias/genres/pref-heatmap.png','32':'coletivos/preferencias/genres/pref-scatter.png'})
related={a['id']:related[a['id']] for a in order}
formulas={"10":"max J(A,B) = |A ∩ B| / |A ∪ B|","11":"min r(A,B) = cov(A,B) / (sₐ sᵦ)","12":"maxᵤ média(dᵤ,𝒇 | média dos pares ≤ 2,5)","13":"minᵤ média(dᵤ,𝒇 | média dos pares ≥ 4)","14":"maxᵤ (1/n) Σ𝒇 |dᵤ,𝒇|","16":"minᵤ (1/n) Σ𝒇 dᵤ,𝒇","17":"maxᵤ (1/n) Σ𝒇 dᵤ,𝒇","18":"maxᵤ Nᵣₑᵥ / Nᵥᵢₛ","20":"minᵤ mediana(popularidadeᵢ)","21":"minᵤ (1/n) Σ𝒇 |dᵤ,𝒇|","23":"max𝒇 x̄𝒇, para P𝒇 ≤ Q₂₅(P)","24":"max𝒇 (x̄𝒇 − TMDB𝒇 / 2)","25":"min𝒇 (x̄𝒇 − TMDB𝒇 / 2)","28":"minᵤ mediana(tᵢ)","29":"maxᵤ mediana(tᵢ)","30":"maxᵤ,𝓰 (x̄ᵤ,𝓰 − x̄ᵤ)","31":"minᵤ,𝓰 (x̄ᵤ,𝓰 − x̄ᵤ)","32":"maxᵤ,𝓰 pᵤ,𝓰 max(0, x̄ᵤ − x̄ᵤ,𝓰)","02":"maxᵤ Σᵢ tᵤᵢ","03":"maxᵤ |{datas de visualização}|","04":"maxᵤ exp(−Σₖ pₖ ln pₖ)","05":"maxᵤ exp(−Σₖ pₖ ln pₖ)","06":"maxᵤ exp(−Σₖ pₖ ln pₖ)","07":"minᵤ mediana(anoᵢ)","08":"maxᵤ mediana(anoᵢ)","09":"max r(A,B) = cov(A,B) / (sₐ sᵦ)","01":"maxᵤ |Fᵤ ∩ Fclube|"}
eligibility={"10":"≥ 10 filmes por integrante; interseção não vazia","11":"≥ 10 notas em comum; variância não nula","12":"≥ 5 filmes elegíveis; diferença positiva","13":"≥ 5 filmes elegíveis; diferença negativa","14":"≥ 10 filmes comparáveis","16":"≥ 10 filmes comparáveis; viés negativo","17":"≥ 10 filmes comparáveis; viés positivo","18":"≥ 20 registros; ao menos uma revisualização","20":"≥ 20 filmes; cobertura ≥ 70%","21":"≥ 10 filmes comparáveis","23":"≥ 4 notas do clube; quartil inferior de popularidade","24":"≥ 4 notas do clube; ≥ 100 votos TMDB; diferença positiva","25":"≥ 4 notas do clube; ≥ 100 votos TMDB; diferença negativa","28":"≥ 20 filmes; cobertura ≥ 70%","29":"≥ 20 filmes; cobertura ≥ 70%","30":"≥ 20 filmes avaliados; ≥ 5 no gênero; diferença positiva","31":"≥ 20 filmes avaliados; ≥ 5 no gênero; diferença negativa","32":"≥ 20 filmes avaliados; ≥ 5 no gênero; índice positivo","02":"≥ 20 durações válidas; cobertura ≥ 70%","03":"Pelo menos um registro","04":"≥ 20 filmes; cobertura ≥ 70%","05":"≥ 20 filmes; cobertura ≥ 70%","06":"≥ 20 filmes; cobertura ≥ 70%","07":"≥ 20 filmes; cobertura ≥ 70%","08":"≥ 20 filmes; cobertura ≥ 70%","09":"≥ 10 notas em comum; variância não nula","01":"Filmes distintos registrados no ano da temporada"}
pref_fields={'genres':'Gêneros','productionCountries':'Países','directors':'Diretores','decades':'Décadas'}
pref_plots={'pref-ratings':'Preferência por nota média','pref-heatmap':'Notas médias por integrante','pref-frequency':'Frequência por integrante','pref-scatter':'Frequência × preferência'}
paths=list(dict.fromkeys(['coletivos/wrapped/'+x+'.png' for x in core]+list(related.values())))
for rel in paths:graphic(wrapped,rel)
for field, label in pref_fields.items():
    for plot, title in pref_plots.items():
        rel=f'coletivos/preferencias/{field}/{plot}.png'
        if rel not in paths:graphic(wrapped,rel,label+' • '+title)
poster_grid(wrapped,'coletivos/mais-vistos','Filmes em destaque')
# Member profiles: all eight, compact annual recap plus each one's most watched films.
for u in input_data['members']:
    s=new(wrapped);wrapped_header(s,names[u],kicker='WRAPPED 2026 / PERFIL INDIVIDUAL',subtitle='Todos os filmes registrados na temporada')
    d=season['both']['members'][u]
    vals=[('Visualizações',d['viewings'],GREEN),('Filmes distintos',d['uniqueFilms'],ORANGE),('Nota média',fnum(d['ratings']['mean'],2),BLUE)]
    for i,(l,v,c) in enumerate(vals):
        x=.65+i*5.05;box(s,x,2.2,4.8,2.15,PANEL);text(s,l,x+.22,2.43,4.35,.5,16,MUTED,True);text(s,v,x+.22,2.99,4.35,1.15,48,c,True)
    for i,(rel,label) in enumerate([(f'individuais/{u}/profile-ratings.png','Notas'),(f'individuais/{u}/profile-monthly.png','Atividade')]):
        contain(s,CHART/rel,.65+i*7.55,4.62,7.25,3.7)
    footer(s,len(wrapped.slides));manifest['wrapped'].append({'slide':len(wrapped.slides),'title':names[u],'member':u})
    graphic(wrapped,f'individuais/{u}/wrapped/wrapped-dna.png',names[u]+' • DNA cinematográfico','WRAPPED 2026 / PERFIL INDIVIDUAL')
    for field,label in pref_fields.items():
        for plot in ('pref-ratings','pref-frequency','pref-scatter'):
            graphic(wrapped,f'individuais/{u}/preferencias/{field}/{plot}.png',names[u]+' • '+label+' • '+pref_plots[plot],'WRAPPED 2026 / PERFIL INDIVIDUAL')
    poster_grid(wrapped,'individuais/'+u+'/favoritos','Favoritos de '+names[u],'WRAPPED 2026 / PERFIL INDIVIDUAL')
s=new(wrapped);wrapped_header(s,'O cinema continua.',subtitle='Obrigado por mais um ano de filmes e discussões.');text(s,'2026',.75,2.1,14.5,3.0,120,GREEN,True,PP_ALIGN.CENTER,font=DISPLAY);text(s,'Clube do Filme',.7,5.5,14.6,1.0,42,WHITE,True,PP_ALIGN.CENTER);text(s,'This product uses the TMDB API but is not endorsed or certified by TMDB.',.8,8.0,14.4,.4,13,MUTED,align=PP_ALIGN.CENTER);footer(s,len(wrapped.slides));manifest['wrapped'].append({'slide':len(wrapped.slides),'title':'O cinema continua'})
text(s,'ABRIR DASHBOARD',4,7.0,8,.55,22,BLUE,True,PP_ALIGN.CENTER).click_action.hyperlink.address='https://rurineco.github.io/letterboxd-graph/clube-preview/'
# Ceremony visual language: red carpet, golden geometric frame, disco colors, oversized type.
def gala(p,seed,reveal=False):
    s=new(p,NIGHT)
    # Deep plum and wine bands, red carpet, gold frame; keep center free for information.
    box(s,0,0,16,.17,GOLD);box(s,0,8.82,16,.18,RED)
    box(s,0,.17,.18,8.65,'77213E');box(s,15.82,.17,.18,8.65,'77213E')
    for i in range(8):
        x=.32+i*.11;box(s,x,.38,.025,8.15,'926036');box(s,15.65-i*.11,.38,.025,8.15,'926036')
    rnd=random.Random(seed)
    for i in range(44 if reveal else 24):
        x=rnd.uniform(.34,15.59);y=rnd.choice([rnd.uniform(.23,.75),rnd.uniform(8.16,8.62)])
        color=[GOLD,'CB7D4D',PURPLE,RED,'4CB4D7'][i%5];z=rnd.uniform(.035,.13)
        box(s,x,y,z,z,color,shape=MSO_SHAPE.DIAMOND,rot=i*19)
    text(s,'GABI DE OURO  •  2026',.65,.32,14.7,.46,18,GOLD,True,PP_ALIGN.CENTER,font=DISPLAY)
    return s
def award_value(a,v):
    return fnum(v*100,1)+'%' if a['id'] in ('10','18','22') else fnum(v,0 if a['id'] in ('01','02','03','19','26','27') else 2)
def exact_ranking(s,a,x,y,w,h):
    box(s,x,y,w,h,'241B32')
    text(s,'O CRITÉRIO DA PREMIAÇÃO',x+.20,y+.13,w-.4,.4,15,GOLD,True)
    rows=a['ranking'][:6]
    if not rows:text(s,'Sem amostra suficiente',x+.2,y+.85,w-.4,1,20,MUTED);return
    # Diverging bars: zero baseline where sign varies; for years use dot/labels to avoid a misleading truncated axis.
    maxabs=max(abs(r['value']) for r in rows) or 1
    winners={r['id'] for r in a['winners']};labelw=w*.40;valw=1.05;trackw=w-labelw-valw-.55
    dy=min(.58,(h-.83)/len(rows));barx=x+labelw+.10
    for j,r in enumerate(rows):
        yy=y+.66+j*dy;lab=display(r);win=r['id'] in winners;color=GOLD if win else 'B8A2C8'
        text(s,lab,x+.17,yy,labelw-.18,dy-.025,size_for(lab,labelw-.18,14,10,2),WHITE if win else MUTED,win)
        if a['id'] not in ('07','08'):
            if any(q['value']<0 for q in rows):
                zero=barx+trackw/2;box(s,zero,yy+.11,.025,dy-.23,'6B5877')
                length=abs(r['value'])/maxabs*(trackw/2-.03)
                if length>.005:box(s,zero-length if r['value']<0 else zero,yy+.14,length,max(.08,dy-.28),color)
            else:
                box(s,barx,yy+.14,trackw,max(.08,dy-.28),'44324F')
                length=abs(r['value'])/maxabs*trackw
                if length>.005:box(s,barx,yy+.14,length,max(.08,dy-.28),color)
        else:
            box(s,barx,yy+.18,.1,.1,color,shape=MSO_SHAPE.OVAL)
        text(s,award_value(a,r['value']),x+w-valw-.12,yy,valw,dy-.025,13,color,win,PP_ALIGN.RIGHT)
    text(s,f'Top {len(rows)} do ranking de {a["eligibleCount"]} elegíveis • unidade: {a["unit"]}',x+.16,y+h-.45,w-.32,.37,10,'C8B6D1')
gabi=deck();s=gala(gabi,2026)
text(s,'GABI\nDE OURO',.75,1.4,14.5,4.05,96,GOLD,True,PP_ALIGN.CENTER,SERIF)
text(s,'A NOITE DO CLUBE DO FILME',.8,5.65,14.4,.8,34,WHITE,True,PP_ALIGN.CENTER,DISPLAY)
text(s,'27 categorias • resultados estatísticos de 2026',.8,6.65,14.4,.6,22,'DAB9E7',align=PP_ALIGN.CENTER)
footer(s,1,True)
awardpost=film_map(spoilers)
for index,a in enumerate(order,1):
    s=gala(gabi,index);final=a['id']=='01'
    text(s,'GRANDE FINAL' if final else f'CATEGORIA {index:02} DE 27',.8,1.28,14.4,.7,22,'F2ADC8',True,PP_ALIGN.CENTER)
    # Formula and eligibility only, no results on the category title.
    text(s,a['name'],1.1,2.0,13.8,2.25,size_for(a['name'],13.8,66,36,2),GOLD,True,PP_ALIGN.CENTER,SERIF)
    box(s,2.15,4.40,11.7,.025,'926036')
    text(s,'CRITÉRIO ESTATÍSTICO',1.2,4.55,13.6,.4,15,GOLD,True,PP_ALIGN.CENTER)
    text(s,formulas[a['id']],1.0,5.05,14,1.0,size_for(formulas[a['id']],14,32,21,1),WHITE,False,PP_ALIGN.CENTER,'DejaVu Sans')
    text(s,a['unit']+' • '+eligibility[a['id']],1.0,6.20,14,.8,17,'DAB9E7',False,PP_ALIGN.CENTER)
    text(s,'E o Gabi de Ouro vai para…',.8,7.30,14.4,.65,26,'EAC4F7',True,PP_ALIGN.CENTER,DISPLAY)
    footer(s,len(gabi.slides),True);category_slide=len(gabi.slides)
    s=gala(gabi,index+100,reveal=True);ws=a['winners'];winner='  •  '.join(display(w) for w in ws) if ws else 'SEM ELEGÍVEIS'
    text(s,('EMPATE  •  ' if len(ws)>1 else 'VENCEDOR  •  ' if ws else '')+a['name'],.65,1.02,14.7,.62,size_for(a['name'],14.7,24,16,1),GOLD,True,PP_ALIGN.CENTER)
    poster=None
    if a['id'] in ('23','24','25') and len(ws)==1:
        p=awardpost.get(ws[0]['id'],{})
        if p.get('status')=='downloaded':poster=VIS/p['file']
    if poster:contain(s,poster,.85,1.72,1.6,2.22)
    wx=2.55 if poster else .8;ww=12.6 if poster else 14.4
    if a['id'] in ('30','31','32') and ws:
        cols=min(4,len(ws)); rows=math.ceil(len(ws)/cols)
        cw=14.4/cols; rh=2.30/rows
        for j,w in enumerate(ws):
            x=.8+(j%cols)*cw; y=1.70+(j//cols)*rh
            person=names.get(w['username'],w['username']).upper()
            genre=w['genre'].upper()
            text(s,person,x+.10,y,cw-.20,rh*.38,size_for(person,cw-.20,62 if len(ws)==1 else min(36,int(rh*24)),10,1),WHITE,True,PP_ALIGN.CENTER,DISPLAY)
            text(s,genre,x+.10,y+rh*.39,cw-.20,rh*.29,size_for(genre,cw-.20,40 if len(ws)==1 else min(25,int(rh*18)),9,1),GOLD,True,PP_ALIGN.CENTER,SERIF)
            avg='Nota média no gênero: '+fnum(w['genreMean'],2)+' / 5'
            text(s,avg,x+.10,y+rh*.69,cw-.20,rh*.16,size_for(avg,cw-.20,24 if len(ws)==1 else min(16,int(rh*13)),8,1),WHITE,True,PP_ALIGN.CENTER)
            detail='Média pessoal: '+fnum(w['memberMean'],2)+' • '+str(w['n'])+' filmes'
            if a['id']=='32':detail+=' • Frequência: '+fnum(w['frequency']*100,1)+'%'
            text(s,detail,x+.10,y+rh*.85,cw-.20,rh*.15,size_for(detail,cw-.20,15 if len(ws)==1 else min(12,int(rh*10)),7,1),'DAB9E7',False,PP_ALIGN.CENTER)
    else:
        text(s,winner.upper(),wx,1.68,ww,1.72,size_for(winner,ww,75,34,2),WHITE,True,PP_ALIGN.CENTER,DISPLAY)
        val=award_value(a,ws[0]['value'])+'  •  '+a['unit'] if ws else 'Sem amostra suficiente conforme os critérios'
        text(s,val,wx,3.40,ww,.48,size_for(val,ww,18,12,1),GOLD,True,PP_ALIGN.CENTER)
    exact_ranking(s,a,.63,4.10,7.22,4.18)
    rel=related[a['id']];assert (CHART/rel).is_file()
    box(s,8.08,4.10,7.29,4.18,'241B32');text(s,'GRÁFICO DO WRAPPED  •  CONTEXTO',8.27,4.2,6.9,.38,14,GOLD,True)
    contain(s,CHART/rel,8.23,4.68,6.98,3.42)
    footer(s,len(gabi.slides),True)
    manifest['awards'].append({'id':a['id'],'categorySlide':category_slide,'revealSlide':len(gabi.slides),'relatedChart':rel,'winnerCount':len(ws)})
assert len(gabi.slides)==55 and manifest['awards'][-1]['id']=='01' and manifest['awards'][-1]['revealSlide']==55
# Keep the public recap and spoiler deck independent.
wfile=OUT/'Wrapped-2026.pptx';gfile=OUT/'Gabi-de-Ouro-2026-SPOILERS.pptx'
wrapped.save(wfile);gabi.save(gfile)
for file,p in ((wfile,wrapped),(gfile,gabi)):
    with zipfile.ZipFile(file) as z:
        assert z.testzip() is None
        assert len([n for n in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml',n)])==len(p.slides)
    assert len(Presentation(file).slides)==len(p.slides)
(OUT/'manifesto.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print('Presentations: '+json.dumps({'wrapped':len(wrapped.slides),'gabiDeOuro':len(gabi.slides),'awards':len(manifest['awards']),'finalAward':'01','snapshot':manifest['snapshot']},ensure_ascii=False))

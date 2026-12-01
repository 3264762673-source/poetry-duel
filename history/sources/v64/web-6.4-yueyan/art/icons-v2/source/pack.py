"""Pack the two transparent ImageGen boards. Retain genuine antialiasing, then pad each UV cell."""
from pathlib import Path
import json
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

SOURCE=Path(__file__).resolve().parent
OUT=SOURCE.parent
CELL=256
PAD=13
SHEETS={
    "poetry":[("moon","月印"),("duel","对弈"),("hero","诗人"),("deck","诗组"),
              ("online","友人"),("codex","图鉴"),("forge","工坊"),("guide","教学"),
              ("metal","金"),("wood","木"),("water","水"),("fire","火"),
              ("earth","土"),("back","卡背"),("journal","诗谱"),("hall","诗厅")],
    "tools":[("auto","自动"),("confirm","确认"),("swap","交换"),("music","音乐"),
             ("muted","静音"),("fullscreen","全屏"),("settings","设置"),("gold","金币"),
             ("ink","墨宝"),("market","市集"),("costume","衣装"),("inventory","库存"),
             ("favorite","收藏"),("filter","筛选"),("prev","上一项"),("next","下一项")]
}


def separators(mask,axis):
    """Find real empty gutters near the nominal quarter marks, without cutting illustrations."""
    counts=mask.sum(axis=axis)
    extent=len(counts)
    result=[0]
    for i in (1,2,3):
        center=round(i*extent/4)
        lo,hi=center-extent//22,center+extent//22
        empty=np.flatnonzero(counts[lo:hi]==counts[lo:hi].min())+lo
        result.append(int(empty[np.argmin(np.abs(empty-center))]))
    return result+[extent]


def remove_specks(icon):
    """Label spans on the coverage mask, keeping major parts including all four fullscreen corners."""
    alpha=icon.getchannel("A")
    solid=np.asarray(alpha)>75
    runs=[];parents=[];prev=[]
    def root(i):
        while i!=parents[i]:
            parents[i]=parents[parents[i]]
            i=parents[i]
        return i
    for y,row in enumerate(solid):
        limits=np.flatnonzero(np.diff(np.pad(row.astype(np.int8),(1,1))))
        current=[]
        for l,r in zip(limits[::2],limits[1::2]):
            l,r=int(l),int(r); idx=len(parents);parents.append(idx)
            for pl,pr,pi in prev:
                if pl>r: break
                if pr>=l: parents[root(pi)]=root(idx)
            current.append((l,r,idx));runs.append((y,l,r,idx))
        prev=current
    areas={}
    for _,l,r,i in runs:
        idx=root(i); areas[idx]=areas.get(idx,0)+r-l
    largest=max(areas.values())
    keep={idx for idx,n in areas.items() if n>=max(25,largest*.0018)}
    clean=np.zeros_like(solid,dtype=np.uint8)
    for y,l,r,i in runs:
        if root(i) in keep:clean[y,l:r]=255
    envelope=Image.fromarray(clean).filter(ImageFilter.MaxFilter(7))
    alpha=ImageChops.multiply(alpha,envelope)
    icon=icon.copy()
    icon.putalpha(alpha.point(lambda value:0 if value<6 else min(255,round(value*255/253))))
    return icon.crop(icon.getchannel("A").getbbox())


def build():
    meta={"cell":CELL,"sheetSize":[1024,1024],"minimumTransparentPadding":PAD,
          "channels":"RGBA, straight alpha, sRGB","sampler":"linear, clamp to edge, no mipmaps",
          "region":"rect = [x,y,width,height] in PNG pixels from top left, excluding padding. UV bounds use texel centres.",
          "uvTL":"[left,top,right,bottom], v increases down.",
          "uvBL":"[left,bottom,right,top], v increases up, for UNPACK_FLIP_Y_WEBGL=true.",
          "webTextures":{},"glyphs":{}}
    css=['''.yy-icon[data-glyph] {
  display:inline-block; width:var(--glyph-size,28px); height:var(--glyph-size,28px);
  inline-size:var(--glyph-size,28px); block-size:var(--glyph-size,28px); flex:none;
  vertical-align:middle; pointer-events:none; background-repeat:no-repeat; background-size:400% 400%;
}''']
    tiles=[]
    for sheet,labels in SHEETS.items():
        src=Image.open(SOURCE/(sheet+"-imagegen.png"))
        assert src.mode=="RGBA" and src.getchannel("A").getextrema()[0]==0
        mask=np.asarray(src.getchannel("A"))>100
        xs,ys=separators(mask,0),separators(mask,1)
        atlas=Image.new("RGBA",(1024,1024))
        filename=sheet+"-atlas.png"
        small=sheet+"-atlas-64.png"
        medium=sheet+"-atlas-128.png"
        meta["webTextures"][filename]={"1x":small,"2x":medium,"4x":filename}
        for i,(name,label) in enumerate(labels):
            r,c=divmod(i,4)
            raw=src.crop((xs[c],ys[r],xs[c+1],ys[r+1]))
            # Boundary test catches a severed item instead of hiding a cut with padding.
            edges=np.asarray(raw.getchannel("A"))>150
            assert max(edges[0].sum(),edges[-1].sum(),edges[:,0].sum(),edges[:,-1].sum())<3,(name,xs,ys)
            icon=remove_specks(raw)
            w,h=icon.size; scale=(CELL-2*PAD)/max(w,h)
            icon=icon.resize((round(w*scale),round(h*scale)),Image.Resampling.LANCZOS)
            tile=Image.new("RGBA",(CELL,CELL))
            tile.alpha_composite(icon,((CELL-icon.width)//2,(CELL-icon.height)//2))
            atlas.alpha_composite(tile,(c*CELL,r*CELL))
            tiles.append((label,tile))
            x,y=c*CELL+PAD,r*CELL+PAD
            edge=CELL-2*PAD
            uv=[(x+.5)/1024,(y+.5)/1024,(x+edge-.5)/1024,(y+edge-.5)/1024]
            meta["glyphs"][name]={"label":label,"texture":filename,"rect":[x,y,edge,edge],
                                  "uvTL":uv,"uvBL":[uv[0],1-uv[3],uv[2],1-uv[1]]}
            css.append(f'.yy-icon[data-glyph="{name}"] {{ background-image:url("{filename}"); '
                       f'background-image:image-set(url("{small}") 1x, url("{medium}") 2x, url("{filename}") 4x); '
                       f'background-position:{c*100/3:.7f}% {r*100/3:.7f}%; }}')
        atlas.save(OUT/filename,optimize=True)
        # Resample coverage and colour together in premultiplied alpha; store straight RGBA in PNG.
        associated=atlas.convert("RGBa")
        for webname,cell_px in [(small,64),(medium,128)]:
            web=Image.new("RGBA",(4*cell_px,4*cell_px))
            for i in range(16):
                r,c=divmod(i,4)
                region=associated.crop((c*CELL,r*CELL,(c+1)*CELL,(r+1)*CELL))
                sprite=region.resize((cell_px,cell_px),Image.Resampling.LANCZOS).convert("RGBA")
                web.paste(sprite,(c*cell_px,r*cell_px))
            web.save(OUT/webname,optimize=True)
    (OUT/"icons.css").write_text("\n".join(css)+"\n",encoding="utf8")
    (OUT/"icons-uv.json").write_text(json.dumps(meta,indent=2,ensure_ascii=False)+"\n",encoding="utf8")
    make_preview(tiles)


def make_preview(tiles):
    # Show both inspection scale and in-game 24px samples together.
    W,H=1280,768
    page=Image.new("RGB",(W,H),"#15262e")
    draw=ImageDraw.Draw(page)
    font=ImageFont.truetype("C:/Windows/Fonts/msyh.ttc",17)
    for i,(label,im) in enumerate(tiles):
        r,c=divmod(i,8)
        x,y=c*160,r*192
        tone="#1c343b" if (r+c)%2==0 else "#213b40"
        draw.rounded_rectangle((x+5,y+5,x+154,y+185),radius=5,fill=tone,outline="#45534d")
        large=im.resize((117,117),Image.Resampling.LANCZOS)
        page.paste(large,(x+21,y+14),large)
        small=im.resize((24,24),Image.Resampling.LANCZOS)
        width=draw.textlength(label,font=font)
        start=x+round((160-width-31)/2)
        page.paste(small,(start,y+143),small)
        draw.text((start+31,y+141),label,font=font,fill="#efdfbc")
    page.save(OUT/"icons-preview.png",optimize=True)


if __name__=="__main__":
    build()

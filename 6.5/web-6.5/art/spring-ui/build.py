"""Render transparent lacquer, brocade and enamel controls for the spring hall."""
from pathlib import Path
import json
import math
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
S = 3
TAU = math.tau
GOLD = ("#4c2b1e", "#956132", "#d39f54", "#f6d587", "#fff1bf")


def rgb(color):
    return np.array(tuple(bytes.fromhex(color.lstrip("#"))), dtype=float)


def bez(a,b,c,d, steps=30):
    return [tuple((1-t)**3*p + 3*t*(1-t)**2*q + 3*t*t*(1-t)*r + t**3*s
                  for p,q,r,s in zip(a,b,c,d)) for t in np.linspace(0,1,steps)]


def path(start,*nodes):
    curve=[start]
    for node in nodes:
        if len(node)==2:
            curve.append(node)
        else:
            curve.extend(bez(curve[-1],node[:2],node[2:4],node[4:])[1:])
    return curve


class Painter:
    def __init__(self,w,h):
        self.w,self.h=w,h
        self.im=Image.new("RGBA",(w*S,h*S))
        self.draw=ImageDraw.Draw(self.im)

    def pts(self,points):
        return [(round(x*S),round(y*S)) for x,y in points]

    def fill(self, points, color):
        self.draw.polygon(self.pts(points),color)

    def line(self, points, color, width):
        self.draw.line(self.pts(points),color,width=max(1,round(width*S)),joint="curve")

    def border(self,points,color,width):
        self.line([*points,points[0]],color,width)

    def ellipse(self,x,y,rx,ry,fill,outline=None,width=1):
        self.draw.ellipse(self.pts([(x-rx,y-ry),(x+rx,y+ry)]),fill,outline,max(1,round(width*S)))

    def circle(self,x,y,r,fill,outline=None,width=1):
        self.ellipse(x,y,r,r,fill,outline,width)

    def clip(self,points):
        m=Image.new("L",self.im.size)
        ImageDraw.Draw(m).polygon(self.pts(points),255)
        return m

    def material(self,points,colors,seed,texture="silk"):
        rng=np.random.default_rng(seed)
        W,H=self.im.size
        yy,xx=np.mgrid[0:H,0:W]/S
        y0,y1=min(y for x,y in points),max(y for x,y in points)
        x0,x1=min(x for x,y in points),max(x for x,y in points)
        v=np.clip((yy-y0)/max(1,y1-y0),0,1)
        u=np.clip((xx-x0)/max(1,x1-x0),0,1)
        t=np.clip(.63*(1-v)+.22*np.cos((u-.18)*3)+.12*np.cos((u+.8*v)*12),0,1)
        if texture=="gold":
            t=np.clip(.41+.37*np.cos(v*11-u*2)+.25*np.cos(u*21+v*3)+.12*np.cos(u*44),0,1)
        elif texture=="wood":
            t=np.clip(t+.13*np.sin(yy*3+np.sin(xx*.08)*1.8)+.055*np.sin(yy*8+.04*xx),0,1)
        lo,hi=map(rgb,colors)
        pixels=lo+(hi-lo)*t[:,:,None]
        grain=rng.normal(0,3.1,(H,W)) + .8*np.sin(yy*6+xx*.4)
        if texture=="silk": grain+=1.6*np.sin((xx+yy)*5)+1.8*np.sin(yy*5.6)
        pixels=np.uint8(np.clip(pixels+grain[:,:,None],0,255))
        self.im.paste(Image.fromarray(pixels),mask=self.clip(points))

    def ring(self,x,y,r,scale=1):
        self.circle(x+.8,y+1.5,r+.7,"#3d241e")
        self.circle(x,y,r,GOLD[2],GOLD[0],1.3*scale)
        self.circle(x-.2,y-.4,r-1.4*scale,None,GOLD[4],1.1*scale)
        self.circle(x,y+.7,r-3.2*scale,None,GOLD[1],1.5*scale)

    def cord(self,points,tone="#a43b35",hi="#f2aa74",width=3):
        self.line([(x+.6,y+1.4) for x,y in points],"#46241f",width+1.1)
        self.line(points,tone,width)
        self.line([(x-.3,y-.55) for x,y in points],hi,max(.7,.28*width))

    def tassel(self,x,y,length,tone,highlight):
        self.ellipse(x,y-1,2,2.5,GOLD[2],GOLD[0],.65)
        self.fill(path((x-1.6,y),(x-2,y+length*.35,x-4,y+length*.8,x-4.8,y+length),
                 (x,y+length-1),(x+2.7,y+length+.5),(x+4,y+length-1),
                 (x+3,y+length*.65,x+2,y+length*.2,x+1.4,y)),tone)
        for q in (-2.2,-.8,.6,2):
            self.line(path((x+.2*q,y+1),(x+.5*q,y+length*.53,x+q,y+length*.7,x+q*1.4,y+length-1)),
                      highlight if q<0 else "#704336",.65)
        self.line([(x-1.7,y+2.8),(x+1.7,y+2.8)],GOLD[3],1.1)

    def gem(self,x,y,r,lo,hi):
        self.ellipse(x+.5,y+1,r+1,r+1,GOLD[0])
        self.circle(x,y,r,GOLD[1],GOLD[3],1)
        self.circle(x,y,r-1.3,lo)
        self.ellipse(x-.8,y-1,r*.71,r*.56,hi)
        self.ellipse(x-r*.22,y-r*.35,r*.30,r*.14,"#f7e9bb")

    def shadow(self,offset=(1.1,2.0),alpha=.55):
        mask=self.im.getchannel("A").filter(ImageFilter.GaussianBlur(S*1.5)).point(lambda a:int(a*alpha))
        sh=Image.new("RGBA",self.im.size)
        sh.paste((25,14,26,255),(int(offset[0]*S),int(offset[1]*S),
                 self.im.width+int(offset[0]*S),self.im.height+int(offset[1]*S)),mask)
        sh.alpha_composite(self.im)
        return sh


def rotated_poly(x,y,r,n,angle=-math.pi/2,aspect=1):
    return [(x+math.cos(angle+i*TAU/n)*r,y+math.sin(angle+i*TAU/n)*r*aspect) for i in range(n)]


def flower(p,x,y,r,petal,center,outline=None):
    for i in range(5):
        a=i*TAU/5-.5
        dx,dy=math.cos(a),math.sin(a)
        wx,wy=-dy*.42,dx*.42
        nodes=path((x,y),(x+r*(dx*.3+wx),y+r*(dy*.3+wy),x+r*(dx*.94+wx),y+r*(dy*.94+wy),x+r*dx,y+r*dy),
                   (x+r*(dx*.95-wx),y+r*(dy*.95-wy),x+r*(dx*.35-wx),y+r*(dy*.35-wy),x,y))
        p.fill(nodes,petal)
        if outline: p.border(nodes,outline,.7)
    p.circle(x,y,r*.16,center)


def season_hardware(p, index):
    """Three different sets of hardware, all outside the live lettering."""
    def mirror(points, side):
        return [(x if side==0 else 435-x, y) for x,y in points]
    def shape(points,side,fill,stroke=None,weight=1):
        m=mirror(points,side);p.fill(m,fill)
        if stroke:p.border(m,stroke,weight)
    def stroke(points,side,color,width):
        p.line(mirror(points,side),color,width)
    for side in (0,1):
        X=lambda x: x if side==0 else 435-x
        if index in (0,1):
            a=np.array([24.,50. if index==0 else 45.])
            b=np.array([67.,13. if index==0 else 11.])
            points=bez(tuple(a),(33,40),(54,16),tuple(b))
            rope="#796652" if index==0 else "#9f342d"
            alt="#d9c7a3" if index==0 else "#e7bb8e"
            w=8 if index==0 else 10
            stroke([(x+.7,y+1.8) for x,y in points],side,"#583c36",w+2.5)
            stroke(points,side,rope,w)
            for k in range(1,28,5):
                s=np.array(points[k]);e=np.array(points[min(29,k+3)])
                d=e-s; n=np.array([-d[1],d[0]])/np.linalg.norm(d)
                verts=[s+n*w*.52,e+n*w*.48+[-2,.5],e-n*w*.49+[2,-.7],s-n*w*.48]
                shape(verts,side,alt)
                stroke([verts[3],verts[0]],side,"#f0d5a8",.8)
        if index==0:
            # Coin ferrule with an actual open, diamond-shaped centre.
            cx,cy=X(31),24
            outer=[(cx+13*math.cos(t),cy+14.5*math.sin(t)) for t in np.linspace(0,TAU,60)]
            inner=[(cx+7.2*math.cos(t),cy+8.5*math.sin(t)) for t in np.linspace(0,TAU,60)]
            p.border([(x+1,y+1.6) for x,y in outer],"#674d3a",5)
            p.border(outer,"#bf8a40",4)
            p.border(inner,"#e4b85e",8.2)
            p.line(outer[26:54],"#ffe4a3",2.4)
            diamond=rotated_poly(cx,cy,5.1,4)
            p.fill(diamond,"#5c483e");p.line(diamond[:3],"#f2cd82",1.3)
            # Ivory silk folded into a zigzag; each fold has its own shaded plane.
            for y in (43,55,67):
                shape([(22,y),(31,y+6),(21,y+15),(12,y+9)],side,"#d9d0bb","#876d5c",1)
                shape([(22,y),(31,y+6),(22,y+9),(14,y+8)],side,"#f6edda")
                stroke([(22,y),(30,y+5)],side,"#fff8df",1.4)
            stroke([(33,80),(42,86),(72,86)],side,"#e2b869",1.4)
        elif index==1:
            # The scarlet binding ends in a small silk lantern at each side.
            knot=path((13,42),(17,37,24,39,29,43),(34,36,38,34,40,36),
                      (40,43,36,50,30,53),(23,52),(18,50))
            shape(knot,side,"#d4ac7b","#8a5a41",1.1)
            stroke(path((15,42),(22,40,25,43,29,48)),side,"#f6d7ae",1.7)
            cx=X(29);p.line([(cx,48),(cx,57)],"#c08c49",2.6)
            p.ellipse(cx,64,11,14,"#783e29",None)
            body=path((20,55),(23,52),(35,52),(38,55),(42,62,41,74,36,80),
                      (23,80),(17,76,16,62,20,55))
            body=mirror(body,side)
            p.material(body,("#ce713f","#ffd089"),78);p.border(body,"#a96638",.9)
            for off in (-6,-2,2,6):
                sx=cx+off
                p.line(path((sx,54),(sx+off*.45,62,sx+off*.45,71,sx,78)),"#df9959",.8)
            p.ellipse(cx,54,8.7,2.8,"#e6b762","#976039",.8)
            p.ellipse(cx,54,5.9,1.2,"#f5d693")
            p.ellipse(cx,79.6,8.8,2.7,"#975539","#bec071",.7)
            p.tassel(cx,83,8,"#a34634","#d28256")
        else:
            # Gilt carp are mirrored as a pair; their scales and fins catch the light.
            fish=path((42,15),(32,10,25,15,23,24),(18,28,13,29,9,32),
                      (15,34,18,36,18,40),(15,49,19,61,26,69),
                      (30,74,33,77,30,82),(26,85,22,85,21,82),
                      (20,88,26,91,31,88),(35,91,38,89,40,86),
                      (34,84,34,81,36,77),(43,69,40,61,36,54),
                      (34,50),(43,52,46,49,48,46),(39,43,36,40,36,36),
                      (40,32,45,26,46,22),(46,18,42,19,40,20))
            m=mirror(fish,side)
            p.fill([(x+.8,y+1.4) for x,y in m],"#7a4d35")
            p.material(m,("#a06330","#f7c26f"),97,"gold")
            p.border(m,"#996438",1.3)
            stroke(path((10,32),(18,30,20,28,23,24),(25,15,31,12,38,14)),side,"#ffe2a0",1.9)
            stroke(path((37,36),(26,41,22,34,23,31)),side,"#a56d3c",1.4)
            for row in range(5):
                for col in range(2 if row%2==0 else 3):
                    x=22+col*4.8+(row%2==0)*2.6;y=42+row*3.7
                    stroke(path((x,y),(x+1,y+3,x+3.4,y+4,x+4.8,y+.7)),side,"#e2aa5e",.85)
            stroke(path((21,39),(17,57,34,64,34,75)),side,"#f6c675",1.5)
            p.gem(X(36),22,3.1,"#452d31","#a67e64")


def plate(style):
    p=Painter(435,100)
    index=["duel","online","practice"].index(style)
    dark,bright=[
        ("#314b7b","#476d9d"),
        ("#af513b","#d47c54"),
        ("#714578","#99628e"),
    ][index]
    ends=[(14,85,410),(15,86,410),(16,85,410)][index]
    a,b,e=ends
    outline=path((34,a),(e-13,a-1),(e+2,a+9),(e+2,b-11),(e-12,b),(35,b),
                 (22,b-10),(22,a+10))
    p.fill([(x+1,y+4) for x,y in outline],"#4b3127")
    p.border([(x+1,y+4) for x,y in outline],"#30202b",2)
    p.material(outline,("#3b2a32","#78503b"),index,"wood")
    p.border(outline,"#5e3e32",1.4)
    p.line(path((40,b+1),(120,b+3,245,b+1,309,b+1),(e-24,b),(e-14,b-4)), "#c39360",1.1)
    face=path((36,a+4),(e-15,a+3),(e-2,a+12),(e-2,b-14),(e-15,b-5),
              (37,b-5),(26,b-13),(26,a+13))
    p.material(face,(dark,bright),45+index)
    p.border(face,"#513422",3.8)
    p.border(face,GOLD[2],2)
    p.line(face[:3],GOLD[3],1.1)
    # Woven damask at the edges fades before the central text area.
    pattern=Painter(p.w,p.h)
    if index==0:
        for row in range(6):
            for col in range(13):
                x=27+col*35+(row%2)*17.5;y=17+row*10
                for r in (6,10,14):
                    curve=[(x+r*math.cos(t),y+r*math.sin(t)*.72) for t in np.linspace(-math.pi,0,25)]
                    pattern.line(curve,"#b9ced5",.8)
    elif index==1:
        for y in range(17,90,17):
            for col in range(23):
                x=20+20*col
                pattern.border([(x,y-7),(x+8,y),(x,y+7),(x-8,y)],"#e3aa78",.8)
                pattern.border([(x,y-3),(x+3,y),(x,y+3),(x-3,y)],"#e3aa78",.7)
    else:
        for j in range(3):
            for n in range(15):
                x=22+n*29+int(j%2)*14;y=24+j*24+4*math.sin(n)
                flower(pattern,x,y,5+(j%2),"#d6bbc9","#efcb92")
                pattern.line(path((x+4,y+5),(x+10,y+4,x+10,y+7,x+14,y+8)),"#c9a4bb",.65)
    yy,xx=np.mgrid[0:p.h*S,0:p.w*S]/S
    intensity=.012+.15*np.clip((abs(xx-215)-88)/80,0,1)**1.5
    mask=np.asarray(pattern.im.getchannel("A"),dtype=float)*intensity*(np.asarray(p.clip(face))/255.)
    p.im.paste(pattern.im,mask=Image.fromarray(np.uint8(mask)))
    # Keep fixtures at the ends and leave the central field quiet for dynamic type.
    ornaments=Painter(p.w,p.h)
    season_hardware(ornaments,index)
    for side in (0,1):
        srcx=0 if not side else p.w-76
        fixture=ornaments.im.crop((srcx*S,0,(srcx+76)*S,p.h*S))
        fixture=fixture.resize((round(76*S*.74),round(p.h*S*.74)),Image.Resampling.LANCZOS)
        dx=10 if not side else p.w-10-fixture.width/S
        p.im.alpha_composite(fixture,(round(dx*S),11*S))
    return p.shadow()


def tag(jade):
    p=Painter(48,72)
    tone=("#39756b","#95bba0") if jade else ("#a35244","#e89b75")
    p.cord(path((24,15),(12,7,20,2,23,3),(28,3,36,8,24,15)),"#955940","#e2b17c",2.5)
    shape=path((9,17),(14,13),(34,13),(39,17),(39,56),(24,67),(9,56))
    p.fill([(x+1,y+1.5) for x,y in shape],"#644632")
    p.material(shape,tone,1,"wood");p.border(shape,GOLD[1],1.4)
    p.border([(13,20),(16,16),(32,16),(35,19),(35,54),(24,61),(13,54)],"#f2d8ae",1)
    p.gem(24,17,2.5,"#67472f","#d3ab78")
    p.line([(17,53),(21,53),(24,57),(27,53),(31,53)],GOLD[3],.85)
    return p.shadow((.5,1))


def counter():
    p=Painter(180,50)
    shape=path((19,10),(160,10),(172,18),(172,33),(159,39),(23,39),(10,31),(9,19))
    p.fill([(x,y+2) for x,y in shape],"#472c2c")
    p.material(shape,("#192532","#455460"),8)
    p.border(shape,GOLD[1],2.2);p.line(shape[:3],GOLD[3],1)
    p.border([(20,13),(157,13),(167,19),(167,30),(158,36),(24,36),(15,30),(15,20)],"#9d8a66",.7)
    for x in (17,163):
        p.fill([(x,20),(x+2.4,24.5),(x,29),(x-2.4,24.5)],GOLD[3])
    return p.shadow()


def badge():
    p=Painter(70,70)
    outer=rotated_poly(35,35,29,8,-math.pi/8)
    p.material(outer,("#876040","#dbc187"),1,"gold");p.border(outer,GOLD[0],1.6)
    p.ring(35,35,24)
    p.circle(35,35,20,"#334d56",GOLD[0],1.4)
    p.circle(35,35,17.3,None,"#728c88",.8)
    for x,y in [(35,8),(35,62),(8,35),(62,35)]:p.gem(x,y,1.9,"#81593a","#e5c382")
    return p.shadow()


def dock():
    p=Painter(84,60)
    body=path((12,17),(18,12),(25,12),(29,9),(56,9),(60,12),(68,12),
              (74,18),(74,45),(66,48),(58,49),(53,53),(30,53),(24,49),(16,48),(10,45))
    p.material(body,("#27313c","#616565"),1);p.border(body,GOLD[1],2)
    inset=[(42+(x-42)*.88,31+(y-31)*.82) for x,y in body]
    p.border(inset,"#c4ac82",.95)
    p.line(body[:9],GOLD[3],1.2)
    for x in (13,71):p.gem(x,32,2,"#92734f","#e3c990")
    return p.shadow()


def build():
    placements={
        "duel":(12,8,870,200), "online":(12,216,870,200), "practice":(12,424,870,200),
        "tag-coral":(12,637,96,144), "tag-jade":(120,637,96,144),
        "counter":(228,637,360,100),"badge":(599,637,140,140),"dock":(751,637,168,120)
    }
    labels=["单人诗场","构筑演武","友人诗会","绛橘签","青玉签","计数条","徽章座","菜单座"]
    sprites=[plate(s) for s in ("duel","online","practice")]+[tag(False),tag(True),counter(),badge(),dock()]
    atlas=Image.new("RGBA",(1024,1024))
    css=['''/* Size the inline axis on a parent or set width on the sprite itself. */
.spring-sprite[data-sprite] {
  display: inline-block; width: var(--spring-width, 100%); height: auto; flex: none;
  box-sizing: border-box; background-image: url("spring-atlas.png"); background-repeat: no-repeat;
}
''']
    meta={"texture":"spring-atlas.png","size":[1024,1024],"alpha":"straight",
          "coord":"Texture rect in pixels from top left; UV extrema lie at first and last texel centers. uvBL assumes UNPACK_FLIP_Y_WEBGL=true.",
          "sampler":"linear / clamp-to-edge, no mip chain","padding":"At least 8 transparent atlas pixels between sprite rectangles.",
          "labelsBaked":False,"sprites":{}}
    preview=Image.new("RGB",(630,475),"#dad4c8")
    draw=ImageDraw.Draw(preview)
    f=ImageFont.truetype("C:/Windows/Fonts/simkai.ttf",22)
    small=ImageFont.truetype("C:/Windows/Fonts/simkai.ttf",15)
    for i,((key,(x,y,w,h)),im,label) in enumerate(zip(placements.items(),sprites,labels)):
        sprite=Image.new("RGBA",(w,h))
        sprite.alpha_composite(im.resize((w-4,h-4),Image.Resampling.LANCZOS),(2,2))
        atlas.alpha_composite(sprite,(x,y))
        uv=[(x+.5)/1024,(y+.5)/1024,(x+w-.5)/1024,(y+h-.5)/1024]
        meta["sprites"][key]={"rect":[x,y,w,h],"uvTL":uv,"uvBL":[uv[0],1-uv[3],uv[2],1-uv[1]]}
        css.append(f'.spring-sprite[data-sprite="{key}"] {{ aspect-ratio:{w}/{h}; background-size:{102400/w:.8f}% {102400/h:.8f}%; background-position:{100*x/(1024-w):.8f}% {100*y/(1024-h):.8f}%; }}')
        if i<3:
            demo=sprite.resize((435,100),Image.Resampling.LANCZOS)
            py=7+i*101
            preview.paste(demo,(15,py),demo)
            draw.text((459,py+39),label,font=f,fill="#3a4244")
        else:
            demo=sprite.resize((int(w*.44),int(h*.44)),Image.Resampling.LANCZOS)
            px=[25,101,164,356,455][i-3]
            py=350+(75-demo.height)//2
            preview.paste(demo,(px,py),demo)
            draw.text((px,435),label,font=small,fill="#3a4244")
    atlas.save(ROOT/"spring-atlas.png",optimize=True)
    preview.save(ROOT/"spring-preview.png",optimize=True)
    (ROOT/"spring.css").write_text("\n".join(css)+"\n",encoding="utf-8")
    (ROOT/"spring-uv.json").write_text(json.dumps(meta,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    build()

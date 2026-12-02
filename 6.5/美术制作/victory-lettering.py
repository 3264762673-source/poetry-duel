"""Original dry-brush lettering for the victory screen. Coordinates are written strokes, in reading order."""
import math, random, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
rng=random.Random(650401)
canvas=Image.new('RGBA',(1040,550));pen=ImageDraw.Draw(canvas)
win=[
 (23,[(95,111),(90,168),(72,246),(43,295),(23,323)]),
 (24,[(86,114),(128,105),(156,98),(149,151),(132,239),(119,284),(97,273)]),
 (14,[(80,169),(107,159),(143,156)]),(15,[(69,213),(95,201),(132,196)]),
 (21,[(225,84),(208,119),(178,155)]),(19,[(199,139),(248,129),(314,112)]),
 (20,[(178,192),(230,182),(298,169)]),(25,[(258,74),(252,118),(236,193),(226,243)]),
 (25,[(143,269),(195,251),(258,235),(327,220)])]
li=[
 (20,[(514,118),(479,142),(440,158),(391,173)]),
 (22,[(367,221),(416,207),(473,187),(517,174)]),
 (26,[(457,147),(450,195),(429,264),(412,341),(397,367)]),
 (24,[(441,204),(414,246),(369,290),(328,321)]),
 (18,[(439,230),(460,235),(484,254),(491,275)]),
 (20,[(548,135),(542,175),(528,225),(523,251)]),
 (29,[(614,76),(610,115),(596,180),(577,257),(553,335),(529,365),(490,333)])]
def curve(points):
 v=np.array(points,float);v=np.vstack([v[0],v,v[-1]]);out=[]
 for i in range(1,len(v)-2):
  a,b,c,d=v[i-1:i+3]
  for t in np.linspace(0,1,16,endpoint=False):
   out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
 return np.array(out+[v[-2]])
def stroke(points,width):
 p=curve(points);u=np.linspace(0,1,len(p));t=np.gradient(p,axis=0);t/=np.maximum(np.linalg.norm(t,axis=1)[:,None],1e-5);n=np.stack([-t[:,1],t[:,0]],axis=1)
 amp=(.73+.32*np.sin(np.pi*u)**.45)*np.minimum(1,(u+.007)*17)*np.minimum(1,(1-u+.012)*6.2)
 amp*=np.array([rng.uniform(.93,1.06) for _ in p])
 loc=lambda arr:[(round(x*1.56+26),round((y-55)*1.55+20)) for x,y in arr]
 left=p+n*(width*amp)[:,None]*.69;right=p-n*(width*amp)[:,None]*.67
 pen.polygon(loc(np.vstack([left,right[::-1]])),fill=(248,234,197,255))
 for j in range(int(width*1.45)):
  begin=rng.randrange(0,len(p)-6);end=min(len(p),begin+rng.randrange(5,30))
  f=rng.uniform(-.73,.74);fiber=p[begin:end]+n[begin:end]*(f*width*amp[begin:end,None])
  pen.line(loc(fiber),fill=(245,224,181,rng.choice([0,28,80,140,200])),width=rng.choice([1,1,2]))
for w,pts in win+li:stroke(pts,w)
box=canvas.getbbox();canvas=canvas.crop(box);canvas.thumbnail((980,500),Image.Resampling.LANCZOS)
canvas.save(Path(sys.argv[1]))

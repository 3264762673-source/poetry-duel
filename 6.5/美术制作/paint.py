"""Build the ink-painting edition locally with ComfyUI and an existing transparent portrait set."""
import argparse, copy, io, json, time, urllib.request, urllib.parse, uuid
from pathlib import Path
from PIL import Image, ImageOps, ImageFilter, ImageDraw
import numpy as np

parser=argparse.ArgumentParser()
for name in ('source','out','work'):parser.add_argument('--'+name,required=True,type=Path)
parser.add_argument('--url',default='http://127.0.0.1:8197')
args=parser.parse_args()
args.work.mkdir(parents=True,exist_ok=True)
basis=json.loads(Path(__file__).with_name('anima-base.json').read_text(encoding='utf-8-sig'))
identity={
 'li-bai':('Li Bai, charismatic adventurous poet, warm mischievous intelligent eyes, wine-cup or sword','jaunty jade swordsman|composed indigo court scholar|ecstatic moonlit wanderer|spring banquet finery'),
 'du-fu':('Du Fu, courageous and upright, strong brows and steadfast gaze, heroic posture','young mounted traveller in fur|mature exile in russet cloak|older grey-haired thatched-cottage sage|spring court attire'),
 'wang-wei':('Wang Wei, serene and observant painter-poet, contemplative quiet eyes','youthful graceful musician|elegant court poet|mature solitary mountain hermit|spring ceremonial robe'),
 'bai-ju-yi':('Bai Juyi, humane, kind and perceptive, honest eyes and easy smile','warmhearted young scholar|dignified local magistrate|gentle elder poet|spring ceremonial robe'),
 'jia-dao':('Jia Dao, intense determined monk-poet, spare physique, distinctive austere silhouette','young mendicant|solitary wandering poet|weathered elder ascetic|spring ceremonial robe'),
 'gao-shi':('Gao Shi, alert frontier poet and veteran commander, rugged resolute face','young windblown wanderer|frontier soldier-poet|older composed commander|spring ceremonial robe')
}
style=('Original Chinese hand-drawn 2D animation character design sheet, redraw existing poses and faces in confident flowing calligraphy ink linework. '
 'Elegant expressive faces with subtle angled noses, varied eyebrows, clear eyes, warm translucent rose skin, soft pearl watercolor shadow under the chin. '
 'Bold tapering near-black ink gestures in hair and outer robe, lapis reflected shadows, selective cinnabar accents, pale celadon wash, folded cloth simplified into flat gouache color shapes, '
 'antique rice paper grain in colored areas. Tang Chinese period costume. Same male on left full figure and right head study, preserve both original presentations. Flat uninterrupted neutral light gray ground, no environment. ')
negative='photoreal, 3d, glossy plastic, overly detailed brocade, busy scenery, black background, words, seal, typography, logo, mock interface, extra person, duplicate limbs'
def req(endpoint,payload=None):
 data=None if payload is None else json.dumps(payload).encode()
 r=urllib.request.Request(args.url+endpoint,data,headers={'Content-Type':'application/json'})
 with urllib.request.urlopen(r,timeout=60) as resp:return json.load(resp)
def upload(image,filename):
 mem=io.BytesIO();image.save(mem,'PNG');boundary='poetry'+uuid.uuid4().hex
 data=(f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="{filename}"\r\nContent-Type: image/png\r\n\r\n').encode()+mem.getvalue()+f'\r\n--{boundary}--\r\n'.encode()
 r=urllib.request.Request(args.url+'/upload/image',data,headers={'Content-Type':'multipart/form-data; boundary='+boundary})
 with urllib.request.urlopen(r,timeout=60) as res:return json.load(res)['name']
def fit(img,box):
 x,y,w,h=box
 scaled=ImageOps.contain(img,(w,h),Image.Resampling.LANCZOS)
 return scaled,(x+(w-scaled.width)//2,y+(h-scaled.height)//2)
def guide(name):
 canvas=Image.new('RGB',(864,768),'#e6e5db');rects=[]
 for suffix,box in [('',(10,8,414,752)),('-face',(438,150,416,416))]:
  img=Image.open(args.source/(name+suffix+'.webp')).convert('RGBA')
  scaled,pos=fit(img,box);canvas.paste(scaled,pos,scaled.getchannel('A'))
  rects.append((suffix,(*pos,pos[0]+scaled.width,pos[1]+scaled.height),img))
 return canvas,rects

def body_envelope(alpha):
 """Keep the largest connected silhouette on a coarse mask, including nearby wisps."""
 mask=alpha.resize((alpha.width//4,alpha.height//4)).point(lambda v:255 if v>64 else 0)
 mask=mask.filter(ImageFilter.MaxFilter(5))
 remaining=np.pad(np.asarray(mask)>0,1)
 height,width=remaining.shape
 flat=remaining.ravel()
 largest=[]
 for first in np.flatnonzero(flat):
  if not flat[first]:continue
  stack=[int(first)];component=[];flat[first]=False
  while stack:
   point=stack.pop()
   component.append(point)
   for neighbor in (point-1,point+1,point-width,point+width):
    if flat[neighbor]:
     flat[neighbor]=False
     stack.append(neighbor)
  if len(component)>len(largest):largest=component
 result=np.zeros(height*width,dtype=np.uint8)
 result[largest]=255
 envelope=Image.fromarray(result.reshape(height,width)[1:-1,1:-1]).resize(alpha.size,Image.Resampling.NEAREST)
 return Image.fromarray(np.minimum(np.asarray(alpha),np.asarray(envelope)))

def finish(generated,rects,name):
 for suffix,box,original in rects:
  region=(0,0,426,768) if not suffix else box
  paint=generated.crop(region).convert('RGB')
  pixels=np.asarray(paint).astype(np.float32)
  # Flood the paper from outside the new contour; keep pale fabric enclosed by ink.
  paper=np.median(np.asarray(generated.crop((0,0,864,7))).reshape(-1,3),axis=0)
  distance=np.max(np.abs(pixels-paper),axis=2)
  flood=ImageOps.expand(Image.fromarray(np.uint8(distance>20)*255),1,fill=0)
  ImageDraw.floodfill(flood,(0,0),128)
  inside=np.asarray(flood)[1:-1,1:-1]!=128
  alpha=Image.fromarray(np.uint8(inside)*255).filter(ImageFilter.GaussianBlur(.45))
  if not suffix:
   # Discard isolated palette swatches while keeping nearby hair wisps and tassels.
   alpha=body_envelope(alpha)
  # Reinforce brush edges and blue-grey shadow without changing the silhouette.
  arr=np.asarray(paint).astype(np.float32)/255
  l=arr@np.array([.24,.58,.18],dtype=np.float32)
  arr+=np.maximum(0,.50-l)[:,:,None]*np.array([-.045,.018,.075])
  paint=Image.fromarray(np.uint8(np.clip(arr*255,0,255)))
  dark=paint.filter(ImageFilter.MinFilter(3))
  paint=Image.blend(paint,dark,.14)
  paint.putalpha(alpha)
  if not suffix:
   bounds=alpha.getbbox()
   if bounds:paint=ImageOps.expand(paint.crop(bounds),8,fill=(0,0,0,0))
   paint=paint.resize((round(paint.width*original.height/paint.height),original.height),Image.Resampling.LANCZOS)
  else:paint=paint.resize(original.size,Image.Resampling.LANCZOS)
  paint.save(args.out/'poet-forms'/(name+suffix+'.webp'),'WEBP',quality=92,method=4)
def graph(name,seed,guide_name=None):
 g=copy.deepcopy(basis); sampler=g['7']['inputs'];sampler.update(seed=seed,steps=16,cfg=4.4,denoise=.47 if guide_name else 1.0)
 if guide_name:
  poet,variant=name.rsplit('-',1)
  who,forms=identity[poet];v=3 if variant=='spring' else int(variant)-1
  g['4']['inputs']['text']=style+who+', '+forms.split('|')[v]
  g['10']={'class_type':'LoadImage','inputs':{'image':guide_name}}
  g['11']={'class_type':'VAEEncode','inputs':{'pixels':['10',0],'vae':['3',0]}}
  sampler['latent_image']=['11',0];del g['6']
 else:
  g['4']['inputs']['text']='Original Chinese Tang dynasty lacquer crafts, a completely flat hand painted panoramic material texture filling the canvas edge to edge, fine broken gold river currents and pale celadon overlapping fog banks and soft mineral blue mountain ridgelines on deep indigo silk, restrained sparse middle, motifs concentrated at sides, dramatic gestural dry brush, dark navy black tonal values, misty lapis and malachite, exquisite ink wash, top down orthographic continuous texture only, subtle paper grain. No objects placed upon the surface.'
  g['6']['inputs'].update(width=1024,height=512);sampler.update(steps=25)
 g['5']['inputs']['text']=negative if guide_name else 'letters, words, seals, frame, interface, playing cards, people, perspective, tabletop photograph, harsh symmetry'
 g['9']['inputs']['filename_prefix']='Poetry65_Ink/'+name
 return g
def main():
 (args.out/'poet-forms').mkdir(parents=True,exist_ok=True);(args.out/'ink-table').mkdir(exist_ok=True)
 jobs={}
 for i,name in enumerate(['lake-lacquer']+[p+'-'+v for p in identity for v in ['1','2','3','spring']]):
  cache=args.work/(name+'.png')
  if cache.is_file():continue
  imgname=upload(guide(name)[0],name+'-ink-guide.png') if name!='lake-lacquer' else None
  g=graph(name,653200+i,imgname);jobs[name]=req('/prompt',{'prompt':g})['prompt_id']
 if jobs:
  ledger=args.work/'jobs.json'
  earlier=json.loads(ledger.read_text()) if ledger.exists() else {}
  ledger.write_text(json.dumps({**earlier,**jobs},indent=2))
 for name in ['lake-lacquer']+[p+'-'+v for p in identity for v in ['1','2','3','spring']]:
  cache=args.work/(name+'.png')
  if not cache.exists():
   job=jobs[name]
   while True:
    hist=req('/history/'+job).get(job,{})
    if hist.get('outputs',{}).get('9'):break
    if hist.get('status',{}).get('status_str')=='error':raise RuntimeError(str(hist['status'])[-1400:])
    time.sleep(3)
   details=hist['outputs']['9']['images'][0]
   with urllib.request.urlopen(args.url+'/view?'+urllib.parse.urlencode(details),timeout=60) as res:cache.write_bytes(res.read())
  generated=Image.open(cache)
  if name=='lake-lacquer':generated.save(args.out/'ink-table/lake-lacquer.webp',quality=92)
  else:finish(generated,guide(name)[1],name)
  print(name,flush=True)
if __name__=='__main__':main()

"""Render the illustrated mode menu and all eighteen character studies on a local ComfyUI server."""
import argparse
import copy
import io
import json
import time
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from PIL import Image, ImageOps, ImageFilter

POETS = {
    'li-bai': ('charismatic Li Bai', 'teal, pale ivory, restrained crimson', 'the moon across a mountain river', ['carefree young swordsman, lively dark eyes and tied high hair', 'composed imperial court scholar in indigo and court cap', 'rapturous wanderer drinking beneath the moon']),
    'du-fu': ('steadfast Du Fu', 'russet, mineral grey, pale gold', 'a windswept distant Chinese city wall', ['upright heroic young traveller, bold brow, straight shoulders', 'resilient mature exile, firm jaw, quiet determination', 'silver-haired sage, brave piercing gaze, dignified weathered face']),
    'wang-wei': ('contemplative Wang Wei', 'malachite, slate blue, warm silk', 'mist moving between pine trees', ['sensitive young musician in light elegant robes', 'thoughtful middle-aged court poet in ink-blue silk', 'older observant mountain hermit with ochre sleeves']),
    'bai-ju-yi': ('warm-hearted Bai Juyi', 'honey amber, faded jade, apricot', 'a riverbank after the rain', ['sincere young scholar with warm open eyes', 'compassionate magistrate holding a pipa', 'gentle smiling elder with leisure robe']),
    'jia-dao': ('ascetic Jia Dao', 'taupe, iron violet, pine green', 'an old temple gate on a secluded mountain path', ['shaven monk in undyed robes', 'intensely thoughtful travelling poet', 'austere older scholar with folded scroll']),
    'gao-shi': ('resolute Gao Shi', 'cinnabar, dark iron, muted indigo', 'distant frontier hills and clouds of dust', ['spirited frontier wanderer with windblown scarf', 'veteran border commander in layered armor', 'stern silver-templed military governor in court dress']),
}
SCENES = {
    'quick': 'A low Tang Chinese lacquered table in a lake pavilion, an open cream poem scroll lit by sunset across its gold edge, three poem slips, turquoise lacquer cup; a vermilion pillar and mountains in the distance. Eye-level close composition, foreground objects large and beautifully drawn, cool blue hour shadows and hot amber light.',
    'build': 'Foreground still life of lapis and celadon lacquer scroll box, tightly rolled poetry manuscript, dark brush resting diagonally on a bronze rack, ivory silk, quiet scholar studio, strong recognizable silhouette, close-up.',
    'friend': 'Two contrasting elegant glazed wine cups facing one another across a polished table beside the river, willow shadows, translucent turquoise glazes and gold afternoon reflections, close-up original Tang still life.',
    'boon': 'Crimson vermilion lacquer divination tube filled with long slim ivory poem-lots with small red tips, one loose bamboo slip resting across folded indigo brocade. Moonlight touches gold rim, warm red and dark jade palette, close-up.',
}
PAINT = ('A finished original premium Chinese animated historical character key visual. Precise expressive ink linework, angular tapering brush, restrained watercolor washes and careful cel shading. '
         'Hand-painted eyelids and iris highlights, warm translucent skin, intentional cloth folds and crisp silhouette. Single adult male, intimate shoulders-up character portrait, one clearly defined expressive face, one figure only, vivid irises and tapered inky hair, beautiful reflected rim light. '
         'Character dominates the center, atmospheric scenery behind him soft and lower contrast. Uninterrupted borderless illustration, no lettering. Preserve the guide face, age, pose, attire and hair color. ')
NEGATIVE = 'text, letters, typography, calligraphy characters, logos, signature, watermark, interface, borders, labels, modern costume, glossy plastic, photorealism, repeated figure, panels, multiple heads, out of frame face, crossed eyes, deformed hands'

def request(url, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    with urllib.request.urlopen(urllib.request.Request(url,data,{'Content-Type':'application/json'}),timeout=60) as response:
        return json.load(response)

def upload(url, image, name):
    stream=io.BytesIO()
    image.save(stream,'PNG')
    boundary=uuid.uuid4().hex
    data=(f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="{name}.png"\r\nContent-Type: image/png\r\n\r\n').encode()+stream.getvalue()+f'\r\n--{boundary}--\r\n'.encode()
    req=urllib.request.Request(url+'/upload/image',data,{'Content-Type':'multipart/form-data; boundary='+boundary})
    with urllib.request.urlopen(req,timeout=60) as response:return json.load(response)['name']

def portrait_guide(path, landscape, close):
    size=(640,832)
    ground=ImageOps.fit(landscape,size,centering=(.64,.45)).filter(ImageFilter.GaussianBlur(10))
    ground=Image.blend(ground,Image.new('RGB',size,'#667d79'),.47)
    if close:
        figure=Image.open(path.with_name(path.stem+'-face.webp')).convert('RGBA')
        height=round(figure.height*size[0]/figure.width)
        figure=figure.resize((size[0],height),Image.Resampling.LANCZOS)
    else:
        figure=Image.open(path).convert('RGBA')
        figure=figure.crop((0,0,figure.width,round(figure.height*.57)))
        factor=min(608/figure.width,805/figure.height)
        figure=figure.resize((round(figure.width*factor),round(figure.height*factor)),Image.Resampling.LANCZOS)
    ground.paste(figure,((640-figure.width)//2,832-figure.height),figure)
    return ground

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url',default='http://127.0.0.1:8197')
    parser.add_argument('--web',type=Path,required=True)
    parser.add_argument('--cache',type=Path,required=True)
    parser.add_argument('--portraits-only',action='store_true')
    parser.add_argument('--medium-shot',action='store_true')
    parser.add_argument('--out',type=Path)
    args=parser.parse_args()
    base=json.loads(Path(__file__).with_name('anima-base.json').read_text(encoding='utf-8-sig'))
    dest=args.out or args.web/'art'/'folio-edition'
    dest.mkdir(exist_ok=True,parents=True);args.cache.mkdir(exist_ok=True,parents=True)
    lake=Image.open(args.web/'art/ink-table/lake-lacquer.webp').convert('RGB')
    specs=[('mode-'+key,'Hand painted Chinese Tang dynasty game environment illustration, original elegant gongbi linework, strong shapes, luminous ink and mineral pigment on textured silk. '+value,None) for key,value in SCENES.items()]
    for slug,(person,palette,setting,forms) in POETS.items():
        for n,form in enumerate(forms,1):
            key=f'{slug}-{n}'
            specs.append((key,PAINT+f'{person}, {form}. Palette: {palette}. Background: {setting}.',args.web/'art/poet-forms'/(key+'.webp')))
    ledger=args.cache/'queue.json'
    jobs=json.loads(ledger.read_text()) if ledger.exists() else {}
    for index,(name,prompt,source) in enumerate(specs):
        if args.portraits_only and not source:continue
        if not (args.cache/(name+'.png')).exists() and name not in jobs:
            g=copy.deepcopy(base);g['4']['inputs']['text']=prompt;g['5']['inputs']['text']=NEGATIVE
            sampler=g['7']['inputs'];sampler.update(seed=6512410+index,cfg=4.6,steps=17 if source else 23,denoise=.48 if source else 1.0)
            if source:
                filename=upload(args.url,portrait_guide(source,lake,not args.medium_shot),'folio65-'+name)
                g['10']={'class_type':'LoadImage','inputs':{'image':filename}}
                g['11']={'class_type':'VAEEncode','inputs':{'pixels':['10',0],'vae':['3',0]}}
                sampler['latent_image']=['11',0];del g['6']
            else:g['6']['inputs'].update(width=896,height=448)
            g['9']['inputs']['filename_prefix']='Poetry65_Folio/'+name
            jobs[name]=request(args.url+'/prompt',{'prompt':g})['prompt_id']
            ledger.write_text(json.dumps(jobs,indent=2))
    for name,_,source in specs:
        if args.portraits_only and not source:continue
        raw=args.cache/(name+'.png')
        if not raw.exists():
            while True:
                job=request(args.url+'/history/'+jobs[name]).get(jobs[name],{})
                if job.get('outputs',{}).get('9'):break
                if job.get('status',{}).get('status_str')=='error':raise RuntimeError(str(job['status'])[-1600:])
                time.sleep(2)
            ref=job['outputs']['9']['images'][0]
            with urllib.request.urlopen(args.url+'/view?'+urllib.parse.urlencode(ref),timeout=60) as r:raw.write_bytes(r.read())
        image=Image.open(raw).convert('RGB')
        image.save(dest/(name+'.webp'),quality=91,method=5)
        if source:
            # Retain the eyes and collar when the image appears in a narrow seat badge.
            avatars=dest/'avatars'
            avatars.mkdir(exist_ok=True)
            face=image.crop((104,316,536,748)).resize((256,256),Image.Resampling.LANCZOS)
            face.save(avatars/(name+'.webp'),quality=90,method=5)
        print(name,image.size,flush=True)

if __name__=='__main__':main()

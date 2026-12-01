"""Generate the two material studies on the project's local ComfyUI Anima instance."""
import copy
import json
from pathlib import Path
import time
import urllib.parse
import urllib.request

HERE = Path(__file__).resolve().parent
BASE = json.loads((HERE.parents[1]/"source/changan-court-comfy-api.json").read_text(encoding="utf-8-sig"))
URL = "http://127.0.0.1:8197"
PALETTES = {
    "poetry": "moon jade medallion; crossed sword and bronze brush; ceremonial black-and-gold Tang scholar cap; fan of illustrated playing cards; pair of interlocking jade rings; open bound book; brush and ink stone; rolled bamboo manuscript; angular bright gold crystal; green leafy jade sprig; azure droplet; bold vermilion flame; ochre mountain talisman; red decorative playing card back; open scroll with red knotted ribbon; vermilion Chinese palace gate with tiled roof",
    "tools": "a command brush dipping into a jade command token; red cinnabar square stone official stamp; two thick curved bronze arrows in opposite directions; golden musical note with red tassel; musical note struck out by red diagonal; four outward pointing golden corners; bronze eight toothed gear inset with turquoise; stack of Chinese cash coins with square holes; a black jade ink cake in blue stone ink well; red fabric awning market stall; Tang court silk robe; lidded brocade storage chest; five pointed gold favorite star; flared bronze filter funnel; single left-pointing brass chevron; single right-pointing brass chevron",
}


def get_json(endpoint, data=None):
    req=urllib.request.Request(URL+endpoint,data=None if data is None else json.dumps(data).encode(),
                              headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req,timeout=30) as resp:
        return json.load(resp)


def main():
    jobs={}
    for i,(group,items) in enumerate(PALETTES.items()):
        workflow=copy.deepcopy(BASE)
        workflow["4"]["inputs"]["text"]=(
            "Best quality game inventory item icon drawing, a square contact sheet with a precise 4 by 4 array of sixteen separate colored objects floating on plain pure white, no labels. "
            "The icon silhouettes are broad, chunky, clear in miniature. High quality cel shaded original illustration, rich color, dark brown ink contour, gleaming gilded rims, smooth enamel, deep ink blue, cinnabar lacquer, bronze and celadon. Traditional Chinese Tang dynasty game setting. "
            "One centered object in each equally sized square cell, equal spacing with wide margins. Reading left to right from the top: "+items+"."
        )
        workflow["5"]["inputs"]["text"]="text, characters, writing, labels, watermark, people, photorealistic, soft fuzzy edges, blur, gradient wallpaper, group scene, horizontal composition, cropped objects, checkerboard, border, shared shadow, connected icons"
        workflow["6"]["inputs"].update(width=1024,height=1024,batch_size=1)
        workflow["7"]["inputs"].update(seed=640445241+i,steps=28,cfg=4.6)
        workflow["9"]["inputs"]["filename_prefix"]="yueyan-icon-study-"+group
        (HERE/(group+"-comfy-api.json")).write_text(json.dumps(workflow,indent=2),encoding="utf8")
        result=get_json("/prompt",{"prompt":workflow,"client_id":"tang-ui-icons"})
        jobs[group]=result["prompt_id"]
        print("queued",group,jobs[group],flush=True)
    while jobs:
        for group,job in list(jobs.items()):
            data=get_json("/history/"+job).get(job)
            if not data: continue
            if data["status"]["status_str"]!="success": raise RuntimeError(str(data["status"]))
            file=data["outputs"]["9"]["images"][0]
            query=urllib.parse.urlencode({k:file.get(k,"") for k in ("filename","subfolder","type")})
            with urllib.request.urlopen(URL+"/view?"+query,timeout=30) as resp:
                (HERE/(group+"-comfy.png")).write_bytes(resp.read())
            (HERE/(group+"-comfy-result.json")).write_text(json.dumps({"id":job,"file":file,"status":data["status"]["status_str"]},indent=2),encoding="utf8")
            print("ready",group,flush=True)
            del jobs[group]
        if jobs: time.sleep(3)


if __name__=="__main__":
    main()

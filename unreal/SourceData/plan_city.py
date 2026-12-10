"""Reproducible urban plan projected from the civic Atlas, no inhabitant schedules."""
import json
from itertools import combinations
from pathlib import Path
import sys

CENTRES = {"AGORA": (0,0), "HALLES":(-12200,0), "RIVES":(13200,0),
           "CAMPUS":(0,11600), "JARDINS":(0,-11400)}
STYLE = {
    "municipal":"city-hall", "prefecture":"prefecture", "assembly":"civic",
    "justice":"civic", "post":"post", "library":"library", "arts":"cinema",
    "heritage":"museum", "press":"shop", "education":"school", "academy":"civic",
    "economy":"market", "cafe":"cafe", "families":"civic", "sport":"sports","gare":"station",
    "knowledge":"workshop", "professions":"workshop", "solidarity":"clinic", "clubs":"sports",
}
YROAD = (-8500, -3150, 3500, 8400)
ROAD_SCHEMA = [
    dict(id="civique", center=[-3300,-3150], size=[22200,850], material="pave"),
    dict(id="boulevard-nord", center=[0,8400], size=[14800,760], material="road"),
    dict(id="axe-campus", center=[-6700,5650], size=[760,15700], material="road"),
    dict(id="axe-jardins", center=[-6650,-8500], size=[760,12600], material="road"),
    dict(id="rue-halles", center=[-12200,-3150], size=[12000,760], material="road"),
    dict(id="rives-nord", center=[13700,3500], size=[10800,760], material="road"),
    dict(id="rives-sud", center=[13700,-8500], size=[10800,760], material="road"),
    dict(id="promenade-rives", center=[8250,-1200], size=[740,16000], material="pave"),
]
# Positive Y is the rear: entrances face the street side (-Y).
SLOTS = {
 "AGORA":[(-4400,1390),(-1550,1390),(1550,1390),(4400,1390),(-4400,-1050),(-1550,-1050),(1550,-1050),(4400,-1050)],
 "HALLES":[(-4200,1600),(-1550,1600),(1550,1600),(4200,1600),(-4200,-950),(-1550,-950),(1550,-950),(4200,-950)],
 "RIVES":[(-3500,1550),(-1000,1550),(1600,1550),(4100,1550),(-3500,-1050),(-1000,-1050),(1600,-1050),(4100,-1050)],
 "CAMPUS":[(-4200,1750),(-1500,1750),(1500,1750),(4200,1750),(-4200,-930),(-1500,-930),(1500,-930),(4200,-930)],
 "JARDINS":[(-4300,1150),(-1500,1150),(1500,1150),(4300,1150),(-4300,-1900),(-1500,-1900),(1500,-1900),(4300,-1900),(-7250,-4400)],
}
SIZE={
 "city-hall": (2600,1550), "sports":(2250,1350), "station":(1800,1020), "market":(2000,1100),
 "school":(2180,1350), "library":(1650,1200), "cinema":(1650,1200),"museum":(1690,1250),
 "civic":(1650,1150), "clinic":(1650,1000), "prefecture":(1750,1100), "workshop":(1590,1100),
 "shop":(1400,990), "cafe":(1400,980), "post":(1450,980), "home":(1200,1100),
 "pavilion":(1380,980),
}

def plan(atlas):
    assert atlas["revision"]==5
    sites=[]; districts=[]; green=[]
    for district in atlas["districts"]:
        d=district["id"]
        cx,cy=CENTRES[d]
        districts.append(dict(id=d,label=district["name"],center=[cx,cy],neighbors=district["neighbors"]))
        inst=list(district["institutions"])
        if d=="AGORA":
            inst.sort(key=lambda i:(i["key"]!="municipal",i["issue"]))
        lots=iter(SLOTS[d])
        def plot(key,name,style,pos,issue=None):
            x,y=pos
            w,h=SIZE[style]
            sites.append(dict(id=key,label=name,district=d,kind=style,center=[cx+x,cy+y],
                  size=[w,h], entrance=[cx+x,cy+y-h/2,0],issue=issue))
        for inst_entry in inst:
            k=inst_entry["key"]
            pos=(0,4200) if k=="municipal" else next(lots)
            plot(k,inst_entry["title"],STYLE.get(k,"pavilion"),pos,inst_entry["issue"])
        for s in atlas["services"]:
            if s["district_id"]!=d: continue
            sid=s["id"].lower().replace("_","-")
            co={
                "poste":"post","cafe-cantine":"cafe","eau-energie":"municipal","secours":"municipal",
                "entretien":"services","langues":"education","savoirs":"knowledge",
            }.get(sid)
            if co:
                site=next(x for x in sites if x["id"]==co)
                site.setdefault("services",[]).append(dict(id=sid,label=s["name"],issue=s["issue"]))
            else:
                plot(sid,s["name"],STYLE.get(sid,"clinic"),next(lots),s["issue"])
        if d=="HALLES":
            for k,n in [("boulangerie","Boulangerie"),("epicerie","Épicerie"),("primeur","Primeur")]:
                plot(k,n,"shop",next(lots))
        if district["residential"]:
            for index in range(1,3):
                plot(f"home-{d.lower()}-{index}",f"Maison {index} · {district['name']}",
                     "home",next(lots))
        zone={
            "AGORA":("parvis","Place de l’Hôtel de ville",(0,2730),(5500,1370),"square"),
            "HALLES":("cour-artisans","Cour des artisans",(0,3830),(5450,2250),"square"),
            "RIVES":("jardin-lectures","Jardin des lectures",(800,5720),(6200,3050),"park"),
            "CAMPUS":("jardin-sciences","Jardin des sciences",(0,4100),(5600,2100),"park"),
            "JARDINS":("parc-rencontres","Parc des rencontres",(0,-4740),(7840,3110),"park"),
        }[d]
        gid,n,(x,y),sz,kind=zone
        green.append(dict(id=gid,label=n,district=d,kind=kind,center=[cx+x,cy+y],size=list(sz)))
    return dict(schema_version=1,atlas_revision=5,map="/Game/VilleJeannette",unit="centimeter",
        terrain=dict(center=[0,0],size=[42000,38000]),
        river=dict(center_x=6510,width=1620,bridges=[
            dict(id="pont-des-arts",center=[6510,3500],size=[2050,920]),
            dict(id="pont-des-jardins",center=[6510,-8500],size=[2050,920]),
        ]),
        districts=districts,roads=ROAD_SCHEMA,buildings=sites,greens=green)

def verify(p):
    assert p["unit"]=="centimeter"
    assert len(p["districts"])==5 and len(p["river"]["bridges"])==2
    assert len({b["id"] for b in p["buildings"]})==len(p["buildings"])
    assert len([b for b in p["buildings"] if b["issue"]])==26  # 23 plus three standalone services.
    assert sum(len(b.get("services",[])) for b in p["buildings"])==7
    assert len([b for b in p["buildings"] if b["kind"]=="home"])==6
    half=[s/2 for s in p["terrain"]["size"]]
    for b in [*p["buildings"],*p["greens"]]:
        assert all(abs(q)+w/2<=m for q,w,m in zip(b["center"],b["size"],half)),b["id"]
    for a,b in combinations(p["buildings"],2):
        assert not all(abs(x-y)<(w+z)/2 for x,y,w,z in zip(a["center"],b["center"],a["size"],b["size"])), (a["id"],b["id"])
    x=p["river"]["center_x"]; dx=p["river"]["width"]/2
    assert all(abs(b["center"][0]-x)>b["size"][0]/2+dx for b in p["buildings"])
    assert any(b["id"]=="municipal" and b["issue"]==21 for b in p["buildings"])
    assert any(b["id"]=="families" and b["issue"]==12 for b in p["buildings"])
    assert {g["kind"] for g in p["greens"]}=={"square","park"}

if __name__=="__main__":
    atlas,output=map(Path,sys.argv[1:])
    v=plan(json.loads(atlas.read_text(encoding="utf-8")))
    verify(v)
    output.write_text(json.dumps(v,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(len(v["districts"]),len(v["buildings"]),len(v["greens"]),len(v["river"]["bridges"]))

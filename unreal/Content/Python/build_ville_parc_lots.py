from pathlib import Path
import math
import json
import sys
import time
import unreal
sys.path.insert(0,str(Path(__file__).parent))
import build_ville_jeannette as city

ROOT=Path(unreal.Paths.get_project_file_path()).parent
BASE="/Game/VilleJeannette"
LEVEL="/Game/VilleJeannetteV2"
plan=json.loads((ROOT/"SourceData"/"ville-jeannette-lots-v2.json").read_bytes())
atlas=json.loads((ROOT/"SourceData"/"ville-jeannette.json").read_bytes())
if ROOT.name!="VilleJeannette" or plan["map"]!=LEVEL or atlas["atlas_revision"]!=5:
    raise RuntimeError("Only dedicated VilleJeannette V2 project is eligible.")
if city.ea.does_asset_exist(LEVEL):
    if not city.lev.load_level(LEVEL): raise RuntimeError("Cannot open existing V2.")
    if any("CIV_PARK_V2" in [str(t) for t in a.tags] for a in city.ed.get_all_level_actors()):
        raise RuntimeError("Preserve already generated V2.")
elif not city.lev.new_level_from_template(LEVEL,BASE):
    raise RuntimeError("Unable to duplicate the pristine V1 city.")
ed=city.ed; lev=city.lev; ue=city.ue; ea=city.ea
W=ue.get_editor_world()
if not W or W.get_path_name().split(".")[0]!=LEVEL:
    raise RuntimeError("Not editing the V2 map.")
tag=lambda a:set(str(t) for t in a.tags)
a=ed.get_all_level_actors()
homes=[b for b in atlas["buildings"] if b["kind"]=="home"]
if [b["id"] for b in homes[:5]]!=plan["initial_homes"] or homes[-1]["id"]!=plan["plots"][0]["id"]:
    raise RuntimeError("Undeclared atlas housing change.")
baseline=[b["id"] for b in homes if any("CIV_LOCATION_"+b["id"] in tag(q) for q in a)]
if len(baseline)!=6 or any(any(t.startswith("CIV_LOT_") for t in tag(q)) for q in a):
    raise RuntimeError("V2 baseline is not the expected six-house shell.")
unreal.log("CIV_V2_RED: V1 has six houses and no mapped lots or equipped park.")
old=homes[-1]
label=old["label"]
old_parts=[q for q in a if q.get_actor_label()==label or q.get_actor_label().startswith(label+" - ")]
if not (3<=len(old_parts)<=7):
    raise RuntimeError(f"Unexpected shell component count for the sixth home: {len(old_parts)}")

V=unreal.Vector; R=unreal.Rotator
px,py,_=plan["park"]["center"]
park_f="Ville/Jardins/Parc des rencontres"
lots_f="Ville/Jardins/Parcelles"
city.colors.update({
    "park_hedge":(.07,.24,.13),"park_oak":(.12,.29,.12),"park_lime":(.24,.40,.14),
    "park_yew":(.095,.23,.145),"park_sand":(.58,.47,.29),"park_stone":(.61,.58,.47),
    "lot_meadow":(.26,.35,.19),"lot_line":(.65,.53,.27),"lot_sign":(.15,.23,.15)})
def b(label,p,d,c,solid=False,tags=(),folder=park_f,yaw=0):
    return city.block(label,p,d,c,solid=solid,tags=tags,folder=folder,yaw=yaw)
def shape(label,p,d,c,kind,solid=False):
    mesh=ea.load_asset(f"/Engine/BasicShapes/{kind}.{kind}")
    if not mesh: raise RuntimeError(f"No basic {kind}")
    act=city.prop(unreal.StaticMeshActor,label,p,folder=park_f)
    comp=act.get_component_by_class(unreal.StaticMeshComponent)
    comp.set_static_mesh(mesh); comp.set_material(0,city.mat(c))
    if not solid: comp.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    act.set_actor_scale3d(V(*(j/100 for j in d)))
    return act
def sign(text,x,y,z,sz=165,folder=park_f):
    act=city.prop(unreal.TextRenderActor,text,(x,y,z),R(yaw=-90),folder=folder)
    c=act.get_component_by_class(unreal.TextRenderComponent)
    c.set_text(text)
    c.set_world_size(float(sz))
    c.set_text_render_color(unreal.Color(253,242,205,255))
    if hasattr(unreal.HorizTextAligment,"EHTA_CENTER"):
        c.set_horizontal_alignment(unreal.HorizTextAligment.EHTA_CENTER)
    return act
def view(label,aim,pos,width,marker):
    a=city.prop(unreal.CameraActor,label,pos,unreal.MathLibrary.find_look_at_rotation(V(*pos),V(*aim)),(marker,),"Ville/Observation")
    c=a.get_component_by_class(unreal.CameraComponent)
    c.set_editor_property("projection_mode",unreal.CameraProjectionMode.ORTHOGRAPHIC)
    c.set_editor_property("ortho_width",float(width))
    c.set_editor_property("aspect_ratio",16/9)
    c.set_editor_property("constrain_aspect_ratio",True)
    return a
with unreal.ScopedEditorTransaction("VilleJeannette V2: park and construction plots"):
    for q in old_parts:
        if not ed.destroy_actor(q): raise RuntimeError("Could not remove sixth shell in duplicate")
    for q in a:
        if q in old_parts: continue
        x=q.get_actor_location()
        if abs(x.x-px)<3930 and abs(x.y-py)<1560:
            label=q.get_actor_label()
            if "CIV_OPEN_parc-rencontres" in tag(q) or label.startswith("Parc des rencontres - allée") or label.startswith("Arbre -"):
                if not ed.destroy_actor(q): raise RuntimeError("Cannot replace old park fixture")
    b("Le Parc des rencontres - pelouse",(px,py,8),(7840,3110,10),"lawn",
      tags=("CIV_PARK_V2","CIV_OPEN_parc-rencontres"))
    # Broad entrance axis and a continuous inner promenade, independent of navigation routes.
    b("Allée principale",(px,py,16),(7820,435,10),"park_sand")
    b("Allée des portails",(px,py,17),(480,3120,10),"park_sand")
    b("Accès nord depuis les Jardins",(0,-13950,12),(455,1770,8),"park_sand")
    for y in (-860,860):
        b("Promenade des lisières",(px,py+y,16),(6080,250,10),"park_sand")
    for x in (-2910,2910):
        b("Promenade boucle",(px+x,py,16),(250,1740,10),"park_sand")
    # Collision-enabled low hedgerows. Each physical gate connects to free ground.
    for y in (-1450,1450):
        for x in (-2160,2160):
            b("Haie basse barrière",(px+x,py+y,72),(3320,110,144),"park_hedge",True)
    for x in (-3790,3790):
        for y in (-960,960):
            b("Haie basse barrière",(px+x,py+y,72),(110,980,144),"park_hedge",True)
    for y in (-1450,1450):
        for x in (-490,490):
            b("Pilier de portail",(px+x,py+y,117),(125,125,234),"park_stone",True)
    for x in (-3790,3790):
        for y in (-480,480):
            b("Pilier latéral",(px+x,py+y,111),(105,105,222),"park_stone",True)
    # Round fountain set off the main axis; the exact navigation stays a product of Recast.
    shape("Placette de la fontaine",(px+1150,py-430,17),(970,940,14),"park_sand","Cylinder")
    shape("Fontaine - bassin",(px+1150,py-430,46),(620,620,92),"park_stone","Cylinder",True)
    shape("Fontaine - eau",(px+1150,py-430,94),(540,540,12),"river","Cylinder")
    shape("Fontaine - jet de pierre",(px+1150,py-430,132),(130,130,100),"park_stone","Cylinder")
    for x,y,flip in ((-2000,-393,1),(-2000,380,-1),(-850,-420,1),(1810,410,-1),(2240,-380,1)):
        z=(px+x,py+y)
        b("Banc - assise",(*z,53),(220,68,35),"municipal_wood",True)
        b("Banc - dossier",(z[0],z[1]+flip*31,96),(225,18,76),"municipal_wood",True)
        for side in (-1,1):
            b("Banc - pied",(z[0]+side*82,z[1],20),(19,58,50),"municipal_metal")
    for i,(x,y,r,k) in enumerate((
        (-3190,-1000,265,"park_oak"),(-2260,-1060,272,"park_lime"),
        (-1500,-1030,270,"park_oak"),(-790,-1150,238,"park_yew"),
        (710,-1220,220,"park_oak"),(1860,-1160,258,"park_lime"),(3260,-1090,250,"park_yew"),
        (-3300,1010,260,"park_lime"),(-2230,1080,304,"park_oak"),
        (-1400,1100,255,"park_yew"),(640,1160,282,"park_oak"),(1590,1100,260,"park_lime"),
        (2340,1000,245,"park_oak"),(3250,1100,280,"park_yew"))):
        sx,sy=px+x,py+y
        shape("Arbre - tronc",(sx,sy,140),(70,70,280),"bronze","Cylinder",True)
        shape("Arbre - cime",(sx,sy,320+i%3*20),(r*1.25,r*1.15,r*1.36),k,"Sphere")
        shape("Arbre - cime déportée",(sx+r*.23,sy-r*.13,300+i%3*20),(r,r,r*1.16),k,"Sphere")
    b("Panneau d'entrée parc",(890,-14690,198),(1030,82,220),"lot_sign",True)
    sign("PARC DES RENCONTRES",890,-14737,205,95)
    view("Parc des rencontres - vue rapprochée",(0,-16060,100),(-3730,-22000,5030),10050,"CIV_VILLE_PARK")
    view("Jardins - parcelles réservées",(-9340,-14950,70),(-12140,-20400,4500),7300,"CIV_VILLE_LOTS")
    b("Desserte des parcelles",(-9160,-14820,9),(5580,470,10),"park_sand",folder=lots_f)
    b("Liaison parc - parcelles",(-5300,-14820,9),(2140,330,10),"park_sand",folder=lots_f)
    b("Liaison jusqu'au portail ouest",(-4250,-15490,9),(330,1450,10),"park_sand",folder=lots_f)
    for i,p in enumerate(plan["plots"],6):
        x,y,_=p["center"]; w,d=p["size"]; edge=1 if p["entrance"][1]>y else -1
        b(p["id"],(x,y,9),(w,d,12),"lot_meadow",tags=("CIV_LOT_"+p["id"],"CIV_CONSTRUCTION_AVAILABLE"),folder=lots_f)
        for rr in (-1,1):
            b("Borne de parcelle",(x+rr*(w/2-21),y,18),(43,d,14),"lot_line",folder=lots_f)
            if rr==edge:
                for u in (-1,1):
                    b("Bordure avec entrée",(x+u*(w/4+100),y+rr*(d/2-21),18),(w/2-200,43,14),"lot_line",folder=lots_f)
            else:
                b("Bordure lot",(x,y+rr*(d/2-21),18),(w,43,14),"lot_line",folder=lots_f)
        sy=y+edge*(d/2-105)
        b("Panneau parcelle",(x+395,sy,115),(434,72,168),"lot_sign",True,folder=lots_f)
        sign("LOT "+str(i),x+395,sy-41,126,126,lots_f)
        b("Accès piéton parcelle",(x,y+edge*(d/2+125),10),(260,350,10),"park_sand",folder=lots_f)
assert all(any("CIV_LOCATION_"+h in tag(a) for a in ed.get_all_level_actors()) for h in plan["initial_homes"])
if any("CIV_LOCATION_"+old["id"] in tag(o) for o in ed.get_all_level_actors()):
    raise RuntimeError("Sixth shell tag survived in V2.")
if not lev.save_current_level(): raise RuntimeError("V2 geometry not saved.")
nav=unreal.NavigationSystemV1.get_navigation_system(W)
unreal.SystemLibrary.execute_console_command(W,"RebuildNavigation")
started=time.monotonic(); last=0.; handle=None
def proj(x,y,e=V(44,44,100)):
    return nav.project_point_to_navigation(W,V(x,y,15),None,None,e)
def route(a,b):
    f,t=proj(*a[:2]),proj(*b[:2])
    if not f or not t: return None
    r=nav.find_path_to_location_synchronously(W,f,t)
    return r if r and r.is_valid() and not r.is_partial() else None
def check(_):
    global last
    now=time.monotonic()
    if now-last<.8: return
    last=now
    city_path=route((0,-12300),(0,-16020))
    west_path=route((-4660,-16140),(-900,-16140))
    lot_paths={p["id"]:route((-4220,-14750),p["entrance"]) for p in plan["plots"]}
    hedge_denied=proj(-1940,-14690,V(8,8,50)) is None
    if city_path and west_path and all(lot_paths.values()) and hedge_denied:
        for name,r in [("city-park",city_path),("west-park",west_path)]+list(lot_paths.items()):
            unreal.log(f"CIV_V2_ROUTE: {name}; nodes={len(r.path_points)}; length={r.get_path_length():.0f}cm")
        if not lev.save_current_level(): raise RuntimeError("V2 navigation could not be saved.")
        unreal.log("CIV_V2_READY: five existing homes, four available lots, park accessible by two gates, physical hedge rejected")
    elif now-started>38:
        unreal.log_error(f"CIV_V2_NAV_FAIL: city={bool(city_path)} west={bool(west_path)} lots={[(k,bool(v)) for k,v in lot_paths.items()]} hedge={hedge_denied}")
    else: return
    unreal.unregister_slate_post_tick_callback(handle)
    unreal.SystemLibrary.quit_editor()
handle=unreal.register_slate_post_tick_callback(check)
unreal.EditorPythonScripting.set_keep_python_script_alive(True)

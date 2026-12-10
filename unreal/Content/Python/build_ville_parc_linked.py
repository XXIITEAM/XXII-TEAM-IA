from pathlib import Path
import math
import json
import sys
import time
import unreal
sys.path.insert(0,str(Path(__file__).parent))
import build_ville_jeannette as city
from city_linkways import PALETTE, build_park_linkways

ROOT=Path(unreal.Paths.get_project_file_path()).parent
SOURCE="/Game/VilleJeannetteV2"
LEVEL="/Game/VilleJeannetteV3"
if ROOT.name!="VilleJeannette": raise RuntimeError("Only dedicated project")
p=json.loads((ROOT/"SourceData"/"ville-jeannette-parc-v3.json").read_bytes())
atlas=json.loads((ROOT/"SourceData"/"ville-jeannette.json").read_bytes())
v2=json.loads((ROOT/"SourceData"/"ville-jeannette-lots-v2.json").read_bytes())
if p["map"]!=LEVEL or atlas["atlas_revision"]!=5: raise RuntimeError("Wrong source revision")
def overlaps(a,b,apart=0):
    return all(abs(x-y)<(w+d)/2+apart for x,y,w,d in zip(a["center"],b["center"],a["size"],b["size"]))
homes={b["id"]:b for b in atlas["buildings"] if b["kind"]=="home"}
moved=[{**homes[h["id"]],"center":h["center"]} for h in p["houses"]]
others=[a for a in atlas["buildings"] if a["kind"]!="home"]
for i,a in enumerate(moved):
    if any(overlaps(a,b,40) for b in others+moved[:i]+v2["plots"]): raise RuntimeError("Housing overlap: "+a["id"])
    if overlaps(a,p["park"],40): raise RuntimeError("Home crosses park fence")
if city.ea.does_asset_exist(LEVEL):
    if not city.lev.load_level(LEVEL): raise RuntimeError("Cannot reopen V3")
    if any("CIV_PARK_LINK" in [str(t) for t in a.tags] for a in city.ed.get_all_level_actors()):
        raise RuntimeError("Preserve already generated V3")
elif not city.lev.new_level_from_template(LEVEL,SOURCE):
    raise RuntimeError("Cannot duplicate V2")
ed=city.ed; lev=city.lev; ue=city.ue; W=ue.get_editor_world()
if W.get_path_name().split(".")[0]!=LEVEL: raise RuntimeError("Wrong map")
V=unreal.Vector
def tags(a): return set(str(t) for t in a.tags)
actors=ed.get_all_level_actors()
city.colors.update(PALETTE)
park_actors=[a for a in actors if str(a.get_folder_path())=="Ville/Jardins/Parc des rencontres"]
if len(park_actors)<65: raise RuntimeError(f"Expected park group, got {len(park_actors)}")
placed=[]
def sidewalk(label,pos,dims,mat,collision=True):
    a=city.block(label,pos,dims,mat,solid=collision,tags=("CIV_PARK_LINK",),folder="Ville/Jardins/Liaisons physiques")
    if collision: placed.append(a)
    return a
with unreal.ScopedEditorTransaction("VilleJeannette V3: parc entouré et rues liées"):
    for a in park_actors:
        name=a.get_actor_label()
        if name=="Accès nord depuis les Jardins":
            if not ed.destroy_actor(a): raise RuntimeError("Stale V2 dead end stays")
            continue
        a.modify(True)
        c=a.get_actor_location()
        s=a.get_actor_scale3d()
        qx=3400/3790; qy=1350/1450
        a.set_actor_location(V(c.x*qx,-15600+(c.y+16140)*qy,c.z),False,True)
        if "CIV_PARK_V2" in tags(a):
            a.set_actor_scale3d(V(68,27,s.z))
        elif name.startswith(("Promenade","Haie","Allée")):
            if name=="Allée principale": a.set_actor_scale3d(V(68.00,s.y,s.z))
            elif name=="Allée des portails": a.set_actor_scale3d(V(s.x,27.00,s.z))
            else: a.set_actor_scale3d(V(s.x*qx,s.y*qy,s.z))
    for home in moved:
        old=homes[home["id"]]
        label=old["label"]
        x,y=old["center"]; nx,ny=home["center"]
        matches=[a for a in actors if a.get_actor_label()==label or a.get_actor_label().startswith(label+" - ")]
        if len(matches)<4 or len(matches)>8: raise RuntimeError(f"Unexpected shell parts {home['id']}: {len(matches)}")
        for a in matches:
            a.modify(True)
            q=a.get_actor_location()
            a.set_actor_location(V(q.x+nx-x,q.y+ny-y,q.z),False,True)
            if "CIV_LOCATION_"+home["id"] in tags(a):
                a.set_folder_path(unreal.Name("Ville/Jardins/Maisons initiales"))
    for a in actors:
        if not unreal.SystemLibrary.is_valid(a): continue
        if a.get_actor_label() in ("Liaison parc - parcelles","Liaison jusqu'au portail ouest"):
            if not ed.destroy_actor(a): raise RuntimeError("Stale connector remains")
    links=build_park_linkways(sidewalk,park=(0,-15600),surface_z=8,east_walk_x=3950)
    if {k:list(v) for k,v in links["gates"].items()}!=p["park"]["gates"]:
        raise RuntimeError("Gate alignment mismatch")
    # Two distinct physical interfaces: the east sidewalk of the existing avenue,
    # and the restored connection to the recorded lot footpath.
    sidewalk("Bordure affleurante avenue",(-6250,-11680,3),(40,260,10),"district_paving")
    sidewalk("Traversée de la desserte parcelles",(-6295,-14820,3),(151,265,10),"district_paving")
    # Link the two southern front doors to the pedestrian loop, not to the automobile lane.
    for x in (-1750,1750):
        sidewalk("Seuil des maisons sud",(x,-17432.5,3),(142,35,10),"district_paving")
    for a in actors:
        if not unreal.SystemLibrary.is_valid(a): continue
        if "CIV_VILLE_PARK" in tags(a):
            a.modify(True)
            pos=V(-3870,-22600,5850)
            a.set_actor_location(pos,False,True)
            a.set_actor_rotation(unreal.MathLibrary.find_look_at_rotation(pos,V(20,-15800,130)),True)
            c=a.get_component_by_class(unreal.CameraComponent); c.modify(True)
            c.set_editor_property("ortho_width",12900.)
    bounds=[(a.get_actor_bounds(True),a.get_component_by_class(unreal.StaticMeshComponent).get_collision_enabled()) for a in placed]
    if any(c==unreal.CollisionEnabled.NO_COLLISION for _,c in bounds):
        raise RuntimeError("Nonphysical sidewalk")
    def covered(x,y):
        return any(abs(x-o.x)<=b.x+.5 and abs(y-o.y)<=b.y+.5 for (o,b),_ in bounds)
    for (x0,y0,x1,y1) in links["rectangles"]:
        for u,v in ((.1,.1),(.1,.9),(.9,.1),(.9,.9),(.5,.5)):
            if not covered((1-u)*x0+u*x1,(1-v)*y0+v*y1):
                raise RuntimeError("Unreal actor does not cover its designed pavement")
    for x,y in links["gates"].values():
        if not covered(x,y): raise RuntimeError("Portal not on a physical built sidewalk")
    # Equal-height planar joints can be coincident on edges only. Any positive
    # area contact with the two special interface slabs would be a visual defect.
    for i,((a,ea),_) in enumerate(bounds):
        for (b,eb),_ in bounds[:i]:
            xo=min(a.x+ea.x,b.x+eb.x)-max(a.x-ea.x,b.x-eb.x)
            yo=min(a.y+ea.y,b.y+eb.y)-max(a.y-ea.y,b.y-eb.y)
            if xo>1.1 and yo>1.1: raise RuntimeError(f"Overlapping walkway surfaces {xo:.1f}×{yo:.1f}cm")
if not lev.save_current_level(): raise RuntimeError("V3 geometry was not saved")
unreal.log(f"CIV_V3_PAVEMENT: {len(placed)} physical slabs; built support at all 4 exact gates and joins")
nav=unreal.NavigationSystemV1.get_navigation_system(W)
vol=next(a for a in ed.get_all_level_actors() if "CIV_VILLE_NAVIGATION" in tags(a))
started=time.monotonic(); last=0.; build_at=None; handle=None
def proj(x,y,e=V(45,45,95)):
    return nav.project_point_to_navigation(W,V(x,y,15),None,None,e)
def route(st,end):
    f,t=proj(*st[:2]),proj(*end[:2])
    if f is None or t is None: return None
    r=nav.find_path_to_location_synchronously(W,f,t)
    return r if r and r.is_valid() and not r.is_partial() else None
outside={"north":(0,-13200),"west":(-5600,-15600),"east":(3950,-15600),"south":(0,-17300)}
inside={"north":(0,-14750),"west":(-2850,-15600),"east":(2850,-15600),"south":(0,-16480)}
def check(_):
    global last,build_at
    now=time.monotonic()
    if now-last<.8:return
    last=now
    if build_at is None:
        if now-started<4. or nav.is_navigation_being_built_or_locked(W):
            if now-started>30.: raise RuntimeError("Navigation remained locked")
            return
        nav.on_navigation_bounds_updated(vol)
        unreal.SystemLibrary.execute_console_command(W,"RebuildNavigation")
        build_at=now
        return
    r={k:route(outside[k],inside[k]) for k in inside}
    lots={o["id"]:route((-6100,-15600),o["entrance"]) for o in v2["plots"]}
    hedge=proj(-1940,-14250,V(8,8,50)) is None
    if all(r.values()) and all(lots.values()) and hedge:
        if not lev.save_current_level():raise RuntimeError("V3 nav not saved")
        unreal.log(f"CIV_V3_READY: {[(k,len(v.path_points)) for k,v in r.items()]}; four lots; hedge solid")
    elif now-build_at>25.:
        unreal.log_error(f"CIV_V3_NAV_FAILURE: {[(k,bool(v)) for k,v in r.items()]}; lots={[(k,bool(v)) for k,v in lots.items()]}; hedge={hedge}")
    else: return
    unreal.unregister_slate_post_tick_callback(handle)
    unreal.SystemLibrary.quit_editor()
handle=unreal.register_slate_post_tick_callback(check)
unreal.EditorPythonScripting.set_keep_python_script_alive(True)

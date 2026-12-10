from pathlib import Path
import math
import json
import sys
import unreal
sys.path.insert(0,str(Path(__file__).parent))
from city_civic import PALETTE as MUNICIPAL_PALETTE, build_municipal

LEVEL="/Game/VilleJeannette"
ASSET_DIR="/Game/Civilisation/Ville/Materials"
ROOT=Path(unreal.Paths.get_project_file_path()).parent
if ROOT.name not in ("CivVilleLab","VilleJeannette"):
    raise RuntimeError("The city generator is restricted to the isolated CivVilleLab project.")
lev=unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
ed=unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
ue=unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
ea=unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
tools=unreal.AssetToolsHelpers.get_asset_tools()
V=unreal.Vector
R=unreal.Rotator
N=unreal.Name
cube=ea.load_asset("/Engine/BasicShapes/Cube.Cube")
colors={
 "sage":(.25,.39,.27),"river":(.025,.20,.29),"quay":(.42,.42,.34),"slate":(.10,.145,.16),
 "paving":(.45,.385,.30),"lime":(.66,.62,.48),"brick":(.47,.19,.12),
 "blue":(.13,.21,.31),"zinc":(.23,.29,.28),"clay":(.51,.29,.17),
 "flower":(.24,.38,.20),"hedge":(.11,.29,.18),"tree":(.10,.28,.14),
 "bronze":(.49,.30,.11),"copper":(.24,.35,.32),"lawn":(.19,.36,.19),
 "lightlimestone":(.77,.68,.52),"sand":(.50,.37,.22),"charcoal":(.095,.12,.14),
 "marteau":(.027,.073,.105),"rust":(.52,.20,.16),"glass":(.105,.205,.26),"sports":(.30,.24,.14),
}
colors.update(MUNICIPAL_PALETTE)
mats={}
def mat(k):
    if k in mats: return mats[k]
    name="M_Ville_"+k
    path=f"{ASSET_DIR}/{name}"
    m=ea.load_asset(path) if ea.does_asset_exist(path) else None
    if not m:
        m=tools.create_asset(name,ASSET_DIR,unreal.Material,unreal.MaterialFactoryNew())
        if not m: raise RuntimeError(f"Unable to create material {k}")
        n=unreal.MaterialEditingLibrary.create_material_expression(m,unreal.MaterialExpressionConstant3Vector,-250,0)
        n.set_editor_property("constant",unreal.LinearColor(*colors[k],1.))
        unreal.MaterialEditingLibrary.connect_material_property(n,"",unreal.MaterialProperty.MP_BASE_COLOR)
        unreal.MaterialEditingLibrary.recompile_material(m)
        if not ea.save_loaded_asset(m): raise RuntimeError(f"Unable to save material {k}")
    mats[k]=m
    return m

def prop(cls,label,p,rot=None,tags=(),folder=""):
    a=ed.spawn_actor_from_class(cls,V(*p),rot or R(),False)
    if a is None: raise RuntimeError(f"Failed to place {label}")
    a.set_actor_label(label)
    a.set_editor_property("tags",[N("CIV_VILLE_GENERATED")]+[N(t) for t in tags])
    if folder: a.set_folder_path(N(folder))
    return a

def block(label, p, size, material, *, solid=True, yaw=0, roll=0, tags=(), folder="Ville"):
    if any(n<=0 for n in size): raise ValueError(f"{label}: invalid dimensions")
    a=prop(unreal.StaticMeshActor,label,p,R(yaw=yaw,roll=roll),tags,folder)
    c=a.get_editor_property("static_mesh_component")
    c.set_static_mesh(cube)
    c.set_material(0,mat(material))
    if not solid:
        c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    a.set_actor_scale3d(V(*(n/100 for n in size)))
    return a

def title(label,p,size,folder,tags=()):
    a=prop(unreal.TextRenderActor,label,p,R(pitch=-3,yaw=-129),tags,folder)
    c=a.get_editor_property("text_render")
    c.set_text(label)
    c.set_world_size(size)
    c.set_text_render_color(unreal.Color(255,244,218,255))
    c.set_horizontal_alignment(unreal.HorizTextAligment.EHTA_CENTER)
    return a

def rotshift(x,y,local_x,local_y,yaw):
    rad=math.radians(yaw)
    return (x+local_x*math.cos(rad)-local_y*math.sin(rad), y+local_x*math.sin(rad)+local_y*math.cos(rad))

def district_ground(d):
    x,y=d["p"]
    palette=d["palette"]
    folder="Ville/Quartiers/"+d["id"]
    marker="CIV_DISTRICT_"+d["id"].upper().replace("-","_")
    ground=block(d["label"]+" - place", (x,y,4),(d["span"],d["span"]*.72,8),palette,solid=False,tags=(marker,),folder=folder)
    return ground

def make_landmark(l,d):
    x,y=l["p"]; w,depth,h=l["size"]; yaw=l["yaw"]
    label=l["label"]
    tags=("CIV_LOCATION_"+l["id"],)
    folder="Ville/Lieux/"+d["id"]
    flavor=l["flavor"]
    if flavor=="open":
        block(label+" - terrain", (x,y,10),(w,depth,12),"lawn",solid=False,tags=tags,folder=folder)
        return
    wall,roof=d["wall"],d["roof"]
    block(label, (x,y,h/2),(w,depth,h),wall,yaw=yaw,tags=tags,folder=folder)
    if flavor in ("civic","tower"):
        # Stone cornice and a roof terrace surround give a clean civic silhouette.
        block(label+" - corniche",(x,y,h+32),(w+110,depth+110,68),"lightlimestone",solid=False,yaw=yaw,folder=folder)
        for side in (-1,1):
            q=rotshift(x,y,side*w*.36,0,yaw)
            block(label+" - pavillon",(*q,h+130),(w*.23,depth*.62,240),roof,solid=False,yaw=yaw,folder=folder)
        if flavor=="tower":
            block(label+" - tour", (x,y,h+310),(w*.32,depth*.32,620),wall,solid=False,yaw=yaw,folder=folder)
            block(label+" - couronnement",(x,y,h+660),(w*.39,depth*.38,100),roof,solid=False,yaw=yaw,folder=folder)
    else:
        block(label+" - toit",(x,y,h+60),(w+80,depth+80,120),roof,solid=False,yaw=yaw,folder=folder)
        if flavor=="industrial":
            block(label+" - verrière", (x,y,h+150),(w*.78,depth*.3,75),"glass",solid=False,yaw=yaw,folder=folder)
    # Façade bands are architectural placeholders, not interactive doors/interiors.
    for j in (-1,0,1):
        q=rotshift(x,y,j*w*.25,-depth*.5-5,yaw)
        block(label+" - vitrage",(*q,h*.63),(max(80,w*.11),22,max(80,h*.24)),"glass",solid=False,yaw=yaw,folder=folder)
    if l.get("door"):
        dx,dy=l["door"]
        direction=(dx-x,dy-y)
        r=math.hypot(*direction)
        if r>10:
            face_x=x+direction[0]*max(0,r-45)/r; face_y=y+direction[1]*max(0,r-45)/r
            block(label+" - parvis", (face_x,face_y,14),(220,220,10),"lightlimestone",solid=False,folder=folder)

def camera_and_sun(hx,hy):
    cam_p=(-hx*1.67,-hy*2.52,hy*2.28)
    cam=prop(unreal.CameraActor,"Panorama de VilleJeannette",cam_p,
             unreal.MathLibrary.find_look_at_rotation(V(*cam_p),V(0,260,200)),
             ("CIV_VILLE_PANORAMA",),"Ville/Observation")
    c=cam.get_component_by_class(unreal.CameraComponent)
    c.set_editor_property("projection_mode",unreal.CameraProjectionMode.ORTHOGRAPHIC)
    c.set_editor_property("ortho_width",float(max(2*hx,2*hy)*1.48))
    c.set_editor_property("aspect_ratio",16/9)
    c.set_editor_property("constrain_aspect_ratio",True)
    cam.set_editor_property("auto_activate_for_player",unreal.AutoReceiveInput.PLAYER0)
    prop(unreal.PlayerStart,"Départ du spectateur hors cadre",(-hx*1.6,-hy*1.4,6500),folder="Ville/Observation")
    light=prop(unreal.DirectionalLight,"Soleil de ville",(0,0,15000),R(pitch=-54,yaw=43),folder="Ville/Lumiere")
    lc=light.get_component_by_class(unreal.DirectionalLightComponent)
    lc.set_mobility(unreal.ComponentMobility.MOVABLE)
    lc.set_editor_property("intensity",3.9)
    lc.set_editor_property("atmosphere_sun_light",True)
    prop(unreal.SkyAtmosphere,"Ciel de ville",(0,0,0),folder="Ville/Lumiere")
    sky=prop(unreal.SkyLight,"Lumière ambiante",(0,0,3000),folder="Ville/Lumiere")
    sc=sky.get_component_by_class(unreal.SkyLightComponent)
    sc.set_mobility(unreal.ComponentMobility.MOVABLE)
    sc.set_editor_property("real_time_capture",True)
    sc.set_editor_property("intensity",.95)
    return cam
def city_ground(plan,hx,hy):
    river=plan["river"]
    c=river["center_x"]; width=river["width"]; lo=c-width/2; hi=c+width/2
    for name,x,w in (("Rive ouest",(lo-hx)/2,lo+hx),("Rive est",(hi+hx)/2,hx-hi)):
        block(name,(x,0,-45),(w,2*hy,90),"sage",folder="Ville/Sol")
    block("Rivière - eau sans collision",(c,0,-42),(width,2*hy,16),"river",solid=False,folder="Ville/Sol")
    for x in (lo-140,hi+140):
        block("Promenade des quais",(x,0,4),(280,2*hy-500,8),"quay",solid=False,folder="Ville/Sol")
    for b in river["bridges"]:
        x,y=b["center"]; w,d=b["size"]
        block(b["id"],(x,y,-44),(w,d,88),"paving",tags=("CIV_VILLE_BRIDGE",),folder="Ville/Ponts")
        for flank in (-1,1):
            block(b["id"]+" parapet",(x,y+flank*(d/2-35),45),(w-100,48,90),"lightlimestone",folder="Ville/Ponts")
    for b in plan["roads"]:
        x,y=b["center"]; w,d=b["size"]; min_x,max_x=x-w/2,x+w/2
        for low,high in ((-hx,lo),(hi,hx)):
            a=max(low,min_x); z=min(high,max_x)
            if z-a>2:
                block(b["id"],((a+z)/2,y,4),(z-a,d,8),"paving" if b["material"]=="pave" else "slate",solid=False,folder="Ville/Rues")
    return lo,hi

def green(item):
    x,y=item["center"]; w,d=item["size"]
    f="Ville/Espaces publics/"+item["district"]
    park=item["kind"]=="park"
    block(item["label"],(x,y,9),(w,d,10),"lawn" if park else "paving",solid=False,tags=("CIV_OPEN_"+item["id"],),folder=f)
    if park:
        block(item["label"]+" - allée",(x,y,15),(w-150,210,8),"quay",solid=False,folder=f)
        block(item["label"]+" - allée",(x,y,15),(210,d-150,8),"quay",solid=False,folder=f)
        for i in range(-2,3):
            for side in (-1,1):
                tx=x+i*w*.155; ty=y+side*d*.31
                block("Arbre - tronc",(tx,ty,115),(65,65,230),"bronze",folder=f)
                block("Arbre - feuillage",(tx,ty,315),(240,230,260),"tree",solid=False,folder=f)
    else:
        for i in (-1,1):
            block(item["label"]+" - banc",(x+i*w*.35,y,45),(250,75,90),"bronze",folder=f)
    return

def design(plan):
    palette={
        "AGORA":("lime","lightlimestone","blue"),
        "RIVES":("sand","lime","copper"),
        "CAMPUS":("quay","lightlimestone","zinc"),
        "HALLES":("sand","clay","rust"),
        "JARDINS":("lawn","lime","brick"),
    }
    result={}
    for d in plan["districts"]:
        pd,pw,pr=palette[d["id"]]
        result[d["id"]]={"id":d["id"],"label":d["label"],"p":d["center"],"span":2000,"palette":pd,"wall":pw,"roof":pr}
    return result

def layout_member(b):
    h={"prefecture":930, "civic":650, "city-hall":860,"clinic":650, "museum":760,
       "library":690, "school":720, "station":650,"cinema":580,"pavilion":390,
       "market":440,"post":490,"cafe":415,"shop":420,"workshop":460,"home":510,
       "sports":400}.get(b["kind"],520)
    flavor={"prefecture":"tower","civic":"civic","school":"civic","museum":"civic","library":"civic",
            "station":"industrial","market":"industrial","workshop":"industrial","sports":"industrial"}.get(b["kind"],"house")
    return {"id":b["id"],"label":b["label"],"p":b["center"],"size":(*b["size"],h),"door":b["entrance"][:2],"yaw":0,"flavor":flavor}

def city_detail():
    pos=(-2350,-4780,6040)
    q=unreal.MathLibrary.find_look_at_rotation(V(*pos),V(0,3730,300))
    cam=prop(unreal.CameraActor,"Détail Hôtel de ville et parvis",pos,q,("CIV_VILLE_MUNICIPAL_DETAIL",),"Ville/Observation")
    c=cam.get_component_by_class(unreal.CameraComponent)
    c.set_editor_property("projection_mode",unreal.CameraProjectionMode.ORTHOGRAPHIC)
    c.set_editor_property("ortho_width",5900.)
    c.set_editor_property("aspect_ratio",16/9)
    c.set_editor_property("constrain_aspect_ratio",True)
    return cam

def build():
    p=ROOT/"SourceData"/"ville-jeannette.json"
    plan=json.loads(p.read_bytes())
    if (plan["atlas_revision"]!=5 or plan["map"]!=LEVEL or plan["unit"]!="centimeter"
        or len(plan["districts"])!=5 or len(plan["buildings"])!=35 or len(plan["river"]["bridges"])!=2):
        raise RuntimeError("Unexpected atlas/scene revision")
    if plan["terrain"]["center"] != [0,0]:
        raise RuntimeError("The city lab requires a centered local terrain")
    hx,hy=(n/2 for n in plan["terrain"]["size"])
    if ea.does_asset_exist(LEVEL):
        if not lev.load_level(LEVEL): raise RuntimeError("Unable to load isolated level")
        if any("CIV_VILLE_GENERATED" in [str(t) for t in a.tags] for a in ed.get_all_level_actors()):
            raise RuntimeError("Preserve existing generated city; create another lab for a rebuild")
    elif not lev.new_level(LEVEL,False):
        raise RuntimeError("Unable to create isolated city level")
    ds=design(plan)
    boundaries=city_ground(plan,hx,hy)
    block("Fond isolé non navigable",(0,0,-140),(175000,175000,20),"marteau",solid=False,tags=("CIV_VILLE_BACKDROP",),folder="Ville/Observation")
    for d in ds.values(): district_ground(d)
    municipal=None
    for b in plan["buildings"]:
        if b["id"]=="municipal":
            def civic_emit(part,pos,dims,material_key,roll=0,collision=False):
                return block(part,pos,dims,material_key,roll=roll,solid=collision,
                             tags=("CIV_LOCATION_municipal",),folder="Ville/Lieux/AGORA/Hôtel de ville")
            municipal=build_municipal(civic_emit,b["label"],(*b["center"],0),b["size"])
        else:
            make_landmark(layout_member(b),ds[b["district"]])
    for g in plan["greens"]: green(g)
    camera_and_sun(hx,hy)
    city_detail()
    if not municipal: raise RuntimeError("Canonical Hôtel de ville missing")
    vol=prop(unreal.NavMeshBoundsVolume,"Zone nav de VilleJeannette",(0,0,45),
             tags=("CIV_VILLE_NAVIGATION",),folder="Ville/Navigation")
    vol.set_actor_scale3d(V((hx+350)/100,(hy+350)/100,13))
    w=ue.get_editor_world()
    n=unreal.NavigationSystemV1.get_navigation_system(w)
    if not n: raise RuntimeError("Navigation system unavailable")
    n.on_navigation_bounds_updated(vol)
    unreal.SystemLibrary.execute_console_command(w,"RebuildNavigation")

    def loc(p,ext=None):
        v=V(p[0],p[1],15)
        return n.project_point_to_navigation(w,v,None,None,ext or V(50,50,100))
    def route(start,target):
        a,b=loc(start),loc(target)
        if a is None or b is None: return None
        found=n.find_path_to_location_synchronously(w,a,b)
        return found if found and found.is_valid() and not found.is_partial() else None
    samples={
        "AGORA": (1120,220),
        "HALLES":(-12100,-1800),
        "RIVES":(13150,1150),
        "CAMPUS":(230,13600),
        "JARDINS":(-450,-9700),
        "Hôtel de ville / Accueil":municipal["reception"],
        "Hôtel de ville / Salle du conseil":municipal["councilHall"],
    }
    started=__import__("time").monotonic()
    last=0.
    handle=None
    def check(_):
        nonlocal last
        now=__import__("time").monotonic()
        if now-last<.8: return
        last=now
        try:
            checks={k:route(samples["AGORA"],target) for k,target in samples.items() if k!="AGORA"}
            blocked=loc(((boundaries[0]+boundaries[1])/2,890),V(10,10,75)) is None
            if all(checks.values()) and blocked:
                for k,r in checks.items():
                    unreal.log(f"CIV_VILLE_ROUTE: {k}; {len(r.path_points)} points; {r.get_path_length():.0f} cm")
                unreal.log("CIV_VILLE_WATER: point in open river rejected")
                if not lev.save_current_level(): raise RuntimeError("city level could not save")
                unreal.log(f"CIV_VILLE_READY: 5 districts, 35 locations, 5 public spaces, 2 bridges, two cameras, {len(ed.get_all_level_actors())} actors")
                unreal.unregister_slate_post_tick_callback(handle)
                unreal.SystemLibrary.quit_editor()
            elif now-started>38:
                # A partially generated level remains usable for diagnosis, but is not reported ready.
                if not lev.save_current_level(): raise RuntimeError("diagnostic level could not save")
                unreal.log_error(f"CIV_VILLE_NAV_PARTIAL: connected={[(k,bool(v)) for k,v in checks.items()]}; water_reject={blocked}; projections={[(k,repr(loc(v))) for k,v in samples.items()]}")
                unreal.unregister_slate_post_tick_callback(handle)
                unreal.SystemLibrary.quit_editor()
        except Exception as e:
            unreal.log_error("CIV_VILLE_BUILD_FAILURE: "+repr(e))
            unreal.unregister_slate_post_tick_callback(handle)
            unreal.SystemLibrary.quit_editor()
    handle=unreal.register_slate_post_tick_callback(check)
    unreal.EditorPythonScripting.set_keep_python_script_alive(True)

if __name__=="__main__":
    build()

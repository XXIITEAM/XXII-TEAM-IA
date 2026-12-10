from pathlib import Path
import math
import json
import unreal

ROOT=Path(unreal.Paths.get_project_file_path()).parent
if ROOT.name!="VilleJeannette":
    raise RuntimeError("Only dedicated VilleJeannette play supports this observer.")
MAP="/Game/VilleJeannetteV3.VilleJeannetteV3"
V=unreal.Vector
def make_key(name):
    k=unreal.Key()
    if not k.import_text(name): raise RuntimeError(f"Unreal key unavailable: {name}")
    return k
keys={k:make_key(k) for k in (
 "F1","F2","F3","F4","F5","Up","Down","Left","Right","PageUp","PageDown","Add","Subtract","Equals","Hyphen","Q","E")}
MARKERS={"F1":"CIV_VILLE_PANORAMA","F2":"CIV_VILLE_MUNICIPAL_DETAIL","F3":"CIV_VILLE_PARK","F4":"CIV_VILLE_LOTS"}
cam={}
poses={}
mode="ortho"
current="F3"
ground_yaw=-90.
nav=None
initialized=False
handle=None
def comp(a): return a.get_component_by_class(unreal.CameraComponent)
def snap(a,k):
    pos,rot,width=poses[k]
    a.set_actor_location(pos,False,True)
    a.set_actor_rotation(rot,True)
    c=comp(a)
    c.set_editor_property("projection_mode",unreal.CameraProjectionMode.ORTHOGRAPHIC)
    c.set_editor_property("ortho_width",width)
def activate(pc,k):
    global mode,current
    a=cam[k]; snap(a,k)
    pc.set_view_target_with_blend(a,0.)
    mode="ortho"; current=k
    unreal.log("CIV_OBSERVER_VIEW: "+k+" "+MARKERS[k])
def frame(dt):
    global initialized,nav,mode,current,ground_yaw
    w=unreal.find_object(None,MAP,unreal.World)
    if not w: return
    pc=unreal.GameplayStatics.get_player_controller(w,0)
    if not pc: return
    if not initialized:
        allcam=unreal.GameplayStatics.get_all_actors_of_class(w,unreal.CameraActor)
        for k,m in MARKERS.items():
            a=next((x for x in allcam if m in [str(t) for t in x.tags]),None)
            if not a:
                unreal.log_error("CIV_OBSERVER_FAIL: camera missing "+m)
                unreal.unregister_slate_post_tick_callback(handle)
                return
            cam[k]=a
            poses[k]=(a.get_actor_location(),a.get_actor_rotation(),comp(a).get_editor_property("ortho_width"))
        nav=unreal.NavigationSystemV1.get_navigation_system(w)
        if nav is None:
            raise RuntimeError("Reloaded V3 lacks the navigation subsystem.")
        plot_specs=json.loads((ROOT/"SourceData"/"ville-jeannette-lots-v2.json").read_bytes())["plots"]
        def route_qa(start,end):
            a=nav.project_point_to_navigation(w,V(*start[:2],15),None,None,V(44,44,100))
            b=nav.project_point_to_navigation(w,V(*end[:2],15),None,None,V(44,44,100))
            if a is None or b is None: return False
            r=nav.find_path_to_location_synchronously(w,a,b)
            return r is not None and r.is_valid() and not r.is_partial()
        results={"park-north":route_qa((0,-13200),(0,-14750)),
                 "park-west":route_qa((-5600,-15600),(-2850,-15600)),
                 "park-east":route_qa((3950,-15600),(2850,-15600)),
                 "park-south":route_qa((0,-17300),(0,-16480))}
        results.update({p["id"]:route_qa((-6100,-15600),p["entrance"]) for p in plot_specs})
        hedge=nav.project_point_to_navigation(w,V(-1940,-14250,15),None,None,V(8,8,50)) is None
        if not (all(results.values()) and hedge):
            raise RuntimeError(f"V3 standalone navigation did not qualify: {results} hedge={hedge}")
        unreal.log(f"CIV_OBSERVER_GAME_NAV_READY: {results}; solid hedge rejected")
        pc.set_ignore_move_input(True)
        pc.set_ignore_look_input(True)
        activate(pc,"F3")
        initialized=True
        unreal.log("CIV_OBSERVER_READY: F1 panorama, F2 mairie, F3 parc, F4 parcelles, F5 promenade; flèches et PageUp/PageDown")
    def key(k): return pc.is_input_key_down(keys[k])
    def edge(k): return pc.was_input_key_just_pressed(keys[k])
    for k in MARKERS:
        if edge(k):
            activate(pc,k)
            return
    if edge("F5") and nav:
        a=cam["F3"]
        loc=nav.project_point_to_navigation(w,V(0,-13950,10),None,None,V(45,45,95))
        if loc is not None:
            ac=comp(a)
            ac.set_editor_property("projection_mode",unreal.CameraProjectionMode.PERSPECTIVE)
            ac.set_editor_property("field_of_view",75.)
            ground_yaw=-90.
            a.set_actor_rotation(unreal.Rotator(yaw=ground_yaw,pitch=-4),True)
            a.set_actor_location(V(loc.x,loc.y,loc.z+165),False,True)
            pc.set_view_target_with_blend(a,0.)
            mode="ground"; current="F3"
            unreal.log("CIV_OBSERVER_WALK_READY: park entrance, human control")
        return
    a=cam[current]
    ac=comp(a)
    dt=max(.001,min(dt,.066))
    advance=int(key("Up") or edge("Up"))-int(key("Down") or edge("Down"))
    lateral=int(key("Right") or edge("Right"))-int(key("Left") or edge("Left"))
    look=math.radians(a.get_actor_rotation().yaw)
    fx,fy=math.cos(look),math.sin(look)
    rx,ry=-fy,fx
    if mode=="ground":
        turn=int(key("E") or edge("E"))-int(key("Q") or edge("Q"))
        if turn:
            ground_yaw+=turn*95.*dt
            a.set_actor_rotation(unreal.Rotator(yaw=ground_yaw,pitch=-4),True)
        if advance or lateral:
            old=a.get_actor_location()
            dv=160.*dt/(math.sqrt(2.) if advance and lateral else 1.)
            want=V(old.x+(fx*advance+rx*lateral)*dv,old.y+(fy*advance+ry*lateral)*dv,old.z-165.)
            loc=nav.project_point_to_navigation(w,want,None,None,V(11,11,45))
            if loc is not None and math.hypot(want.x-loc.x,want.y-loc.y)<=10.:
                a.set_actor_location(V(loc.x,loc.y,loc.z+165.),False,True)
                if edge("Up") or edge("Down") or edge("Left") or edge("Right"):
                    unreal.log(f"CIV_OBSERVER_WALK_STEP: x={loc.x:.1f} y={loc.y:.1f}")
        return
    width=ac.get_editor_property("ortho_width")
    if advance or lateral:
        old=a.get_actor_location()
        speed=width*.38*dt/(math.sqrt(2.) if advance and lateral else 1.)
        p=V(old.x+(fx*advance+rx*lateral)*speed,old.y+(fy*advance+ry*lateral)*speed,old.z)
        a.set_actor_location(p,False,True)
        if edge("Up") or edge("Down") or edge("Left") or edge("Right"):
            unreal.log(f"CIV_OBSERVER_PAN: x={p.x:.1f} y={p.y:.1f}")
    zoom=int(any(key(k) or edge(k) for k in ("PageUp","Add","Equals")))-int(any(key(k) or edge(k) for k in ("PageDown","Subtract","Hyphen")))
    if zoom:
        # Continuous zoom plus a small visible increment for a single key tap.
        mult=1.18 if any(edge(k) for k in ("PageUp","Add","Equals","PageDown","Subtract","Hyphen")) else 1.
        updated=max(2100.,min(76000.,width*math.exp(-zoom*(1.9*dt+math.log(mult)))))
        ac.set_editor_property("ortho_width",updated)
        if mult>1.: unreal.log(f"CIV_OBSERVER_ZOOM: {updated:.0f}cm wide")
handle=unreal.register_slate_post_tick_callback(frame)

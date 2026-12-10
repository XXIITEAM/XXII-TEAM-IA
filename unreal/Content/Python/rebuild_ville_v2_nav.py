from pathlib import Path
import math
import json
import time
import unreal

ROOT=Path(unreal.Paths.get_project_file_path()).parent
if ROOT.name!="VilleJeannette":
    raise RuntimeError("Only dedicated project")
lev=unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
ed=unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
ue=unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
LEVEL="/Game/VilleJeannetteV2"
if not lev.load_level(LEVEL): raise RuntimeError("V2 not saved")
w=ue.get_editor_world()
if w.get_path_name().split(".")[0]!=LEVEL: raise RuntimeError("wrong world")
a=ed.get_all_level_actors()
t=lambda a:set(str(x) for x in a.tags)
plan=json.loads((ROOT/"SourceData"/"ville-jeannette-lots-v2.json").read_bytes())
vol=next(x for x in a if "CIV_VILLE_NAVIGATION" in t(x))
nav=unreal.NavigationSystemV1.get_navigation_system(w)
if nav is None: raise RuntimeError("No navigation subsystem")
V=unreal.Vector
def pp(xy,z=15,e=V(44,44,100)):
    return nav.project_point_to_navigation(w,V(*xy[:2],z),None,None,e)
def route(a,b):
    f,t=pp(a),pp(b)
    if f is None or t is None: return None
    r=nav.find_path_to_location_synchronously(w,f,t)
    if r is None or not r.is_valid() or r.is_partial(): return None
    return r
probes={"city":(0,-12300),"park":(0,-16020),"west":(-4660,-16140),"park-interior":(-900,-16140),
        "hedge":(-1940,-14690),"lots":(-4220,-14750)}
unreal.log(f"CIV_V2_DIAG: {w.get_path_name()}; bounds={vol.get_actor_bounds(False)}; nav_instances={[x.get_path_name() for x in a if isinstance(x,unreal.RecastNavMesh)]}; projections={[(k,repr(pp(p))) for k,p in probes.items()]}")
last=0.
build_at=None
stamp=time.monotonic()
handle=None
def check(_):
    global last,build_at
    now=time.monotonic()
    if now-last<1.6: return
    last=now
    if build_at is None:
        if now-stamp<4. or nav.is_navigation_being_built_or_locked(w):
            if now-stamp>30.: raise RuntimeError("Async loading kept navigation locked")
            return
        nav.on_navigation_bounds_updated(vol)
        unreal.SystemLibrary.execute_console_command(w,"RebuildNavigation")
        build_at=now
        return
    city=route(probes["city"],probes["park"])
    west=route(probes["west"],probes["park-interior"])
    lots={p["id"]:route(probes["lots"],p["entrance"]) for p in plan["plots"]}
    hedge_block=pp(probes["hedge"],e=V(8,8,50)) is None
    if city and west and all(lots.values()) and hedge_block:
        for name,r in [("city-park",city),("west-park",west)]+list(lots.items()):
            unreal.log(f"CIV_V2_ROUTE: {name}; nodes={len(r.path_points)}; length={r.get_path_length():.0f}cm")
        if not lev.save_current_level(): raise RuntimeError("V2 navigation could not be saved.")
        unreal.log("CIV_V2_READY: five existing homes, four available lots, park accessible by two gates, physical hedge rejected")
    elif now-build_at>25:
        unreal.log_error(f"CIV_V2_NAV_FAIL: city={bool(city)} west={bool(west)} lots={[(k,bool(v)) for k,v in lots.items()]} hedge={hedge_block}; projections={[(k,repr(pp(p))) for k,p in probes.items()]}")
    else: return
    unreal.unregister_slate_post_tick_callback(handle)
    unreal.SystemLibrary.quit_editor()
handle=unreal.register_slate_post_tick_callback(check)
unreal.EditorPythonScripting.set_keep_python_script_alive(True)

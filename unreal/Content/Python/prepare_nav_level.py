from pathlib import Path
import math
import time
import unreal

WITNESS = "CIV_NAVL"
if Path(unreal.Paths.get_project_file_path()).parent.name != "CivRueNavLab":
    raise RuntimeError("Run only on the off-screen CivRueNavLab copy, never the active editor.")
LEV = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
ED = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
UE = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
v = unreal.Vector
if not LEV.load_level("/Game/RueVivante"):
    raise RuntimeError("RueVivante copy did not load.")
w = UE.get_editor_world()
nav = unreal.NavigationSystemV1.get_navigation_system(w)
if not nav:
    raise RuntimeError("Navigation system did not load in copy.")
probe_start = v(-335,141,12)
novel_goals = (v(-713,143,12),v(681,181,12))
def project(p, ext=None):
    return nav.project_point_to_navigation(w,p,None,None,ext or v(25,25,55))

def valid_path(s,e):
    sp, ep = project(s), project(e)
    if sp is None or ep is None: return None
    p=nav.find_path_to_location_synchronously(w,sp,ep)
    return p if p and p.is_valid() and not p.is_partial() else None

if any(valid_path(probe_start,g) for g in novel_goals):
    raise RuntimeError("Baseline already has navigation: inspect, don't modify assumptions.")
unreal.log(f"{WITNESS}_RED: current street has no engine route to either novel destination.")

vol=ED.spawn_actor_from_class(unreal.NavMeshBoundsVolume,v(0,320,55),unreal.Rotator(),False)
if not vol:
    raise RuntimeError("Unable to spawn native NavMeshBoundsVolume in lab copy.")
vol.set_actor_label("Recast street and homes - test bounds")
vol.set_actor_scale3d(v(14,7,3))
origin,extents=vol.get_actor_bounds(False)
unreal.log(f"{WITNESS}_VOLUME: location={origin} extents={extents}")
if min(extents.x,extents.y,extents.z)<10:
    raise RuntimeError("Volume was spawned without brush geometry.")
nav.on_navigation_bounds_updated(vol)
unreal.SystemLibrary.execute_console_command(w,"RebuildNavigation")

# Use actual front/side wall geometry center from locally tagged facade, not a goal on empty terrain.
walls=[a for a in ED.get_all_level_actors() if isinstance(a,unreal.StaticMeshActor) and "CIV_HOME_CAMILLE" in [str(t) for t in a.tags] and a.get_actor_location().y>415 and a.get_actor_scale3d().z>=2.6 and abs(a.get_actor_scale3d().x-.25)<.02]
if not walls:
    raise RuntimeError("No solid wall identified in copied collision geometry.")
wall=sorted(walls,key=lambda a:a.get_actor_location().x)[0].get_actor_location()
wall.z=12
time0=time.monotonic()
last=0.0
handle=None

def finish(marker):
    unreal.log(marker)
    if handle: unreal.unregister_slate_post_tick_callback(handle)
    unreal.SystemLibrary.quit_editor()

def wait(_dt):
    global last
    now=time.monotonic()
    if now-last<.5: return
    last=now
    try:
        paths=[valid_path(probe_start,g) for g in novel_goals]
        if all(paths):
            reject=project(wall,v(5,5,45)) is None
            if not reject:
                finish(f"{WITNESS}_FAIL: projection landed inside wall {wall}")
                return
            for dst,p in zip(novel_goals,paths):
                unreal.log(f"{WITNESS}_ROUTE: destination=({dst.x},{dst.y}) points={len(p.path_points)} length={p.get_path_length():.1f}")
            if not LEV.save_current_level():
                finish(f"{WITNESS}_FAIL: copy level save returned false.")
                return
            finish(f"{WITNESS}_PASS: both engine routes valid and solid wall rejected at x={wall.x} y={wall.y}; copy saved")
        elif now-time0>25:
            finish(f"{WITNESS}_FAIL: no full path generated; start={project(probe_start)} goals={[project(g) for g in novel_goals]}")
    except Exception as e:
        finish(f"{WITNESS}_FAIL: {type(e).__name__}: {e}")
handle=unreal.register_slate_post_tick_callback(wait)
unreal.EditorPythonScripting.set_keep_python_script_alive(True)

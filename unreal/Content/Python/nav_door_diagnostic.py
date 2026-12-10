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

door_home="CIV_HOME_LEONIE"
door_parts=[a for a in ED.get_all_level_actors() if door_home in [str(t) for t in a.tags]
            and any(str(t) in ("CIV_HOME_DOOR","CIV_HOME_HANDLE") for t in a.tags)]
assert len(door_parts)==2
door=next(a for a in door_parts if "CIV_HOME_DOOR" in [str(t) for t in a.tags])
p=door.get_actor_location()
outside=v(p.x,p.y-62.,12)
inside=v(p.x,p.y+132.,12)
hinge=(p.x-46.,p.y)
door_poses=[(a,a.get_actor_location(),a.get_actor_rotation()) for a in door_parts]

def position_door(angle):
    sn,cs=math.sin(math.radians(angle)),math.cos(math.radians(angle))
    for a,loc,rot in door_poses:
        dx,dy=loc.x-hinge[0],loc.y-hinge[1]
        a.set_actor_location(v(hinge[0]+cs*dx-sn*dy,hinge[1]+sn*dx+cs*dy,loc.z),False,True)
        a.set_actor_rotation(unreal.Rotator(pitch=rot.pitch,yaw=rot.yaw+angle,roll=rot.roll),True)
    unreal.SystemLibrary.execute_console_command(w,"RebuildNavigation")

volumes=[a for a in ED.get_all_level_actors() if isinstance(a,unreal.NavMeshBoundsVolume)]
assert len(volumes)==1,len(volumes)
for a in ED.get_all_level_actors():
    if isinstance(a,unreal.RecastNavMesh):
        for k in ("agent_radius","agent_height","runtime_generation","nav_mesh_resolution_params"):
            try: unreal.log(f"{WITNESS}_NAV_PARAM: {k} {a.get_editor_property(k)}")
            except Exception as e: unreal.log(f"{WITNESS}_NAV_PARAM: {k} ERR {e}")
phase=0
time0=time.monotonic()
last=0.0
handle=None

def finish(marker):
    unreal.log(marker)
    if handle: unreal.unregister_slate_post_tick_callback(handle)
    unreal.SystemLibrary.quit_editor()

def wait(_dt):
    global last,phase,time0
    now=time.monotonic()
    if now-last<.5 or now-time0<3.: return
    last=now
    try:
        path=valid_path(outside,inside)
        dirs=tuple((yy,bool(project(v(p.x,yy,12),v(8,8,50)))) for yy in (310,330,350,367,382,399,420,460,505))
        unreal.log(f"{WITNESS}_DOOR_{phase}: fullpath={bool(path)} outside={project(outside)} inside={project(inside)} centerline={dirs}")
        if phase==0:
            position_door(87)
            phase=1
            time0=now
        elif phase==1:
            position_door(0)
            phase=2
            time0=now
        else:
            finish(f"{WITNESS}_DOOR_END")
    except Exception as e:
        finish(f"{WITNESS}_FAIL: {type(e).__name__}: {e}")
handle=unreal.register_slate_post_tick_callback(wait)
unreal.EditorPythonScripting.set_keep_python_script_alive(True)

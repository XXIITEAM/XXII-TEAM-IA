from pathlib import Path
import time
import json
import unreal

ROOT=Path(unreal.Paths.get_project_file_path()).parent
if ROOT.name not in ("CivVilleLab","VilleJeannette"): raise RuntimeError("Only the isolated city project")
def loaded_world():
    return unreal.find_object(None,"/Game/VilleJeannette.VilleJeannette",unreal.World)

phase=0
last=0.
started=time.monotonic()
handle=None
def check(_):
    global phase,last
    now=time.monotonic()
    if now-last<1.6: return
    try:
        w=loaded_world()
        if w is None:
            if now-started>20.:
                unreal.log_error("CIV_VILLE_GAME_FAIL: map world not located")
                unreal.unregister_slate_post_tick_callback(handle)
            return
        pc=unreal.GameplayStatics.get_player_controller(w,0)
        if pc is None: return
        tags=lambda a: set(str(t) for t in a.tags) if a else set()
        targets=unreal.GameplayStatics.get_all_actors_of_class(w,unreal.CameraActor)
        if phase==0:
            focus=pc.get_view_target()
            if "CIV_VILLE_PANORAMA" not in tags(focus):
                raise RuntimeError(f"Expected panorama active; got {focus}.")
            n=unreal.NavigationSystemV1.get_navigation_system(w)
            def p(x,y,e=unreal.Vector(42,42,110)):
                return n.project_point_to_navigation(w,unreal.Vector(x,y,15),None,None,e)
            plan=json.loads((ROOT/"SourceData"/"ville-jeannette.json").read_bytes())
            river=plan["river"]
            xmid=river["center_x"]
            bridges=river["bridges"]
            def bridge_crossings(r):
                centers=[]
                for l,f in zip(r.path_points,r.path_points[1:]):
                    if min(l.x,f.x)<=xmid<max(l.x,f.x):
                        y=l.y+(f.y-l.y)*(xmid-l.x)/(f.x-l.x)
                        centers.extend((b["id"],y) for b in bridges if abs(y-b["center"][1])<=b["size"][1]/2)
                return centers
            for name,xy in (("arts",(13150,1150)),("council",(0,4528))):
                a,b=p(1120,220),p(*xy)
                if a is None or b is None: raise RuntimeError(f"Runtime nav lost projection for {name}.")
                r=n.find_path_to_location_synchronously(w,a,b)
                if not r or not r.is_valid() or r.is_partial(): raise RuntimeError(f"Runtime nav lost path for {name}.")
                unreal.log(f"CIV_VILLE_GAME_PATH: {name}; nodes={len(r.path_points)}")
                if name=="arts":
                    hits=bridge_crossings(r)
                    if not hits: raise RuntimeError("Agora-to-Rives did not cross a registered bridge.")
                    unreal.log(f"CIV_VILLE_GAME_CROSS: Agora to Rives {hits}")
            for br in bridges:
                bx,by=br["center"]
                aa,bb=p(bx-1610,by),p(bx+1590,by)
                found=n.find_path_to_location_synchronously(w,aa,bb) if aa is not None and bb is not None else None
                if not found or not found.is_valid() or found.is_partial() or not any(k==br["id"] for k,_ in bridge_crossings(found)):
                    raise RuntimeError(f"No full native route over {br['id']}.")
                unreal.log(f"CIV_VILLE_GAME_BRIDGE: {br['id']} verified at {bridge_crossings(found)}")
            if p(6510,890,unreal.Vector(10,10,75)) is not None: raise RuntimeError("water unexpectedly walkable.")
            unreal.log("CIV_VILLE_GAME_PANORAMA: expected orthographic camera active; water denied")
            unreal.SystemLibrary.execute_console_command(w,"HighResShot 1120x630")
        elif phase==1:
            detail=next(a for a in targets if "CIV_VILLE_MUNICIPAL_DETAIL" in tags(a))
            pc.set_view_target_with_blend(detail,0.0)
        elif phase==2:
            if "CIV_VILLE_MUNICIPAL_DETAIL" not in tags(pc.get_view_target()):
                raise RuntimeError("Detail camera did not become the view target.")
            unreal.log("CIV_VILLE_GAME_DETAIL: expected municipal camera active")
            unreal.SystemLibrary.execute_console_command(w,"HighResShot 1120x630")
        else:
            unreal.log("CIV_VILLE_GAME_READY: runtime loaded; both cameras and Recast route verified")
            unreal.unregister_slate_post_tick_callback(handle)
            unreal.SystemLibrary.execute_console_command(w,"quit")
        phase+=1
        last=now
    except Exception as e:
        unreal.log_error(f"CIV_VILLE_GAME_FAIL: {e!r}")
        unreal.unregister_slate_post_tick_callback(handle)
        if w: unreal.SystemLibrary.execute_console_command(w,"quit")
handle=unreal.register_slate_post_tick_callback(check)

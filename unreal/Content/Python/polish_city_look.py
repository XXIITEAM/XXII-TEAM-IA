from pathlib import Path
import sys
import unreal
sys.path.insert(0,str(Path(__file__).parent))
import build_ville_jeannette as city

root=Path(unreal.Paths.get_project_file_path()).parent
if root.name!="VilleJeannette": raise RuntimeError("Apply look only to the dedicated durable city copy.")
if not city.lev.load_level("/Game/VilleJeannette"): raise RuntimeError("Unable to load dedicated city")
tags=lambda a:set(str(t) for t in a.tags)
a=city.ed.get_all_level_actors()
pan=next(v for v in a if "CIV_VILLE_PANORAMA" in tags(v))
det=next(v for v in a if "CIV_VILLE_MUNICIPAL_DETAIL" in tags(v))
sun=next(v for v in a if v.get_actor_label()=="Soleil de ville")
sky=next(v for v in a if v.get_actor_label()=="Lumière ambiante")
if any("CIV_VILLE_BACKDROP" in tags(v) for v in a):
    raise RuntimeError("Preserve already polished city")
def component(actor, cls):
    obj=actor.get_component_by_class(cls)
    obj.modify(True)
    return obj
with unreal.ScopedEditorTransaction("VilleJeannette : cadrage et lumière"):
    c=component(pan,unreal.CameraComponent)
    c.set_editor_property("ortho_width",62160.)
    det.modify(True)
    v=unreal.Vector(-2350,-4780,6040)
    det.set_actor_location(v,False,True)
    det.set_actor_rotation(unreal.MathLibrary.find_look_at_rotation(v,unreal.Vector(0,3730,300)),True)
    component(det,unreal.CameraComponent).set_editor_property("ortho_width",5900.)
    sun.modify(True)
    sun.set_actor_rotation(unreal.Rotator(pitch=-54,yaw=43),True)
    component(sun,unreal.DirectionalLightComponent).set_editor_property("intensity",3.9)
    component(sky,unreal.SkyLightComponent).set_editor_property("intensity",.95)
    backdrop=city.block("Fond isolé non navigable",(0,0,-140),(175000,175000,20),"marteau",solid=False,tags=("CIV_VILLE_BACKDROP",),folder="Ville/Observation")
    backdrop.get_component_by_class(unreal.StaticMeshComponent).set_editor_property("cast_shadow",False)
    nav=unreal.NavigationSystemV1.get_navigation_system(city.ue.get_editor_world())
    if not nav: raise RuntimeError("Polish refuses to save without navigation")
if not city.lev.save_current_level(): raise RuntimeError("Polished city did not save")
unreal.log("CIV_VILLE_LOOK_READY: facade light, second camera, no-collision backdrop saved")

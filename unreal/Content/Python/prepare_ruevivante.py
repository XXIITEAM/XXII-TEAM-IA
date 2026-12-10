"""Create and tag the independent playable RueVivante map; never write RuePilote."""
from pathlib import Path
import runpy
import unreal

assert Path(unreal.Paths.get_project_file_path()).stem == "CivJeannette"
e = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
u = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
l = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
a = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
q = unreal.LevelSequenceEditorBlueprintLibrary
src, dst = "/Game/RuePilote", "/Game/RueVivante"
assert not l.is_in_play_in_editor()
assert e.does_asset_exist(src) and not e.does_asset_exist(dst), "Preserve any existing map"
assert not unreal.EditorLoadingAndSavingUtils.get_dirty_map_packages(), "Save current map changes before switching"
if q.get_current_level_sequence():
    q.close_level_sequence()
assert l.new_level_from_template(dst, src), "Unreal could not copy the existing project level"
assert u.get_editor_world().get_path_name().split(".")[0] == dst, "Wrong loaded level"
by_label={obj.get_actor_label():obj for obj in a.get_all_level_actors()}
items=(
    ("Camille","CivRueCamille","Camille"),
    ("L\u00e9onie","CivRueLeonie","Leonie"),
    ("Cam\u00e9ra isom\u00e9trique","CivRueCamera",None),
)
for label,tag,folder in items:
    obj=by_label.get(label)
    assert obj, "Missing actor in duplicated level: "+label
    obj.modify()
    tags=list(obj.get_editor_property("tags"))
    if unreal.Name(tag) not in tags:
        obj.set_editor_property("tags",tags+[unreal.Name(tag)])
    if folder:
        paths=e.list_assets("/Game/Civilisation/Port/"+folder,recursive=True)
        clips=[v for p in paths if isinstance((v:=e.load_asset(p)),unreal.AnimSequence)]
        assert len(clips)==1
        comp=obj.get_editor_property("skeletal_mesh_component")
        comp.modify()
        comp.set_animation_mode(unreal.AnimationMode.ANIMATION_SINGLE_NODE)
        comp.override_animation_data(clips[0],True,False,0,1.0)
assert l.save_current_level()
l.pilot_level_actor(by_label[items[-1][0]])
unreal.log("CIV_RUEVIVANTE_PREPARED=cloned and saved distinct level plus three runtime tags")
facade=Path(__file__).resolve().with_name("build_french_facades.py")
assert facade.is_file(), "Facade source not staged"
runpy.run_path(str(facade),run_name="__main__")

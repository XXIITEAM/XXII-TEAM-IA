from pathlib import Path
import math
import unreal

TAG="CIV_VILLE"
if Path(unreal.Paths.get_project_file_path()).parent.name not in ("CivVilleLab","VilleJeannette"):
    raise RuntimeError("Only the isolated CivVilleLab project is eligible.")
ed=unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
lev=unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
ue=unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
assets=unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
if not assets.does_asset_exist("/Game/VilleJeannette"):
    raise RuntimeError(TAG+"_RED: expected saved /Game/VilleJeannette is absent")
if not lev.load_level("/Game/VilleJeannette"):
    raise RuntimeError(TAG+"_FAIL: saved level did not reopen")
world=ue.get_editor_world()
tags=lambda a: set(str(t) for t in a.tags)
a=ed.get_all_level_actors()
panoramas=[x for x in a if "CIV_VILLE_PANORAMA" in tags(x)]
zones={t for x in a for t in tags(x) if t.startswith("CIV_DISTRICT_")}
if len(panoramas)!=1 or len(zones)!=5:
    raise RuntimeError(TAG+f"_FAIL: panorama count {len(panoramas)}, districts {sorted(zones)}")
unreal.log(TAG+f"_STRUCTURE: panorama {panoramas[0].get_actor_label()}; five districts {sorted(zones)}")

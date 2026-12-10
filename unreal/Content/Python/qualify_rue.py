"""Qualify the current RuePilote level, without deleting template data."""
import unreal

PROJECT = unreal.Paths.get_base_filename(unreal.Paths.get_project_file_path(), True)
if PROJECT != "CivJeannette":
    raise RuntimeError("Projet incorrect, modification annulée.")

actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
editor = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
assets = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)

def clip_for(folder):
    for path in sorted(assets.list_assets("/Game/Civilisation/Port/" + folder, recursive=True) or []):
        obj = assets.load_asset(path)
        if isinstance(obj, unreal.AnimSequence):
            return obj
    raise RuntimeError("Clip introuvable pour " + folder)

def run():
    world = editor.get_editor_world()
    if not world or world.get_path_name().split(".")[0] != "/Game/RuePilote":
        raise RuntimeError("Ouvrir RuePilote avant le correctif.")
    found = actors.get_all_level_actors()
    by_label = {a.get_actor_label(): a for a in found}
    desired = ["Camille", "Léonie", "Caméra isométrique", "Soleil de la rue", "Lumière ambiante"]
    if any(n not in by_label for n in desired):
        raise RuntimeError("Rue pilote incomplète ; aucune correction appliquée.")
    clips = {name: clip_for(folder) for name, folder in (("Camille", "Camille"), ("Léonie", "Leonie"))}
    with unreal.ScopedEditorTransaction("Civilisation : dégager la rue et préparer les poses"):
        for a in found:
            typ = a.get_class().get_name()
            if typ in {"Landscape","LandscapeStreamingProxy"}:
                a.modify()
                a.set_actor_hidden_in_game(True)
                a.set_actor_enable_collision(False)
                a.set_is_temporarily_hidden_in_editor(True)
                for c in a.get_components_by_class(unreal.PrimitiveComponent):
                    c.modify()
                    c.set_visibility(False, True)
            if typ in {"DirectionalLight", "SkyLight"} and a.get_actor_label() not in {"Soleil de la rue", "Lumière ambiante"}:
                a.modify()
                a.set_actor_hidden_in_game(True)
                for c in a.get_components_by_class(unreal.LightComponent):
                    c.modify()
                    c.set_visibility(False, True)
        for name, clip in clips.items():
            a = by_label[name]
            comp = a.get_editor_property("skeletal_mesh_component")
            a.modify(); comp.modify()
            comp.set_animation_mode(unreal.AnimationMode.ANIMATION_SINGLE_NODE)
            comp.override_animation_data(clip, True, False, 0.0, 1.0)
            comp.set_position(0.0, False)
        camera = by_label["Caméra isométrique"]
        camera.modify()
        camera.get_editor_property("camera_component").set_editor_property("ortho_width", 2920.0)
        levels.pilot_level_actor(camera)
        if not levels.save_current_level():
            raise RuntimeError("Corrigé mais non enregistré ; vérifier l'éditeur.")
    unreal.log("Rue pilote : terrain du modèle masqué, poses configurées et caméra pilotée. Lecture dynamique à vérifier.")

run()

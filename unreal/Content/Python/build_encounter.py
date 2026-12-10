"""CivJeannette: generate the editor-only authored RuePilote encounter."""
import unreal
from pathlib import Path

LEVEL = "/Game/RuePilote"
PORT = "/Game/Civilisation/Port"
DEST = "/Game/Civilisation"
NAME = "RuePilote_Trajets"
PATH = DEST + "/" + NAME
FRAMES = 401
ARRIVE = 108
DIALOGUE = (
    (120, 182, "Camille", "T'as vu ? Le caf\u00e9 a rouvert."),
    (182, 255, "L\u00e9onie", "\u00c0 l'odeur, j'aurais dit la boulangerie."),
    (255, 312, "Camille", "On entre v\u00e9rifier ?"),
    (312, 385, "L\u00e9onie", "Pour la science. Et pour le croissant."),
)
def require(cond, message):
    if not cond:
        raise RuntimeError(message)

def transform(binding, points):
    track = binding.add_track(unreal.MovieScene3DTransformTrack)
    section = track.add_section()
    section.set_range(0, FRAMES)
    channels = {str(c.channel_name): c for c in section.get_all_channels()}
    order = ("Location.X", "Location.Y", "Location.Z", "Rotation.X", "Rotation.Y", "Rotation.Z",
             "Scale.X", "Scale.Y", "Scale.Z")
    require(all(k in channels for k in order), "Unexpected transform channels: " + str(list(channels)))
    for f, values in points:
        for i, key in enumerate(order):
            channels[key].add_key(unreal.FrameNumber(f), float(values[i]), interpolation=unreal.MovieSceneKeyInterpolation.LINEAR)

def main():
    require(Path(unreal.Paths.get_project_file_path()).stem == "CivJeannette", "Wrong project")
    a = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    u = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    e = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
    world = u.get_editor_world()
    require(world and world.get_path_name().split(".")[0] == LEVEL, "Open RuePilote first")
    require(not e.does_asset_exist(PATH), "Encounter already exists; preserve the saved asset")
    labels = {obj.get_actor_label():obj for obj in a.get_all_level_actors()}
    names = ("Camille", "L\u00e9onie")
    cam = labels.get("Cam\u00e9ra isom\u00e9trique")
    require(cam and all(isinstance(labels.get(n), unreal.SkeletalMeshActor) for n in names), "The two cast actors and camera are required")
    clips = {}
    for n, folder in zip(names, ("Camille", "Leonie")):
        pool = [e.load_asset(p) for p in (e.list_assets(PORT + "/" + folder, recursive=True) or [])]
        matches = [v for v in pool if isinstance(v, unreal.AnimSequence)]
        require(len(matches)==1, "Expected exactly one pinned clip for " + folder)
        clips[n] = matches[0]
    seq = unreal.AssetToolsHelpers.get_asset_tools().create_asset(NAME, DEST, unreal.LevelSequence, unreal.LevelSequenceFactoryNew())
    require(seq, "Cannot create isolated demonstration sequence")
    seq.set_display_rate(unreal.FrameRate(24, 1))
    seq.set_playback_start(0)
    seq.set_playback_end(FRAMES)
    seq.set_view_range_start(0)
    seq.set_view_range_end(FRAMES / 24.0)

    camera = seq.add_possessable(cam)
    cut = seq.add_track(unreal.MovieSceneCameraCutTrack).add_section()
    cut.set_range(0, FRAMES)
    cut.set_camera_binding_id(unreal.MovieSceneSequenceExtensions.get_binding_id(seq, camera))
    for n, sx, ex, yaw in zip(names, (-630,630), (-85,85), (-90,90)):
        obj = labels[n]
        z, scale = obj.get_actor_location().z, obj.get_actor_scale3d()
        b = seq.add_possessable(obj)
        b.set_display_name(n + " - trajet")
        def position(x):
            return (x, 146, z, 0, 0, yaw, scale.x,scale.y,scale.z)
        transform(b, ((0,position(sx)),(ARRIVE,position(ex)),(FRAMES-1,position(ex))))
        anim = b.add_track(unreal.MovieSceneSkeletalAnimationTrack).add_section()
        anim.set_range(0, ARRIVE)
        p = anim.get_editor_property("params")
        p.set_editor_property("animation", clips[n])
        anim.set_editor_property("params", p)
    # Captions are spawned by the sequence alone, not added to the saved level.
    # Place them on the camera side of the diorama; same camera angle throughout.
    r = cam.get_actor_rotation()
    forward = unreal.MathLibrary.get_forward_vector(r)
    up = unreal.MathLibrary.get_up_vector(r)
    lower = unreal.Vector(50,-20,140) - forward*710 - up*505
    # Plane perpendicular to the lens; opposite forward points to the viewer.
    facing = unreal.MathLibrary.find_look_at_rotation(lower, lower-forward)
    caption_results = []
    for i, (start,end,speaker,line) in enumerate(DIALOGUE):
        scratch = None
        b = None
        try:
            scratch = a.spawn_actor_from_class(unreal.TextRenderActor, lower, facing, True)
            require(scratch, "Temporary caption template was not created")
            c = scratch.get_editor_property("text_render")
            c.set_text(speaker + " : " + line)
            c.set_horizontal_alignment(unreal.HorizTextAligment.EHTA_CENTER)
            c.set_world_size(41.0)
            c.set_text_render_color(unreal.Color(255,244,198,255) if speaker=="Camille" else unreal.Color(217,230,255,255))
            b = seq.add_spawnable_from_instance(scratch)
            require(b.is_valid(), "Caption binding unavailable")
            b.set_display_name("Dialogue %d - %s"%(i+1,speaker))
            tracks = b.find_tracks_by_type(unreal.MovieSceneSpawnTrack)
            sp = tracks[0] if tracks else b.add_track(unreal.MovieSceneSpawnTrack)
            sections = sp.get_sections()
            sec = sections[0] if sections else sp.add_section()
            sec.set_range(start,end)
            for ch in sec.get_all_channels():
                if isinstance(ch,unreal.MovieSceneScriptingBoolChannel):
                    ch.set_default(True)
            transform(b, ((0,(lower.x,lower.y,lower.z,facing.roll,facing.pitch,facing.yaw,1.4,1.4,1.4)),))
            caption_results.append(speaker)
        except Exception as exc:
            if b and b.is_valid():
                b.remove()
            unreal.log_warning("CIV_ENCOUNTER_CAPTION_FAILED=%d %s"%(i+1, exc))
        finally:
            if scratch:
                a.destroy_actor(scratch)
    require(e.save_loaded_asset(seq, only_if_is_dirty=False), "The sequence was not saved")
    q = unreal.LevelSequenceEditorBlueprintLibrary
    require(q.open_level_sequence(seq), "Saved, but the timeline did not open")
    q.set_current_time(0)
    unreal.log("CIV_ENCOUNTER_READY=24fps; frames=%d; move=0-%d; captions=%d; source=%s"%(FRAMES, ARRIVE,len(caption_results),PATH))

main()

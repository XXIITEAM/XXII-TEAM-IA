"""Build the first CivJeannette block after the pinned GLB imports."""
import unreal

LEVEL = "/Game/Civilisation/Maps/RuePilote"
PORT = "/Game/Civilisation/Port"

def run():
    if unreal.Paths.get_base_filename(unreal.Paths.get_project_file_path(), True) != "CivJeannette":
        raise RuntimeError("Projet incorrect ; aucune scène modifiée.")
    files = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
    lev = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    editor = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)

    def first(folder, cls):
        for path in sorted(files.list_assets(PORT + "/" + folder, recursive=True) or []):
            obj = files.load_asset(path)
            if isinstance(obj, cls):
                return obj
        raise RuntimeError("Import manquant : " + folder + "/" + cls.__name__)

    models = {
        "maison": first("MaisonNormande", unreal.StaticMesh),
        "cafe": first("CafeNormand", unreal.StaticMesh),
        "camille": first("Camille", unreal.SkeletalMesh),
        "leonie": first("Leonie", unreal.SkeletalMesh),
        "marche_camille": first("Camille", unreal.AnimSequence),
        "marche_leonie": first("Leonie", unreal.AnimSequence),
    }
    loc = unreal.Vector(1470, -1730, 1440)
    look = unreal.MathLibrary.find_look_at_rotation(loc, unreal.Vector(50, -20, 140))
    if files.does_asset_exist(LEVEL):
        if not lev.load_level(LEVEL):
            raise RuntimeError("La carte existante n'a pas pu être ouverte.")
        if any(a.get_actor_label() == "Caméra isométrique" for a in actors.get_all_level_actors()):
            editor.set_level_viewport_camera_info(loc, look)
            unreal.log("RuePilote déjà montée ; ouverte sans écraser d'édition.")
            return
    elif not lev.new_level(LEVEL):
        raise RuntimeError("Création de RuePilote refusée ou annulée.")

    def spawn(cls, label, p, rot=None):
        a = actors.spawn_actor_from_class(cls, unreal.Vector(*p), rot or unreal.Rotator(), False)
        if not a:
            raise RuntimeError("Acteur non créé : " + label)
        a.set_actor_label(label)
        return a

    def color(name, rgb):
        path = "/Game/Civilisation/Materials/" + name
        old = files.load_asset(path) if files.does_asset_exist(path) else None
        if old:
            return old
        mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
            name, "/Game/Civilisation/Materials", unreal.Material, unreal.MaterialFactoryNew())
        exp = unreal.MaterialEditingLibrary.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -320, 0)
        exp.set_editor_property("constant", unreal.LinearColor(*rgb, 1))
        unreal.MaterialEditingLibrary.connect_material_property(exp, "", unreal.MaterialProperty.MP_BASE_COLOR)
        unreal.MaterialEditingLibrary.recompile_material(mat)
        files.save_loaded_asset(mat, only_if_is_dirty=False)
        return mat

    cube = files.load_asset("/Engine/BasicShapes/Cube.Cube")
    grass = color("M_Parcelle", (.085, .19, .12))
    asphalt = color("M_Chaussee", (.045, .059, .061))
    sidewalk = color("M_Trottoir", (.48, .41, .30))
    stripe = color("M_Marquage", (.73, .63, .37))

    def slab(label, p, s, mat):
        a = spawn(unreal.StaticMeshActor, label, p)
        c = a.get_editor_property("static_mesh_component")
        c.set_static_mesh(cube);c.set_material(0,mat)
        a.set_actor_scale3d(unreal.Vector(*s))
        return a

    slab("Parcelle", (0,0,-13), (31,23,.20), grass)
    slab("Chaussée", (0,-105,-4), (25,3.8,.08), asphalt)
    slab("Trottoir nord", (0,140,0), (25,1.05,.10), sidewalk)
    slab("Trottoir sud", (0,-355,0), (25,.9,.10), sidewalk)
    for i in range(-9, 10, 2):
        slab("Marquage "+str(i), (i*100,-105,1), (.80,.052,.025), stripe)

    def place(asset, label, p, desired_height, yaw=0, motion=None):
        char = isinstance(asset, unreal.SkeletalMesh)
        a = spawn(unreal.SkeletalMeshActor if char else unreal.StaticMeshActor, label, p, unreal.Rotator(yaw=yaw))
        c = a.get_editor_property("skeletal_mesh_component" if char else "static_mesh_component")
        if char:
            c.set_skeletal_mesh_asset(asset)
        else:
            c.set_static_mesh(asset)
        origin, ext, _ = unreal.SystemLibrary.get_component_bounds(c)
        height = ext.z*2
        if height > .1:
            scale = desired_height/height
            a.set_actor_scale3d(unreal.Vector(scale,scale,scale))
            origin, ext, _ = unreal.SystemLibrary.get_component_bounds(c)
            now = a.get_actor_location()
            a.set_actor_location(unreal.Vector(now.x,now.y, now.z+p[2]-(origin.z-ext.z)),False,False)
        if motion:
            c.set_animation_mode(unreal.AnimationMode.ANIMATION_SINGLE_NODE)
            c.set_animation(motion)
        return a

    place(models["maison"], "Maison normande", (-415,445,5), 525)
    place(models["cafe"], "Café normand", (420,435,5), 460)
    place(models["camille"], "Camille", (-365,146,7), 174, 90, models["marche_camille"])
    place(models["leonie"], "Léonie", (320,-355,7), 166, -90, models["marche_leonie"])
    sun = spawn(unreal.DirectionalLight, "Soleil de la rue", (-600,-400,1100),unreal.Rotator(pitch=-45,yaw=35))
    sky = spawn(unreal.SkyLight, "Lumière ambiante", (0,0,500))
    camera = spawn(unreal.CameraActor, "Caméra isométrique", (loc.x,loc.y,loc.z), look)
    lens = camera.get_editor_property("camera_component")
    lens.set_editor_property("projection_mode", unreal.CameraProjectionMode.ORTHOGRAPHIC)
    lens.set_editor_property("ortho_width", 2450)
    editor.set_level_viewport_camera_info(loc,look)
    if not lev.save_current_level():
        raise RuntimeError("RuePilote visible mais non enregistrée.")
    unreal.log("RuePilote enregistrée ; vérifier l'aspect et la lecture des clips dans Unreal.")

run()

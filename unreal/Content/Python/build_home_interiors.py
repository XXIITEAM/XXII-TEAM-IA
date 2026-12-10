"""Furnish RueVivante's two homes and tag actors for the runtime observer cutaway."""
from pathlib import Path
import unreal

LEVEL = "/Game/RueVivante"
FACADE = unreal.Name("CIV_RUE_VIVANTE_FACADES_V1")
INTERIOR = unreal.Name("CIV_HOME_FURNITURE")
HOME_CUT = unreal.Name("CIV_HOME_CUT")
HOME_DOOR = unreal.Name("CIV_HOME_DOOR")
HOME_HANDLE = unreal.Name("CIV_HOME_HANDLE")
ROOMS = (
    ("CIV_HOME_CAMILLE", -480, 790, 302, "Sauce", "TapisBrique"),
    ("CIV_HOME_LEONIE", 445, 655, 555, "Gauloise", "TapisBleu"),
)
COLORS = {
    "Chene": (.32, .19, .093), "Noyer": (.13, .073, .045),
    "Sauce": (.19, .31, .19), "Gauloise": (.13, .24, .33), "Lin": (.72, .59, .42),
    "TapisBrique": (.33, .11, .073), "TapisBleu": (.16, .27, .33),
    "Terre": (.44,.18,.073), "Vert": (.09,.28,.13), "Laiton": (.43,.29,.12),
}

def plan(x, cloth, rug):
    # All furniture stays out of the 110 cm wide entrance corridor.
    return [
        ("parquet", (x,541,-1.7), (515,365,2), "Chene", False),
        ("tapis", (x-175,540,1), (174,210,3), rug, False),
        ("canapé · assise", (x-239,540,41), (76,191,35), cloth, True),
        ("canapé · dossier", (x-277,540,65), (16,191,70), cloth, True),
        ("canapé · accoudoir", (x-240,635,52), (75,16,55), cloth, True),
        ("canapé · accoudoir", (x-240,445,52), (75,16,55), cloth, True),
        ("coussin en lin",(x-228,509,63),(35,38,12),"Lin",False),
        ("coussin en lin",(x-232,573,63),(35,38,12),"Lin",False),
        ("table basse", (x-139,544,39), (73,105,9), "Noyer", True),
        ("pied de table basse",(x-161,518,19),(11,11,38),"Noyer",True),
        ("pied de table basse",(x-114,569,19),(11,11,38),"Noyer",True),
        ("livre",(x-147,552,46),(26,16,5),"Lin",False),
        ("table repas · plateau", (x+154,556,78),(105,103,10),"Chene",True),
        ("table repas · pied",(x+154,556,36),(26,26,72),"Noyer",True),
        ("chaise · assise",(x+229,557,46),(42,45,10),cloth,True),
        ("chaise · dossier",(x+250,557,70),(9,45,58),cloth,True),
        ("chaise · assise",(x+82,557,46),(42,45,10),cloth,True),
        ("chaise · dossier",(x+62,557,70),(9,45,58),cloth,True),
        ("buffet", (x+162,687,58),(170,46,116),"Noyer",True),
        ("boutons du buffet",(x+165,663,63),(46,3,6),"Laiton",False),
        ("pot", (x+195,692,127),(25,25,24),"Terre",False),
        ("plante", (x+195,692,151),(35,34,32),"Vert",False),
        ("lampadaire · pied",(x-234,665,80),(8,8,157),"Laiton",False),
        ("lampadaire · abat-jour",(x-234,665,160),(37,37,29),"Lin",False),
    ]

def classify(actor, x, width, eave):
    label = actor.get_actor_label().casefold()
    p = actor.get_actor_location()
    scale = actor.get_actor_scale3d()
    front = 305 < p.y < 383
    # Tolerate older saved local labels read through a legacy Windows code page.
    door = label.endswith("porte en retrait") or (abs(p.y-372)<2 and abs(scale.z-2.15)<.02 and abs(scale.x-.94)<.02)
    handle = (abs(p.y-368)<2 and abs(p.x-(x+32))<2 and abs(p.z-102)<2 and scale.x<.11)
    right_wall = p.y > 410 and abs(p.x-(x+width/2-12.5))<2 and abs(scale.x-.25)<.02
    roof = p.z >= eave - 2
    return front or right_wall or roof, door, handle

def build():
    if Path(unreal.Paths.get_project_file_path()).stem != "CivJeannette":
        raise RuntimeError("Projet attendu : CivJeannette.")
    ue = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    if ue.get_editor_world().get_path_name().split(".")[0] != LEVEL:
        raise RuntimeError("Ouvrir RueVivante avant de meubler.")
    ed = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    files = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
    lev = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    all_actors = ed.get_all_level_actors()
    if any(INTERIOR in a.tags for a in all_actors):
        raise RuntimeError("Meubles existants : édition locale préservée.")
    exterior = [a for a in all_actors if FACADE in a.tags]
    if len(exterior) < 100:
        raise RuntimeError("Ne meubler qu'après génération des deux façades.")
    part_sets = []
    for key,x,width,eave,cloth,rug in ROOMS:
        matches = [(a, classify(a,x,width,eave)) for a in exterior
                   if abs(a.get_actor_location().x-x) < width/2+40]
        if len([a for a, tags in matches if tags[1]]) != 1 or len([a for a, tags in matches if tags[2]]) != 1:
            raise RuntimeError("Attendu une porte et une poignée : " + key)
        part_sets.append((unreal.Name(key), matches, plan(x,cloth,rug)))
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    cube = files.load_asset("/Engine/BasicShapes/Cube.Cube")
    mats = {}
    folder = "/Game/Civilisation/RueVivante/Materials"
    for color,rgb in COLORS.items():
        name = "M_Interieur_" + color
        path = folder + "/" + name
        mat = files.load_asset(path) if files.does_asset_exist(path) else None
        if not mat:
            mat = tools.create_asset(name,folder,unreal.Material,unreal.MaterialFactoryNew())
            if not mat:
                raise RuntimeError("Matériau non créé : " + color)
            n = unreal.MaterialEditingLibrary.create_material_expression(
                mat,unreal.MaterialExpressionConstant3Vector,-320,0)
            n.set_editor_property("constant",unreal.LinearColor(*rgb,1))
            unreal.MaterialEditingLibrary.connect_material_property(n,"",unreal.MaterialProperty.MP_BASE_COLOR)
            unreal.MaterialEditingLibrary.recompile_material(mat)
            if not files.save_loaded_asset(mat,only_if_is_dirty=False):
                raise RuntimeError("Matériau non sauvegardé : " + color)
        mats[color]=mat
    spawned=[]; changes=[]
    try:
        for home,matches,layout in part_sets:
            for a,(cut,door,handle) in matches:
                original=list(a.tags)
                tags=[home]+([HOME_CUT] if cut else [])+([HOME_DOOR] if door else [])+([HOME_HANDLE] if handle else [])
                tags=[t for t in tags if t not in original]
                changes.append((a,original))
                a.modify()
                a.set_editor_property("tags", original + tags)
                if door or handle:
                    component = a.get_editor_property("static_mesh_component")
                    component.modify()
                    component.set_mobility(unreal.ComponentMobility.MOVABLE)
            for name,p,size,color,solid in layout:
                if solid and abs(p[0]-(-480 if str(home).endswith("CAMILLE") else 445)) - size[0]/2 < 55:
                    raise RuntimeError("Meuble dans le couloir : " + name)
                a=ed.spawn_actor_from_class(unreal.StaticMeshActor,unreal.Vector(*p),unreal.Rotator(),False)
                if not a:
                    raise RuntimeError("Meuble non créé : " + name)
                spawned.append(a)
                a.set_actor_label(name)
                a.set_folder_path(unreal.Name("RueVivante/Interieurs/" + str(home)))
                a.tags=[home,INTERIOR]
                c=a.get_editor_property("static_mesh_component")
                c.set_static_mesh(cube)
                c.set_material(0,mats[color])
                if not solid:
                    c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
                a.set_actor_scale3d(unreal.Vector(*(v/100 for v in size)))
        if not lev.save_current_level():
            raise RuntimeError("Les intérieurs n’ont pas pu être sauvegardés.")
    except Exception:
        for a in reversed(spawned):
            ed.destroy_actor(a)
        for a,tags in changes:
            a.set_editor_property("tags", tags)
        raise
    unreal.log("CIV_HOME_INTERIORS_READY: two homes, %d furniture pieces; 2 doors and cutaway tagged." % len(spawned))

if __name__ == "__main__":
    build()

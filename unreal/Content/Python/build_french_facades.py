"""Build two measured, original French facades on the RueVivante trial map only."""
from math import atan, cos, degrees, radians, sin
from pathlib import Path
import unreal

LEVEL = "/Game/RueVivante"
MATERIALS = "/Game/Civilisation/RueVivante/Materials"
TAG = unreal.Name("CIV_RUE_VIVANTE_FACADES_V1")
DOOR_W, DOOR_H = 100, 215
FRONT = 340
HUMAN_HEIGHTS = (174, 166)
HOMES = (
    dict(name="Longère cauchoise", x=-480, width=790, depth=430, eave=302,
         roof_rise=152, storeys=1, wall="crepi", roof="ardoise", trim="brique", shutter="vert"),
    dict(name="Maison de bourg", x=445, width=655, depth=405, eave=555,
         roof_rise=144, storeys=2, wall="calcaire", roof="tuile", trim="pierre", shutter="bleu"),
)
PALETTE = {
    "crepi": (.72, .63, .48), "calcaire": (.83, .75, .59), "pierre": (.56, .50, .39),
    "ardoise": (.064, .085, .107), "tuile": (.31, .092, .04), "brique": (.43, .16, .08),
    "vert": (.11, .26, .21), "bleu": (.12, .23, .36), "vitre": (.033, .096, .135),
    "bois": (.055, .035, .025), "metal": (.15, .16, .17), "laiton": (.52, .33, .10),
}

def validate_dimensions():
    assert DOOR_H - max(HUMAN_HEIGHTS) >= 35 and DOOR_W >= 90
    assert all(260 <= h["eave"] / h["storeys"] <= 320 for h in HOMES)
    assert all(h["eave"] > DOOR_H + 60 for h in HOMES)
    left, right = HOMES
    assert (right["x"] - right["width"]/2) - (left["x"] + left["width"]/2) >= 150
    assert FRONT - 225 >= 100

def build():
    validate_dimensions()
    if Path(unreal.Paths.get_project_file_path()).stem != "CivJeannette":
        raise RuntimeError("Projet attendu : CivJeannette.")
    ed = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    if ed.get_editor_world().get_path_name().split(".")[0] != LEVEL:
        raise RuntimeError("Ouvrir RueVivante. RuePilote ne doit pas être modifiée.")
    files = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
    actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    level = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    previous = [a for a in actors.get_all_level_actors() if TAG in a.tags]
    if previous:
        raise RuntimeError("Façades déjà présentes ; édition locale préservée.")
    def is_legacy_house(actor):
        if not isinstance(actor, unreal.StaticMeshActor):
            return False
        mesh = actor.get_editor_property("static_mesh_component").get_editor_property("static_mesh")
        if not mesh:
            return False
        path = mesh.get_path_name()
        return any(path.startswith("/Game/Civilisation/Port/" + folder + "/")
                   for folder in ("MaisonNormande", "CafeNormand"))

    originals = [a for a in actors.get_all_level_actors() if is_legacy_house(a)]
    cube = files.load_asset("/Engine/BasicShapes/Cube.Cube")
    if not cube:
        raise RuntimeError("Forme de base Unreal indisponible.")
    mats = {}
    for key, rgb in PALETTE.items():
        name = "M_Rue_" + key
        path = MATERIALS + "/" + name
        mat = files.load_asset(path) if files.does_asset_exist(path) else None
        if not mat:
            mat = tools.create_asset(name, MATERIALS, unreal.Material, unreal.MaterialFactoryNew())
            if not mat:
                raise RuntimeError("Matériau non créé : " + name)
            node = unreal.MaterialEditingLibrary.create_material_expression(
                mat, unreal.MaterialExpressionConstant3Vector, -320, 0)
            node.set_editor_property("constant", unreal.LinearColor(*rgb, 1))
            unreal.MaterialEditingLibrary.connect_material_property(
                node, "", unreal.MaterialProperty.MP_BASE_COLOR)
            unreal.MaterialEditingLibrary.recompile_material(mat)
            if not files.save_loaded_asset(mat, only_if_is_dirty=False):
                raise RuntimeError("Matériau non enregistré : " + name)
        mats[key] = mat
    created = []
    active_home = ""

    def box(part, p, size, material, roll=0, collision=False):
        a = actors.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*p),
                                          unreal.Rotator(roll=roll), False)
        if not a:
            raise RuntimeError("Pièce non créée : " + part)
        created.append(a)
        a.set_actor_label(active_home + " · " + part)
        a.tags = [TAG]
        a.set_folder_path(unreal.Name("RueVivante/Façades/" + active_home))
        c = a.get_editor_property("static_mesh_component")
        c.set_static_mesh(cube)
        c.set_material(0, mats[material])
        if not collision:
            c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
        a.set_actor_scale3d(unreal.Vector(*(v/100 for v in size)))
        return a

    try:
        for h in HOMES:
            active_home = h["name"]
            x, w, depth, eave, rise = (h[k] for k in ("x", "width", "depth", "eave", "roof_rise"))
            y, back = FRONT, FRONT + depth
            wall, trim, shutter = (h[k] for k in ("wall", "trim", "shutter"))
            z0 = -3
            # Recessed front entrance: two separate walls leave a real 100 x 215 cm opening.
            flank = (w-DOOR_W)/2
            for sign in (-1, 1):
                box("mur avant", (x+sign*(DOOR_W+flank)/2,y,z0+eave/2),
                    (flank,25,eave),wall,collision=True)
                box("mur latéral", (x+sign*(w/2-12.5),y+depth/2,z0+eave/2),
                    (25,depth,eave),wall,collision=True)
                box("soubassement", (x+sign*(DOOR_W+flank)/2,y-14,z0+17),
                    (flank,6,34),trim)
            box("mur arrière", (x,back,z0+eave/2),(w,25,eave),wall,collision=True)
            box("linteau porteur", (x,y,z0+(DOOR_H+eave)/2),
                (DOOR_W,25,eave-DOOR_H),wall,collision=True)
            box("plancher", (x,y+depth/2,z0-2),(w,depth,4),"pierre",collision=True)
            box("porte en retrait", (x,y+32,z0+DOOR_H/2),(94,5,DOOR_H),shutter)
            box("poignée", (x+32,y+28,102),(9,6,6),"laiton")
            for sign in (-1,1):
                box("jambage", (x+sign*56,y-15,z0+DOOR_H/2),(12,8,DOOR_H),trim)
            box("haut de porte", (x,y-15,z0+DOOR_H+7),(124,9,14),trim)
            box("seuil", (x,y-33,1),(125,44,8),"pierre")
            box("allée", (x,273,-2),(114,104,4),"pierre")
            # Street-facing fenestration: lintels, sill, glowing frames and shutters.
            for floor in range(h["storeys"]):
                for sign in (-1,1):
                    wx, wz = x + sign*w*.28, 161 + floor*254
                    box("cadre", (wx,y-15,wz),(108,8,139),trim)
                    box("fenêtre", (wx,y-21,wz),(83,5,112),"vitre")
                    box("croisée verticale",(wx,y-25,wz),(5,5,112),"pierre")
                    box("croisée horizontale",(wx,y-25,wz),(83,5,5),"pierre")
                    box("appui", (wx,y-24,wz-69),(119,25,9),trim)
                    for side in (-1,1):
                        sx = wx + side*75
                        box("volet", (sx,y-21,wz),(34,8,125),shutter)
                        for off in (-40,0,40):
                            box("traverse de volet",(sx,y-26,wz+off),(32,4,4),"bois")
            if h["storeys"] == 2:
                box("bandeau d’étage",(x,y-16,282),(w,12,16),trim)
            # Pitched roof ridge runs along the street. Roof overhang plus filled side gables.
            angle = degrees(atan(rise/(depth/2)))
            slope = (depth/2)/cos(radians(angle))
            extend = 33
            for sign in (-1,1):
                box("versant", (x,y+depth/2+sign*(depth/4+extend*cos(radians(angle))/2),
                                z0+eave+rise/2-extend*sin(radians(angle))/2),
                    (w+68,slope+extend+4,13),h["roof"],roll=sign*angle)
            box("faîtage",(x,y+depth/2,z0+eave+rise),(w+68,18,16),h["roof"])
            for side in (-1,1):
                edge = x+side*(w/2-12.5)
                for k in range(10):
                    low = k*rise/10
                    high = (k+1)*rise/10
                    span = depth*(1-high/rise)
                    if span>0:
                        box("pignon", (edge,y+depth/2,z0+eave+(low+high)/2),
                            (25,span+1,high-low+1),wall)
            cx = x + .24*w
            box("cheminée",(cx,y+depth*.59,z0+eave+rise+10),(53,44,155),trim)
            box("chapeau de cheminée",(cx,y+depth*.59,z0+eave+rise+91),(65,56,11),h["roof"])
            # Physical mailbox; agent reaches the point ahead of it, not its solid geometry.
            box("pied de boîte", (x+33,225,47),(8,8,100),"metal")
            box("boîte aux lettres", (x+33,225,109),(39,29,25),shutter)
            box("fente de boîte", (x+33,209,111),(26,4,4),"bois")
            box("plaque de numéro",(x-82,y-16,170),(24,7,18),"bleu")
        for a in originals:
            a.set_is_temporarily_hidden_in_editor(True)
            a.set_actor_hidden_in_game(True)
            a.get_editor_property("static_mesh_component").set_visibility(False, True)
            a.set_actor_enable_collision(False)
        if not level.save_current_level():
            raise RuntimeError("RueVivante n’a pas pu être enregistrée.")
    except Exception:
        for a in reversed(created):
            actors.destroy_actor(a)
        for a in originals:
            a.set_is_temporarily_hidden_in_editor(False)
            a.set_actor_hidden_in_game(False)
            a.get_editor_property("static_mesh_component").set_visibility(True, True)
            a.set_actor_enable_collision(True)
        raise
    unreal.log("CIV_FACADES_READY: %d pieces; entrances=%dx%dcm; eaves=302/555cm" %
               (len(created), DOOR_W, DOOR_H))

if __name__ == "__main__":
    build()

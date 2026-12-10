"""Import the four pinned private GLBs into the isolated Civilization project.

Run inside this Unreal Editor. Does not download, replace or delete assets.
"""
import hashlib
import json
from pathlib import Path
import unreal

PROJECT = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()))
TARGET = "/Game/Civilisation/Port"
ASSETS = {
    "maison-normande.glb": ("MaisonNormande", "30e08310dc0ffbe7ff44da2fc305094806b647dc902bc67d1c880758c0338ce3", {"StaticMesh"}),
    "cafe-normand.glb": ("CafeNormand", "2a3a14008ce2a9cb680e056c7384f3b3a78dd9a7bb2ace7143f05e136eaf3e42", {"StaticMesh"}),
    "camille-marche.glb": ("Camille", "1f86bd1dbeedbe28f7f72ed9388a4c1ed99ce9ecb989efa6a865ce1c88bf0072", {"SkeletalMesh", "AnimSequence"}),
    "leonie-marche.glb": ("Leonie", "fdc4685e827264cd651f4f51f1478ca047ffbd38e54d1585429101474cfb5ec6", {"SkeletalMesh", "AnimSequence"}),
}

def run():
    if unreal.Paths.get_base_filename(unreal.Paths.get_project_file_path(), True) != "CivJeannette":
        raise RuntimeError("Ce script est réservé à CivJeannette.")
    for name, (_, digest, _) in ASSETS.items():
        path = PROJECT / "SourceAssets" / name
        if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise RuntimeError("Fichier local absent ou différent du lot validé : " + name)
    editor = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
    receipts = []
    for name, (folder, _, required) in ASSETS.items():
        target = TARGET + "/" + folder
        previous = editor.list_assets(target, recursive=True) if editor.does_directory_exist(target) else []
        if not previous:
            task = unreal.AssetImportTask()
            for key, value in {
                "filename": str(PROJECT / "SourceAssets" / name),
                "destination_path": target,
                "automated": True,
                "replace_existing": False,
                "save": True,
            }.items():
                task.set_editor_property(key, value)
            unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
        assets = {}
        for path in editor.list_assets(target, recursive=True):
            obj = editor.load_asset(path)
            if obj:
                assets[path] = obj.get_class().get_name()
        receipts.append({"source": name, "destination": target, "assets": assets, "missing": sorted(required.difference(assets.values()))})
    destination = PROJECT / "Saved" / "CivilisationImport.json"
    destination.parent.mkdir(exist_ok=True)
    destination.write_text(json.dumps(receipts, ensure_ascii=False, indent=2), encoding="utf-8")
    if any(row["missing"] for row in receipts):
        raise RuntimeError("Import partiel, voir Saved/CivilisationImport.json.")
    unreal.log("Civilisation : quatre imports vérifiés. Lecture en scène encore à tester.")

run()

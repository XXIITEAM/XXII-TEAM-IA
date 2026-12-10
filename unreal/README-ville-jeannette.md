# VilleJeannette: atlas integration in Unreal Engine 5.9

City shell only: five districts, 35 canonically named locations, public places, an east river and two bridges. The fully modelled Hôtel de ville uses the independent city_civic module. Other locations are architectural shell primitives, not functional interiors. No residents, NPC behaviors, simulated records, connected services or generated transaction data.

Use a separate reversible Unreal project directory named CivVilleLab or VilleJeannette. Enable PythonScriptPlugin and EditorScriptingUtilities, and place the pinned atlas at SourceData/ville-jeannette.json. Keep build_ville_jeannette.py next to city_civic.py; both create content only inside /Game/VilleJeannette and /Game/Civilisation/Ville/Materials in the isolated project. The generator refuses to replace an already generated city. Build with UnrealEditor-Cmd.exe PROJECT -RenderOffscreen -unattended -ExecutePythonScript=ABSOLUTE_BUILDER_SCRIPT. Do not use -nullrhi for material compilation.

The build checks engine-calculated paths to the four surrounding districts and through the Hôtel de ville, rejects a projection onto open river, then saves the level. It saves panorama and municipal detail cameras. The panorama auto-activates on startup:
UnrealEditor.exe PROJECT /Game/VilleJeannette -game -windowed

The optional editor structure verifier expects a saved city. The game verifier runs through the actual standalone entry and is scoped to a dedicated city project. It checks both runtime camera views, room routes, rejection of the river surface, and both Recast bridge crossings. `polish_city_look.py` is a one-off migration only for a copy built before the final look; new builds already contain the corrected framing and sun. Exact atlas data is maintained separately from this source-only bundle.

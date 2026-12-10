# RueVivante: Recast navigation candidate

Source-only. Requires Unreal Engine 5.9 and the previously prepared RueVivante scene
with the two doors and furniture. Does not include maps, meshes, binary, personal
or connected data. Use a disposable separate copy named CivRueNavLab; do not
overwrite the earlier qualified level while testing.

1. Copy the project descriptor, Config and Content to that separate directory.
2. Merge only the settings in Recast-RueVivante.ini into the copy's DefaultEngine.ini.
3. Run prepare_nav_level.py in the copy with UnrealEditor-Cmd.exe -nullrhi 
   -unattended -ExecutePythonScript=ABSOLUTE_SCRIPT_PATH. It prepares a world
   bounds volume and tests two arbitrary XY goals plus one solid wall, then saves
   the copy only. Its initial failing baseline deliberately expects no installed NavMesh.
4. Compile the plugin using UnrealBuildTool UnrealEditor Win64 Development
   against the exact engine. Place it in the copy under Plugins/CivRueRuntime.
5. UnrealEditor.exe ABSOLUTE_COPY_UPROJECT /Game/RueVivante -game -windowed.
   Optional flags: -CivRueSeed=90312 and -CivRueVisualQA for three engine frames.
   Logs remain local in Saved/Logs/RueVivante_*.jsonl.

Promenade samples agent-local candidate coordinates and Recast generates the
full path from geometry; goals are not authored routes. Interaction points are
still part of the two-home prototype, not a city-wide data model. Other goals use
the same navigation query. The physical door opens before a full path is
accepted, and the capsule sweep stops on physical obstacles. There is no
legacy route fallback. This is local gameplay, not autonomous LLM agents.

# RueVivante — local standalone demo

This source-only bundle contains a runtime UE plugin and an editor preparation script.
It deliberately contains no GLB, binary, map, uasset, private data, or connected service.

1. In CivJeannette (verified Unreal Engine 5.9.0, installed Windows build 61469031), prepare and save the qualified `/Game/RuePilote` map and imported walking assets using the existing project scripts.
2. Place the plugin under `unreal/Plugins/CivRueRuntime` and compile a Development Editor Win64 module for the exact Unreal build. The plugin can also be compiled independently using Epic's RunUAT BuildPlugin. Only its Development Editor target was exercised here.
3. Put `prepare_ruevivante.py` next to the repository's `build_french_facades.py` under `unreal/Content/Python`. With RuePilote saved, use the Unreal editor command `py "<absolute path>/prepare_ruevivante.py"`. It creates a separate `/Game/RueVivante` map and refuses to replace an existing map.
4. With /Game/RueVivante open and no standalone process locking it, run the sibling repository script build_home_interiors.py with its external-actor persistence fix. Then launch `UnrealEditor.exe "<absolute path>/CivJeannette.uproject" /Game/RueVivante -game -windowed`. For a known QA run, add `-CivRueSeed=90312`. The two independent random streams normally start from a varying seed.
5. The local run trace is `unreal/Saved/Logs/RueVivante_*.jsonl`: destinations, arrivals, physical mailbox checks, offers, independent replies or non-replies, real door/entry/exit state, chosen indoor activities, and camera cutaways.

This Early prototype uses authored sidewalk and doorstep waypoints rather than a NavMesh. No actual mailbox, external journal, LLM or relationships. The two homes have real rotating doors, room routines, and an automatic observer-only cutaway. Visits are not implemented. This is not yet a full-city NavMesh.

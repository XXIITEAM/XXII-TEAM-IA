"""Export a public-to-the-local-scene lot projection; no amounts, projects, or people."""
from itertools import combinations
import argparse
import json
from pathlib import Path
import sqlite3

def projection(layout, records):
    plots=layout["plots"]
    if layout["version"] != 1 or layout["unit"] != "centimeter":
        raise ValueError("Format des parcelles inconnu.")
    by_id={p["id"]:p for p in plots}
    if len(plots) != len(by_id):
        raise ValueError("Parcelle répétée.")
    for p in plots:
        if p["access"] not in {"north","south"} or min(p["size"]) <= 0 or len(p["center"]) != 3:
            raise ValueError("Accès ou géométrie invalide.")
    for a,b in combinations(plots,2):
        if all(abs(x-y)<(w+z)/2 for x,y,w,z in zip(a["center"],b["center"],a["size"],b["size"])):
            raise ValueError("Deux emprises se chevauchent.")
    states={}
    for rec in records:
        i,s=rec["id"],rec["state"]
        if i not in by_id or i in states or s not in {"open","reserved","built"}:
            raise ValueError("Projection de parcelle inconnue ou incohérente.")
        states[i]=s
    if set(states)!=set(by_id):
        raise ValueError("Projection incomplète ; ne pas modifier la vue.")
    return {"version":1,"map":layout["map"],"plots":[
        {**by_id[i], "state":states[i]} for i in sorted(states)]}

def read_projection(path,layout):
    with sqlite3.connect(path.resolve().as_uri()+"?mode=ro",uri=True) as db:
        db.row_factory=sqlite3.Row
        return projection(layout,db.execute("SELECT id,state FROM lots ORDER BY id"))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("database",type=Path)
    p.add_argument("layout",type=Path)
    a=p.parse_args()
    print(json.dumps(read_projection(a.database,json.loads(a.layout.read_text())),ensure_ascii=False,indent=2))

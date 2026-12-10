"""Portable snap-grid blueprint validation, no Unreal, payments, or NPC choices."""
from collections import Counter, deque
from copy import deepcopy

CELL_CM = 250
STOREY_CM = 285
KINDS = {
 "solid-wall": "edge", "window-wall": "edge", "door-wall": "edge",
 "flat-roof":"roof", "pitched-roof":"roof", "rain-gutter":"edge",
 "small-door-wall":"edge", "wide-door-wall":"edge", "entry-porch":"edge",
 "downspout":"point", "floor":"cell"
}
DOOR_TYPES = {"door-wall", "small-door-wall", "wide-door-wall"}
STYLES = ("longere", "bourg", "jardin", "artisans", "terrasse")
ORIENTATIONS = ("N","E","S","W")

def require(ok, why):
    if not ok:
        raise ValueError(why)

def edge(runtime_edge):
    # The same joint can be picked from opposite sides, without duplicating a wall.
    x,y,f,d=runtime_edge
    return (x+1,y,f,"W") if d=="E" else (x,y+1,f,"S") if d=="N" else runtime_edge

def occupied_cells(slot):
    x,y,f,d=slot
    dx,dy={"W":(-1,0),"S":(0,-1)}[d]
    return (x,y,f),(x+dx,y+dy,f)

def validate(blueprint,plot_size_cm):
    require(set(blueprint)=={"version","style","parts"} and blueprint["version"]==1,"Format de plan inconnu.")
    require(blueprint["style"] in (*STYLES, "custom"), "Style inconnu.")
    require(all(type(v) is int and v >= CELL_CM for v in plot_size_cm),"Parcelle invalide.")
    w,d=(v//CELL_CM for v in plot_size_cm)
    parts=blueprint["parts"]
    require(isinstance(parts,list) and 0<len(parts)<=16000,"Plan sans pièces ou trop volumineux.")
    floor,roof,walls,accents=set(),set(),{},set()
    histogram=Counter()
    for part in parts:
        require(set(part)=={"kind","cell","turn"},"Champs inattendus sur une pièce.")
        k,c,t=part["kind"],part["cell"],part["turn"]
        require(k in KINDS and t in ORIENTATIONS,"Pièce ou rotation introuvable.")
        require(isinstance(c,list) and len(c)==3 and all(type(v) is int for v in c),"Ancrage invalide.")
        x,y,h=c
        require(0<=x<w and 0<=y<d and 0<=h<12,"Pièce hors du volume de parcelle.")
        histogram[k]+=1
        xyz=(x,y,h)
        if k in {"floor","flat-roof","pitched-roof"}:
            s=floor if k=="floor" else roof
            require(xyz not in s,"Pièces superposées sur la même case.")
            s.add(xyz)
        elif k in {"solid-wall","window-wall"} | DOOR_TYPES:
            slot=edge((*xyz,t))
            require(slot not in walls,"Deux murs sur la même jonction.")
            walls[slot]=k
        else:
            slot=(*xyz,t,k)
            require(slot not in accents,"Accessoire en double.")
            accents.add(slot)
    require(floor and (0 in {p[2] for p in floor}),"Le bâtiment doit partir du sol.")
    require(all(z==0 or (x,y,z-1) in floor for x,y,z in floor),"Étage sans support.")
    require(roof<=floor and not any((x,y,z+1) in floor for x,y,z in roof),"Toit sans support ou sous un étage.")
    require(all(any(c in floor for c in occupied_cells(s)) for s in walls),"Mur sans sol adjacent.")
    ground={c for c in floor if c[2]==0}
    entries=set()
    door_edges=set()
    for slot,k in walls.items():
        a,b=occupied_cells(slot)
        if k in DOOR_TYPES and slot[2]==0 and ((a in ground)!=(b in ground)):
            door_edges.add(slot)
            entries.add(a if a in ground else b)
    require(entries,"Aucune porte extérieure au rez-de-chaussée.")
    require(all(edge(slot[:4]) in door_edges for slot in accents if slot[-1]=="entry-porch"),
            "Le porche doit se trouver devant une porte extérieure.")
    seen=set(entries);q=deque(entries)
    while q:
        x,y,z=q.popleft()
        for i,j,side in ((x+1,y,"E"),(x-1,y,"W"),(x,y+1,"N"),(x,y-1,"S")):
            n=(i,j,z)
            if n in ground and n not in seen and walls.get(edge((x,y,z,side))) in ({None} | DOOR_TYPES):
                seen.add(n);q.append(n)
    require(seen==ground,"Zone du rez-de-chaussée isolée des portes.")
    return {"pieces":len(parts),"counts":dict(histogram),"entrances":len(entries),
            "levels":max(z for _,_,z in floor)+1}

def starter(style):
    """Five editable arrangements, using exactly the same published part kinds."""
    variants={
      "longere":(4,2,1,"pitched-roof"),
      "bourg":(3,3,2,"pitched-roof"),
      "jardin":(3,2,1,"pitched-roof"),
      "artisans":(4,3,1,"flat-roof"),
      "terrasse":(3,3,2,"flat-roof")
    }
    w,d,l,top=variants[style]
    out=[]
    def add(k,x,y,z,t="S"):
        out.append(dict(kind=k,cell=[x,y,z],turn=t))
    for z in range(l):
        for x in range(w):
            for y in range(d):
                add("floor",x,y,z)
                if z==l-1:
                    add(top,x,y,z)
                if y==0:
                    add("door-wall" if x==w//2 and z==0 else "window-wall",x,y,z,"S")
                if y==d-1:
                    add("window-wall" if x%2==0 else "solid-wall",x,y,z,"N")
                if x==0:
                    add("window-wall" if y==d//2 else "solid-wall",x,y,z,"W")
                if x==w-1:
                    add("window-wall" if y==d//2 else "solid-wall",x,y,z,"E")
        if z==l-1:
            for x in range(w):
                add("rain-gutter",x,0,z)
            add("downspout",0,0,z)
    return {"version":1,"style":style,"parts":out}

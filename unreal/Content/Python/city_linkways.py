"""Physical road-side paths anchored to municipal assets. No NPC routes."""
from collections import defaultdict, deque
from math import hypot, isfinite

PALETTE={"district_paving":(.43,.391,.323)}
PARK_GATES={"north":(0,1350),"east":(3400,0),"south":(0,-1350),"west":(-3400,0)}

def build_plan(park=(0,-15600), east_walk_x=3950):
    """Moving the park moves its four gate joints, not the existing streets."""
    x,y=park
    fixed={"street-west":(-6100,-11680),"crossing-north":(0,-11680),
           "west-approach":(-6100,-15600),"southwest":(-6100,-17300),
           "south-crossing":(0,-17300),"southeast":(east_walk_x,-17300),
           "east-approach":(east_walk_x,-15600)}
    gates={name:(x+offset[0], y+offset[1]) for name,offset in PARK_GATES.items()}
    for name,p in {**fixed,**gates}.items():
        if len(p)!=2 or not all(isfinite(q) for q in p):
            raise ValueError(f"Ancrage invalide : {name}")
    edges=[("street-west","crossing-north","x",260),("north","crossing-north","y",260),
           ("street-west","west-approach","y",240),("west","west-approach","x",240),
           ("west-approach","southwest","y",240),("southwest","south-crossing","x",230),
           ("south","south-crossing","y",220),("south-crossing","southeast","x",230),
           ("southeast","east-approach","y",210),("east","east-approach","x",220)]
    nodes={**fixed,**gates}
    graph=defaultdict(set)
    shapes=[]; runs=[]
    for a,b,first,width in edges:
        p,q=nodes[a],nodes[b]
        mid=(q[0],p[1]) if first=="x" else (p[0],q[1])
        seq=[p,mid,q]
        graph[a].add(b); graph[b].add(a)
        for u,v in zip(seq,seq[1:]):
            if u==v:continue
            if u[0]!=v[0] and u[1]!=v[1]:
                raise ValueError("Étranglement diagonal non supporté.")
            h=width/2
            # Square caps make every T/corner overlap before planar union.
            shapes.append((min(u[0],v[0])-h,min(u[1],v[1])-h,
                           max(u[0],v[0])+h,max(u[1],v[1])+h))
            runs.append((u,v))
    seen={"street-west"}; todo=deque(seen)
    while todo:
        for n in graph[todo.popleft()]-seen:
            seen.add(n);todo.append(n)
    if not set(gates)<=seen:
        raise ValueError("Une porte ne rejoint pas une rue.")
    union=united_rectangles(shapes)
    if any(not covered(union,p) for p in nodes.values()):
        raise ValueError("Un ancrage ne repose pas sur une surface construite.")
    for u,v in runs:
        n=max(1,int(hypot(v[0]-u[0],v[1]-u[1])//45))
        for i in range(n+1):
            p=tuple(a+(b-a)*i/n for a,b in zip(u,v))
            if not covered(union,p):
                raise ValueError("Rupture de revêtement.")
    return {"gates":gates,"nodes":nodes,"rectangles":union}

def covered(rects,p):
    return any(x0<=p[0]<=x1 and y0<=p[1]<=y1 for x0,y0,x1,y1 in rects)

def united_rectangles(rects):
    """Cover the exact union with face-to-face, non-overlapping rectangles."""
    ys=sorted({y for x0,y0,x1,y1 in rects for y in (y0,y1)})
    out=[]; active={}
    for y0,y1 in zip(ys,ys[1:]):
        mid=(y0+y1)/2
        intervals=sorted((x0,x1) for x0,a,x1,b in rects if a<=mid<=b)
        row=[]
        for x0,x1 in intervals:
            if row and x0<=row[-1][1]:
                row[-1]=(row[-1][0],max(row[-1][1],x1))
            else:
                row.append((x0,x1))
        nxt={}
        for pair in row:
            nxt[pair]=active.get(pair,y0)
        out.extend((a,lo,b,y0) for (a,b),lo in active.items() if (a,b) not in nxt)
        active=nxt
    if ys:
        out.extend((a,lo,b,ys[-1]) for (a,b),lo in active.items())
    return out

def build_park_linkways(box,park=(0,-15600),surface_z=8,east_walk_x=3950):
    plan=build_plan(park,east_walk_x)
    for i,(x0,y0,x1,y1) in enumerate(plan["rectangles"],1):
        box(f"Trottoir lié {i:02}",((x0+x1)/2,(y0+y1)/2,surface_z-5),
            (x1-x0,y1-y0,10),"district_paving",collision=True)
    return plan

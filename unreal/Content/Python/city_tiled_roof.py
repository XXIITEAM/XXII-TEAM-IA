"""Reusable French clay-tile gable roof; centimeters, eaves-centered world origin.

build_tiled_roof(mesh, label, center, size, yaw=0)
mesh(part, vertices_world_xyz, triangles, material_key) receives 0-based triangle
indices with outward right-hand winding, for the same Unreal adapter as other kits.
No external textures, no foliage or labor simulation, and no existing actors mutated.
"""
import math

PALETTE = {
    "tiled_weathered": (0.32, 0.145, 0.087),
    "tiled_clay": (0.39, 0.179, 0.104),
    "tiled_ochre": (0.44, 0.221, 0.132),
    "tiled_dark": (0.283, 0.118, 0.075),
    "tiled_ridge": (0.36, 0.160, 0.099),
    "tiled_deck": (0.15, 0.087, 0.061),
    "tiled_gable": (0.72, 0.639, 0.508),
}
_TILES = ("tiled_weathered", "tiled_clay", "tiled_ochre", "tiled_dark")

def _sub(a,b):
    return tuple(x-y for x,y in zip(a,b))

def _cross(a,b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])

def _dot(a,b):
    return sum(x*y for x,y in zip(a,b))

def _face(v,t,ids,wanted):
    i,j,k=ids[:3]
    if _dot(_cross(_sub(v[j],v[i]),_sub(v[k],v[i])),wanted)<0:
        ids=ids[::-1]
    t.extend((ids[0],ids[n],ids[n+1]) for n in range(1,len(ids)-1))

def _tile(x0,x1,s0,s1,point,norm,along):
    """Thin curved clay shell, with the lower/exposed edge lifted off the lower row."""
    profile=(0.0,2.1,3.8,2.1,0.0)
    n=len(profile)
    v=[]
    for layer in (0,1):
        for side,s in enumerate((s0,s1)):
            for i,arch in enumerate(profile):
                u=i/(n-1)
                lift=(6.4 if side==0 else .7)+arch-(1.4 if layer else 0)
                v.append(point(x0+(x1-x0)*u,s,lift))
    t=[]
    down=tuple(-x for x in norm); back=tuple(-x for x in along)
    for i in range(n-1):
        j=i+1
        _face(v,t,(i,j,n+j,n+i),norm)
        _face(v,t,(2*n+i,3*n+i,3*n+j,2*n+j),down)
        _face(v,t,(i,2*n+i,2*n+j,j),back)
        _face(v,t,(n+i,n+j,3*n+j,3*n+i),along)
    _face(v,t,(0,n,3*n,2*n),(-1,0,0))
    _face(v,t,(n-1,2*n-1,4*n-1,3*n-1),(1,0,0))
    return v,t

def _deck(x0,x1,slant,point,norm,along):
    """Continuous 2.8 cm roof sheathing, independent of decorative tile shadow gaps."""
    v=[point(x,s,o) for o in (-2.8,0.) for x,s in
       ((x0,0.),(x1,0.),(x1,slant),(x0,slant))]
    t=[]
    _face(v,t,(0,1,2,3),tuple(-n for n in norm))
    _face(v,t,(4,5,6,7),norm)
    _face(v,t,(0,4,5,1),tuple(-n for n in along))
    _face(v,t,(3,2,6,7),along)
    _face(v,t,(0,3,7,4),(-1,0,0))
    _face(v,t,(1,5,6,2),(1,0,0))
    return v,t

def _gable(x0,x1,run,rise):
    # Align with the side-wall face of the reusable house, under both overhanging eaves.
    # The low trapezoid under the triangle avoids a visible gap at the outer wall.
    wallrun=run-55.
    shoulder=max(1.,rise*55./run-1.6)
    section=((-wallrun,0.),(wallrun,0.),(wallrun,shoulder),
             (0.,rise-1.6),(-wallrun,shoulder))
    v=[(x,y,z) for x in (x0,x1) for y,z in section]
    t=[];n=len(section)
    _face(v,t,tuple(range(n)),(-1,0,0))
    _face(v,t,tuple(range(n,2*n)),(1,0,0))
    outward=((0,0,-1),(0,1,0),(0,rise,run),(0,-rise,run),(0,-1,0))
    for i,axis in enumerate(outward):
        j=(i+1)%n
        _face(v,t,(i,i+n,j+n,j),axis)
    return v,t

def _ridge_tile(x0,x1,base,radius=18.,segments=8):
    """Half-round overlapping cap shell; faces point outwards including the lip."""
    v=[]
    for side,x in enumerate((x0,x1)):
        boost=1.6 if side==0 else 0.
        for r in (radius,radius-1.5):
            for i in range(segments+1):
                a=i*math.pi/segments
                v.append((x, r*math.cos(a),base+boost+r*math.sin(a)))
    t=[]; n=segments+1
    for i in range(segments):
        j=i+1;a=(i+.5)*math.pi/segments
        radial=(0,math.cos(a),math.sin(a))
        _face(v,t,(i,2*n+i,2*n+j,j),radial)
        _face(v,t,(n+i,n+j,3*n+j,3*n+i),tuple(-u for u in radial))
        _face(v,t,(i,j,n+j,n+i),(-1,0,0))
        _face(v,t,(2*n+i,3*n+i,3*n+j,2*n+j),(1,0,0))
    for i in (0,segments):
        _face(v,t,(i,n+i,3*n+i,2*n+i),(0,0,-1))
    return v,t

def _row_intervals(width,step,row,gap=.58):
    left=-width/2; right=width/2
    count=max(1,round(width/step))
    pitch=width/count
    # Offset one course in two, while cutting the verge tiles to actual width.
    x=left-(pitch*.5 if row%2 else 0.)
    while x<right-.001:
        a=max(left,x)+gap*.5
        b=min(right,x+pitch)-gap*.5
        if b-a>1.0:
            yield a,b
        x+=pitch

def build_tiled_roof(mesh,label,center,size,yaw=0):
    """Emit a roof in at most eight material batches, with no slab masquerading as tile."""
    if mesh is None:
        raise ValueError("A real tiled roof requires the mesh callback")
    if len(center)!=3 or len(size)!=3 or yaw not in (0,90,180,270):
        raise ValueError("Expected center=(x,y,z at eaves), size=(width,depth,rise), cardinal yaw")
    cx,cy,cz=map(float,center)
    width,depth,rise=map(float,size)
    if not all(map(math.isfinite,(cx,cy,cz,width,depth,rise))):
        raise ValueError("Non-finite roof dimensions")
    if not (320<=width<=3500 and 280<=depth<=3000 and 75<=rise<=.85*depth):
        raise ValueError("Out-of-range roof dimensions for this reusable small-building kit")
    co,si=((1,0),(0,1),(-1,0),(0,-1))[yaw//90]
    def at(p):
        x,y,z=p
        return (cx+co*x-si*y,cy+si*x+co*y,cz+z)
    batches={}
    def append(key,data):
        old_v,old_t=batches.setdefault(key,([],[]))
        v,t=data
        offset=len(old_v)
        old_v.extend(v)
        old_t.extend(tuple(offset+i for i in face) for face in t)

    run=depth/2
    slant=math.hypot(run,rise)
    dr,dz=run/slant,rise/slant
    # 42 cm clay cover, with 11–14 cm headlap including the cut top course.
    rows=max(2,math.ceil((slant-42.0)/31.0)+1)
    pitch=(slant-42.0)/(rows-1)
    # Adjust pitch length only on very large roofs to keep a useful runtime budget.
    tile_pitch=34. if width*slant<1_650_000 else 40.
    tile_count=0
    for side in (-1,1):
        n=(0.,side*dz,dr); u=(0.,-side*dr,dz)
        def plane(x,s,o=0.):
            return (x,side*(run-s*dr)+n[1]*o,s*dz+n[2]*o)
        append("tiled_deck",_deck(-width/2,width/2,slant,plane,n,u))
        for row in range(rows):
            start=row*pitch
            end=slant if row==rows-1 else start+42.0
            for col,(x0,x1) in enumerate(_row_intervals(width,tile_pitch,row)):
                variation=(row*13+col*119+side*87+(row*col)%11)%20
                key=_TILES[1 if variation<10 else 0 if variation<15 else 2 if variation<18 else 3]
                append(key,_tile(x0,x1,start,end,plane,n,u))
                tile_count+=1
    # End walls set back from the edge: exterior roof planes overhang the gables.
    gable_inset=48.
    append("tiled_gable",_gable(-width/2+gable_inset,-width/2+gable_inset+13,run,rise))
    append("tiled_gable",_gable(width/2-gable_inset-13,width/2-gable_inset,run,rise))
    cap=38.
    cap_count=max(1,math.ceil((width-cap)/31.)+1)
    cap_pitch=(width-cap)/(cap_count-1) if cap_count>1 else 0.
    cap_base=rise-(rise/run)*18.+2.5
    for i in range(cap_count):
        x0=-width/2+i*cap_pitch
        append("tiled_ridge",_ridge_tile(x0,min(width/2,x0+cap),cap_base))
    triangles=0
    for key,(v,t) in batches.items():
        name={
            "tiled_deck":"voliges minces deux pans",
            "tiled_gable":"pignons maçonnés",
            "tiled_ridge":"faîtière canal",
        }.get(key,"rangées de tuiles "+key.removeprefix("tiled_"))
        triangles+=len(t)
        mesh(label+" · "+name,[at(p) for p in v],t,key)
    return {
        "tiles":tile_count,"rowsPerPan":rows,"ridgeTiles":cap_count,
        "meshBatches":len(batches),"triangles":triangles,
        "eavesZ":cz,"ridgeZ":cz+rise,"yaw":yaw,
    }

"""Reusable compact door, carriage door and projecting arched porch."""
import math
from city_houses import build_part

ENTRANCES = {
    "small-door-wall": (90, 214),
    "wide-door-wall": (166, 230),
}
PALETTE = {"porch_zinc":(.136,.17,.184),"porch_stone":(.62,.54,.42),"porch_base":(.41,.36,.32)}

def build_entrance(box,mesh,kind,label,position,size=(250,46,285),material="chalk",**options):
    if kind in ENTRANCES:
        width,lintel=ENTRANCES[kind]
        return build_part(box,mesh,"door-wall",label,position,size,material,
                          **dict(options,opening_width=width,lintel=lintel))
    if kind!="entry-porch":
        raise ValueError(f"Unknown entrance piece: {kind}")
    x,y,z=position
    width,depth,height=size
    if width<230 or depth<100 or height<260:
        raise ValueError("Porch opening and setback too small")
    yaw=options.get("yaw",0)
    if yaw not in (0,90,180,270):
        raise ValueError("A porch snaps to cardinal directions.")
    co,si=((1,0),(0,1),(-1,0),(0,-1))[yaw//90]
    def at(a,b,c): return (x+co*a-si*b,y+si*a+co*b,z+c)
    def put(s,p,d,m,coll=False):
        if yaw in (90,270): d=(d[1],d[0],d[2])
        box(label+" · "+s,at(*p),d,m,collision=coll)

    pinch=width*.32
    rise=height*.19
    spring=height-rise-17
    for side in (-1,1):
        put("pile", (side*(pinch+14),-depth+18,spring/2), (28,29,spring), "porch_stone", True)
        put("socle", (side*(pinch+14),-depth+18,10), (40,44,20), "porch_base")
        put("chaperon", (side*(pinch+14),-depth+18,spring-9), (40,43,12), "porch_stone")
    # Keep the low threshold and the entrance opening clear of every solid.
    put("dalle de porche",(0,-depth/2,-1),(width,depth,2),"porch_base",True)
    put("auvent zinc",(0,-depth/2,height-3),(width,depth+10,9),"porch_zinc")
    if mesh is None:
        return False
    # Solid rounded lintel: two concentric ellipses extruded above real clearance.
    vertices=[];tri=[]
    for i in range(19):
        t=math.pi*i/18
        for yy in (-depth-3,-depth+26):
            for outer in (False,True):
                add=17 if outer else 0
                vertices.append(at((pinch+add)*math.cos(t),yy,spring+(rise+add)*math.sin(t)))
    def face(a,b,c,d):
        tri.extend(((a,b,c),(a,c,d)))
    for i in range(18):
        j=4*i;k=j+4
        face(j,j+1,k+1,k)
        face(j+2,k+2,k+3,j+3)
        face(j,k,k+2,j+2)
        face(j+1,j+3,k+3,k+1)
    face(0,2,3,1);face(72,73,75,74)
    mesh(label+" · arcade arrondie",vertices,tri,"porch_stone")
    return True

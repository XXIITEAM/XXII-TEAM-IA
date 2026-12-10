"""One hinged French door leaf, modelled in centimetres."""
import math
from collections import defaultdict

PALETTE={"door_green":(.12,.22,.166),"door_blue":(.095,.159,.229),
         "door_brown":(.205,.116,.061),"door_wood_dark":(.075,.052,.034),
         "door_brass":(.53,.345,.098)}
TRI=((0,2,1),(0,3,2),(4,5,6),(4,6,7),(0,1,5),(0,5,4),
     (1,2,6),(1,6,5),(2,3,7),(2,7,6),(3,0,4),(3,4,7))

def build_door_leaf(mesh,label,hinge,width=101,height=216,yaw=0,opening_angle=74,material="door_green"):
    """Build at hinge pivot. Positive opening rotates this left-hinged leaf inward (+Y)."""
    if material not in {"door_green","door_blue","door_brown"} or not 68<=width<=170 or not 195<=height<=245:
        raise ValueError("Format de porte non disponible.")
    if not all(math.isfinite(x) for x in (*hinge,yaw,opening_angle)) or not 0<=opening_angle<=105:
        raise ValueError("Charnière ou ouverture invalide.")
    groups=defaultdict(lambda:[[],[]])
    angle=math.radians(yaw+opening_angle); c,s=math.cos(angle),math.sin(angle)
    def world(v):
        x,y,z=v
        return hinge[0]+x*c-y*s,hinge[1]+x*s+y*c,hinge[2]+z
    def add(mat,v,t):
        old,faces=groups[mat]
        faces.extend(tuple(i+len(old) for i in f) for f in t)
        old.extend(map(world,v))
    def box(mat,x,y,z,w,d,h):
        lo=(x-w/2,y-d/2,z-h/2); hi=(x+w/2,y+d/2,z+h/2)
        v=[(a,b,f) for f in (lo[2],hi[2]) for a,b in
           ((lo[0],lo[1]),(hi[0],lo[1]),(hi[0],hi[1]),(lo[0],hi[1]))]
        add(mat,v,TRI)
    box(material,width/2,0,height/2,width,4.6,height)
    for face in (-1,1):
        for x in (8,width-8):
            box("door_wood_dark",x,face*2.7,height/2,9,1.3,height-11)
        for z in (8,height*.45,height-8):
            box("door_wood_dark",width/2,face*2.7,z,width-8,1.4,8)
        box("door_brass",width-13,face*3.2,101,7,2,21)
        points=[];tri=[]
        for yy in (face*3.8,face*9.5):
            for j in range(14):
                t=math.tau*j/14
                points.append((width-13+3.1*math.cos(t),yy,101+3.1*math.sin(t)))
        points.extend([(width-13,face*3.8,101),(width-13,face*9.5,101)])
        for j in range(14):
            k=(j+1)%14
            tri.extend(((j,j+14,k+14),(j,k+14,k),(28,j,k),(29,k+14,j+14)))
        if face<0:tri=[(a,c,b) for a,b,c in tri]
        add("door_brass",points,tri)
    for m,(v,t) in groups.items():
        mesh(label+" · "+m,v,t,m)
    return {"hinge":list(hinge),"swing":opening_angle}

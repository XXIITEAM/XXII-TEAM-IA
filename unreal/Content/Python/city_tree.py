"""One original linden silhouette and a small bush, reusable in centimetres."""
from collections import defaultdict
from math import cos, sin, sqrt, pi, tau, radians

PALETTE = {
    "linden_bark": (.173,.101,.046), "linden_leaf_shadow": (.061,.194,.074),
    "linden_leaf": (.109,.296,.091), "linden_leaf_light": (.181,.364,.105),
}

def add(a,b): return tuple(x+y for x,y in zip(a,b))
def sub(a,b): return tuple(x-y for x,y in zip(a,b))
def mul(a,s): return tuple(x*s for x in a)
def length(a): return sqrt(sum(x*x for x in a))
def unit(a): return mul(a,1/length(a))
def cross(a,b): return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])

def rings(mesh, n, rows, poles):
    v=[(0.0,0.0,0.0)] # replaced with the first pole
    v[0]=poles[0]
    for row in rows:
        v.extend(row)
    v.append(poles[1])
    last=len(v)-1
    t=[]
    for j in range(n):
        k=(j+1)%n
        t.append((0,1+j,1+k))
        for i in range(len(rows)-1):
            a=1+i*n
            b=a+n
            t.extend(((a+j,b+j,b+k),(a+j,b+k,a+k)))
        a=1+(len(rows)-1)*n
        t.append((a+j,last,a+k))
    mesh(v,t)

def lobe(mesh,center,radii,phase):
    n=22
    def shape(p,t):
        r=1+sin(p)**2*(.073*cos(3*t+phase+2*p)+.046*sin(5*t-phase+3*p)+.028*cos(7*t+2*phase-p))
        d=(r*sin(p)*cos(t),r*sin(p)*sin(t),r*cos(p))
        shear=.095*radii[0]*cos(phase)*sin(p)**2
        return (center[0]+d[0]*radii[0]+shear,center[1]+d[1]*radii[1],center[2]+d[2]*radii[2])
    rings(mesh,n,[[shape(pi*i/12,tau*j/n) for j in range(n)] for i in range(1,12)],
          (add(center,(0,0,radii[2])),sub(center,(0,0,radii[2]))))

def branch(mesh,points,radii,phase=0):
    # Rows are top tip to base, with radial orientation around the outward tangent.
    pts=list(reversed(points))
    rs=list(reversed(radii));n=12
    rows=[]
    for i,(p,r) in enumerate(zip(pts,rs)):
        axis=unit(sub(pts[max(0,i-1)],pts[min(i+1,len(pts)-1)]))
        u=unit(cross((0,1,0),axis))
        v=cross(axis,u)
        row=[]
        for j in range(n):
            t=tau*j/n
            b=r*(1+(.12 if i==len(pts)-1 else .055)*cos(3*t+phase))
            row.append(add(p,add(mul(u,b*cos(t)),mul(v,b*sin(t)))))
        rows.append(row)
    rings(mesh,n,rows,(pts[0],pts[-1]))

SHAPES=(
    ((-8,-10,365),(158,137,123),"linden_leaf_shadow",.3),
    ((-104,-42,411),(142,133,145),"linden_leaf",.9),
    ((114,-43,408),(135,119,145),"linden_leaf",2.3),
    ((-41,102,414),(155,142,127),"linden_leaf",4.0),
    ((94,91,460),(139,135,134),"linden_leaf",5.2),
    ((-87,-17,493),(128,121,125),"linden_leaf_light",2.6),
    ((35,-82,505),(125,124,145),"linden_leaf",1.3),
    ((3,16,543),(142,130,135),"linden_leaf_light",3.1),
)
BRANCHES=(
    (((0,0,0),(2,-9,45),(-6,-1,125),(10,-12,235),(4,-4,320),(-22,8,433)), (25,19,15,12,8,3)),
    (((6,-6,182),(-27,-15,243),(-79,-34,301),(-110,-38,379)), (10,9,7,3)),
    (((7,-7,206),(35,-25,259),(94,-55,315),(137,-67,407)), (10,8,6,2.4)),
    (((7,-1,236),(-12,39,282),(-48,84,334),(-65,125,419)), (9,7,5,2.5)),
    (((3,1,254),(27,49,310),(70,75,378),(107,101,452)), (8,6,4.7,2.1)),
)

def model(mesh,label,base,scale,yaw,tree=True):
    if not (.15<=scale<=6):
        raise ValueError("Échelle de végétation hors plage.")
    groups=defaultdict(lambda:[[],[]])
    def collect(mat,v,t):
        av,at=groups[mat]
        at.extend(tuple(i+len(av) for i in f) for f in t)
        av.extend(v)
    if tree:
        for i,(p,r) in enumerate(BRANCHES):
            branch(lambda v,t:collect("linden_bark",v,t),p,r,i*1.2)
        for c,r,m,p in SHAPES:
            lobe(lambda v,t:collect(m,v,t),c,r,p)
    else:
        for c,r,m,p in (
            ((-28,-5,37),(50,49,43),"linden_leaf_shadow",2.2),
            ((32,7,46),(53,44,48),"linden_leaf",.9),
            ((-7,17,60),(53,48,50),"linden_leaf_light",3.2)):
            lobe(lambda v,t:collect(m,v,t),c,r,p)
    cs,sn=cos(radians(yaw)),sin(radians(yaw))
    def world(v):
        x,y,z=v
        return (base[0]+scale*(x*cs-y*sn),base[1]+scale*(x*sn+y*cs),base[2]+scale*z)
    for mat,(v,t) in groups.items():
        mesh(label+" · "+mat,list(map(world,v)),t,mat)
    return sum(len(t) for v,t in groups.values())

def build_tree(mesh,label,base,scale=1,yaw=0):
    return model(mesh,label,base,scale,yaw)

def build_bush(mesh,label,base,scale=1,yaw=0):
    return model(mesh,label,base,scale,yaw,False)

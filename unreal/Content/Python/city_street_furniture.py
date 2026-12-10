"""Original reusable urban fixtures, in centimeters (not installation specifications).

build_street_object(box, mesh, kind, label, position_xyz_cm, yaw=0, **options)
box(part, position_xyz_cm, dimensions_xyz_cm, material_key, roll=0, collision=False)
mesh(part, vertices_world_xyz, triangles, material_key) uses 0-based triangles
with outward right-hand winding. A fixture faces -Y before its quarter-turn.
No animation, traffic rules, dependencies or external lettering/imagery.
"""
import math

KINDS=("mailbox","stop-sign","traffic-light")
PALETTE={
    "street_galvanized":(.46,.51,.55),"street_charcoal":(.052,.060,.064),
    "street_zinc":(.33,.37,.38),"street_letter_white":(.91,.91,.85),
    "street_stop_red":(.67,.023,.020),"street_stop_back":(.29,.33,.35),
    "street_mail_green":(.085,.24,.14),"street_mail_yellow":(.83,.57,.047),
    "street_mail_blue":(.087,.20,.32),"street_slot":(.026,.030,.026),
    "street_gold":(.57,.40,.115),"street_rim":(.14,.155,.16),
    "street_red":(.49,.026,.017),"street_amber":(.65,.27,.014),
    "street_green":(.024,.39,.093),
    "street_red_dim":(.155,.026,.018),"street_amber_dim":(.18,.099,.022),
    "street_green_dim":(.019,.12,.038),
}

def _round(radius,n=24,phase=0):
    return [(radius*math.cos(phase+math.tau*i/n),radius*math.sin(phase+math.tau*i/n))
            for i in range(n)]

def _extruded_xz(outline,front,back,x=0,z=0):
    """Outline is counterclockwise in local XZ (outward front normal -Y)."""
    if len(outline)<3 or front>=back:
        raise ValueError("Invalid fixture extrusion")
    n=len(outline)
    vs=[(x+u,y,z+v) for y in (front,back) for u,v in outline]
    ts=[]
    for i in range(1,n-1):
        ts.extend(((0,i,i+1),(n,n+i+1,n+i)))
    for i in range(n):
        j=(i+1)%n
        ts.extend(((j,i,n+i),(j,n+i,n+j)))
    return vs,ts

def _post(x,y,z0,z1,radius):
    vs,ts=_extruded_xz(_round(radius,20),-z1,-z0)
    # This cyclic axis permutation preserves orientation.
    return [(u+x,w+y,-v) for u,v,w in vs],ts

def _rounded_rect(w,h,radius):
    pts=[]
    for a,(cx,cz) in enumerate(((w/2-radius,h/2-radius),
                               (-w/2+radius,h/2-radius),
                               (-w/2+radius,-h/2+radius),
                               (w/2-radius,-h/2+radius))):
        for i in range(5):
            angle=(a+i/4)*math.pi/2
            pts.append((cx+radius*math.cos(angle),cz+radius*math.sin(angle)))
    return pts

def _visor(z,front=-19,back=-11,inner=11.4,outer=13.0,n=16):
    """Hollow top hood, with varying length and fully closed, thin wall thickness."""
    vs=[]
    for side in (0,1):
        for radius in (outer,inner):
            for i in range(n+1):
                a=math.radians(18+144*i/n)
                x=radius*math.cos(a)
                w=z+radius*math.sin(a)
                y=back+(front-back)*(0.47+0.53*math.sin(a)) if side==0 else back
                vs.append((x,y,w))
    ts=[];c=n+1
    def sq(a,b,d,e):
        ts.extend(((a,b,d),(a,d,e)))
    # Ring channels are encoded as front-outer, front-inner, back-outer, back-inner.
    for i in range(n):
        j=i+1
        sq(i,2*c+i,2*c+j,j)
        sq(c+j,3*c+j,3*c+i,c+i)
        sq(j,c+j,c+i,i)
        sq(2*c+i,3*c+i,3*c+j,2*c+j)
    sq(0,c,3*c,2*c)
    sq(n,2*c+n,3*c+n,c+n)
    return vs,ts

def build_street_object(box,mesh,kind,label,position,yaw=0,**options):
    """Emit one independent fixture; do not infer conditions or right of way."""
    if kind not in KINDS or yaw not in (0,90,180,270) or len(position)!=3:
        raise ValueError("Expected known fixture, XYZ origin and cardinal yaw")
    x,y,z=map(float,position)
    if not all(map(math.isfinite,(x,y,z))):
        raise ValueError("Invalid fixture position")
    if mesh is None and kind!="mailbox":
        raise ValueError("Octagon and optical lenses require a mesh callback")
    co,si=((1,0),(0,1),(-1,0),(0,-1))[yaw//90]
    def at(p):
        a,b,c=p
        return (x+co*a-si*b,y+si*a+co*b,z+c)
    def put(part,p,d,m,collision=False):
        if yaw%180:
            d=(d[1],d[0],d[2])
        box(label+" · "+part,at(p),d,"street_"+m,collision=collision)
    def shape(part,data,m):
        pts,faces=data
        mesh(label+" · "+part,[at(p) for p in pts],faces,"street_"+m)
    def post(z1,r=3.0,px=0,py=0):
        if mesh is not None:
            shape("poteau tubulaire",_post(px,py,0,z1,r),"galvanized")
        else:
            put("pied carré",(px,py,z1/2),(2*r,2*r,z1),"galvanized")

    if kind=="mailbox":
        finish=options.get("finish","green")
        if finish not in ("green","yellow","blue"):
            raise ValueError("Mailbox finish must be green, yellow or blue")
        color="mail_"+finish
        mount=options.get("mount","post")
        if mount not in ("post","wall"):
            raise ValueError("Mailbox mount must be post or wall")
        h=float(options.get("height",111))
        if not math.isfinite(h) or h<45:
            raise ValueError("Invalid mailbox height")
        if mount=="post":
            post(h-16,3.8,0,4)
        # Separate shell members leave an actual opening rather than a stripe on a cube.
        for sign in (-1,1):
            put("côté de boîte",(sign*20.8,0,h),(2.4,30,29),color)
        put("fond",(0,14.4,h),(40,2.4,29),color)
        put("plancher",(0,0,h-14),(40,30,2),color)
        put("toit et larmier",(0,-1,h+15),(44,34,4),color)
        put("porte basse",(0,-14.5,h-5),(38,2.1,18),color)
        put("bandeau supérieur",(0,-14.5,h+11),(38,2.1,7),color)
        for sign in (-1,1):
            put("montant de fente",(sign*16,-14.5,h+5.25),(6,2.1,3.5),color)
        put("fond de fente",(0,-9.6,h+5.25),(26,1.8,3.5),"slot")
        put("plaque d'étiquette",(-4,-15.7,h-3),(17,0.8,4),"letter_white")
        put("serrure",(13,-16,h-5),(3,1.6,3),"gold")
        return {"kind":kind,"face":at((0,-15,h)),"mount":mount}
    if kind=="stop-sign":
        h=float(options.get("height",237))
        if not math.isfinite(h) or h<100:
            raise ValueError("Invalid stop sign height")
        post(h+10,3.0,0,5)
        outline=lambda r:_round(r,8,math.pi/8)
        shape("dos du panneau octogonal",_extruded_xz(outline(37.8),-2,1.4,z=h),"stop_back")
        shape("bordure blanche octogonale",_extruded_xz(outline(37.0),-2.8,-1.9,z=h),"letter_white")
        shape("face rouge octogonale",_extruded_xz(outline(33.9),-3.6,-2.7,z=h),"stop_red")
        # Custom block lettering; no external font or raster texture is used.
        letters={
            "S":((0,8,9,2.6),(0,0,9,2.6),(0,-8,9,2.6),
                 (-3.35,4,2.3,5.4),(3.35,-4,2.3,5.4)),
            "T":((0,8,9,2.6),(0,-1.3,2.6,16)),
            "O":((0,8,9,2.6),(0,-8,9,2.6),(-3.35,0,2.3,13.4),(3.35,0,2.3,13.4)),
            "P":((0,8,9,2.6),(1.15,0,6.7,2.6),(-3.35,-1,2.3,15.4),(3.35,4,2.3,5.4)),
        }
        for i,(glyph,strokes) in enumerate(letters.items()):
            for u,v,sw,sh in strokes:
                put("lettre "+glyph,((i-1.5)*12+u,-3.93,h+v),(sw,.7,sh),"letter_white")
        return {"kind":kind,"face":at((0,-3.6,h))}
    h=float(options.get("height",290))
    aspect=options.get("aspect","off")
    if not math.isfinite(h) or h<150 or aspect not in ("off","red","amber","green"):
        raise ValueError("Invalid static signal height or aspect")
    post(h+5,4.6,0,12)
    put("console arrière",(0,11,h),(16,14,9),"galvanized")
    shape("coque du feu",_extruded_xz(_rounded_rect(33,90,6),-10,9,z=h),"charcoal")
    for row,color in enumerate(("red","amber","green")):
        cz=h+27-row*27
        shape("collerette optique "+color,_extruded_xz(_round(11.9),-12.5,-9.7,z=cz),"rim")
        shape("lentille ronde "+color,_extruded_xz(_round(9.9,32),-13.35,-12.1,z=cz),
              color if aspect==color else color+"_dim")
        shape("visière "+color,_visor(cz),"charcoal")
    return {"kind":kind,"face":at((0,-13.35,h)),"staticAspect":aspect}

"""Reusable French homes; procedural dimensions in world centimeters.

box(part, position_xyz_cm, dimensions_xyz_cm, material_key, roll=0, collision=False)
mesh(part, vertices_world_xyz, triangles, material_key); triangles are zero-based,
outward right-hand winding, so an engine adapter may flip them once if required.
The center is the footprint center at ground height. Main facade faces −Y.
"""
import math

PALETTE = {
    "house_limestone": (.76,.67,.51), "house_chalk": (.83,.79,.69),
    "house_brick": (.44,.17,.095), "house_rubble": (.55,.46,.34),
    "house_ochre": (.75,.54,.27), "house_cream": (.79,.72,.56),
    "house_oak": (.18,.086,.038), "house_slate": (.061,.082,.107),
    "house_terracotta": (.35,.107,.049), "house_zinc": (.34,.39,.43),
    "house_stone": (.57,.52,.45), "house_pale_stone": (.84,.76,.62),
    "house_glass": (.045,.105,.15), "house_frame": (.78,.73,.60),
    "house_sage": (.15,.29,.23), "house_blue": (.10,.215,.34),
    "house_burgundy": (.36,.083,.073), "house_navy": (.075,.12,.19),
    "house_jade": (.10,.26,.23), "house_brass": (.50,.34,.12),
}
VARIANTS = (
    dict(name="Longère cauchoise", floors=1, floor=284, wall="chalk", base="brick",
         roof="slate", shutter="sage", trim="pale_stone", roof_form="gable", timber=True, chimney=-.20),
    dict(name="Maison de bourg", floors=2, floor=274, wall="limestone", base="stone",
         roof="terracotta", shutter="blue", trim="pale_stone", roof_form="mansard", chimney=.24),
    dict(name="Maison à colombages", floors=2, floor=266, wall="cream", base="rubble",
         roof="slate", shutter="burgundy", trim="oak", roof_form="gable", timber=True, chimney=.26),
    dict(name="Pavillon de briques", floors=1, floor=282, wall="brick", base="stone",
         roof="terracotta", shutter="navy", trim="pale_stone", roof_form="hip", chimney=-.25),
    dict(name="Villa de la place", floors=2, floor=292, wall="ochre", base="rubble",
         roof="slate", shutter="jade", trim="pale_stone", roof_form="flat", chimney=.20),
)

def _cross(a,b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])

def _sub(a,b):
    return tuple(x-y for x,y in zip(a,b))

def _norm(a):
    s=math.sqrt(sum(v*v for v in a))
    if s <= 1e-10:
        raise ValueError("Degenerate geometry vector")
    return tuple(v/s for v in a)

def _dot(a,b):
    return sum(x*y for x,y in zip(a,b))

def _surface(triangles, vertices, face, expected):
    a,b,c=face[:3]
    if _dot(_cross(_sub(vertices[b],vertices[a]),_sub(vertices[c],vertices[a])),expected)<0:
        face=face[::-1]
    triangles.extend((face[0],face[i],face[i+1]) for i in range(1,len(face)-1))

def half_round_gutter(x0, x1, y, z, radius=9., thickness=1.5, segments=16):
    """Hollow, closed-walled semicircular channel: the top remains genuinely open."""
    if not (x1 > x0 and radius > thickness > 0 and segments >= 12):
        raise ValueError("Invalid rainwater gutter")
    vertices=[]
    for x in (x0,x1):
        for r in (radius,radius-thickness):
            for i in range(segments+1):
                a=i*math.pi/segments
                vertices.append((x,y+r*math.cos(a),z-r*math.sin(a)))
    n=segments+1
    tri=[]
    for i in range(segments):
        a=(i+.5)*math.pi/segments
        radial=(0,math.cos(a),-math.sin(a))
        _surface(tri,vertices,(i,2*n+i,2*n+i+1,i+1),radial)
        _surface(tri,vertices,(n+i,n+i+1,3*n+i+1,3*n+i),tuple(-v for v in radial))
        _surface(tri,vertices,(i,i+1,n+i+1,n+i),(-1,0,0))
        _surface(tri,vertices,(2*n+i,3*n+i,3*n+i+1,2*n+i+1),(1,0,0))
    for i in (0,segments):
        _surface(tri,vertices,(i,n+i,3*n+i,2*n+i),(0,0,1))
    return vertices,tri

def round_downspout(points,radius=5.5,segments=16):
    if len(points)<2 or radius<=0 or segments<12:
        raise ValueError("Invalid round downspout")
    vertices=[]; normals=[]
    along_x=(1.,0.,0.)
    for j,p in enumerate(points):
        tangent=_norm(_sub(points[min(j+1,len(points)-1)],points[max(j-1,0)]))
        if abs(tangent[0])>.01:
            raise ValueError("The downspout centerline must stay in the local YZ plane")
        normals.append(tangent)
        side=_norm(_cross(tangent,along_x))
        for i in range(segments):
            c=math.cos(math.tau*i/segments)*radius
            s=math.sin(math.tau*i/segments)*radius
            vertices.append(tuple(p[k]+c*along_x[k]+s*side[k] for k in range(3)))
    tri=[]
    for j in range(len(points)-1):
        a=j*segments;b=a+segments
        for i in range(segments):
            k=(i+1)%segments
            face=(a+i,a+k,b+k,b+i)
            ref=tuple(vertices[face[0]][h]+vertices[face[1]][h]-2*points[j][h] for h in range(3))
            _surface(tri,vertices,face,ref)
    for j,sign in ((0,-1),(len(points)-1,1)):
        origin=len(vertices)
        vertices.append(tuple(points[j]))
        for i in range(segments):
            _surface(tri,vertices,(origin,j*segments+i,j*segments+(i+1)%segments),
                     tuple(sign*n for n in normals[j]))
    return vertices,tri

def _roof_geometry(width, depth, form, eave, rise):
    hw,hd=width/2,depth/2
    rings=[((-hw,-hd,eave),(hw,-hd,eave),(hw,hd,eave),(-hw,hd,eave))]
    if form=="mansard":
        x,y,z=hw*.87,hd*.62,eave+rise*.74
        rings.append(((-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)))
    ridge=hw if form=="gable" else hw*(.66 if form=="hip" else .70)
    vertices=[p for ring in rings for p in ring]+[(-ridge,0,eave+rise),(ridge,0,eave+rise)]
    triangles=[]
    _surface(triangles,vertices,(0,1,2,3),(0,0,-1))
    if len(rings)==2:
        for i,d in enumerate(((0,-1,1),(1,0,1),(0,1,1),(-1,0,1))):
            j=(i+1)%4
            _surface(triangles,vertices,(i,j,4+j,4+i),d)
    i=4*(len(rings)-1); a=i+4;b=a+1
    for face, direction in (((i,i+1,b,a),(0,-1,1)),((i+1,i+2,b),(1,0,1)),
                            ((i+2,i+3,a,b),(0,1,1)),((i+3,i,a),(-1,0,1))):
        _surface(triangles,vertices,face,direction)
    return vertices,triangles

PART_KINDS = ("floor", "solid-wall", "window-wall", "door-wall", "flat-roof",
              "pitched-roof", "rain-gutter", "downspout")

def build_part(box, mesh, kind, label, position, size, material="chalk", **options):
    """Reusable kit; wall position is center XY/base Z; pose walls by yaw=0/90/180/270.

    Roof position is eave height, gutter position is the center of its open top,
    downspout position is the origin of its local centerline.
    Returns False only when rainwater meshes are requested without a mesh callback.
    """
    if kind not in PART_KINDS:
        raise ValueError(f"Unknown house component: {kind}")
    if len(position)!=3 or len(size)!=3:
        raise ValueError("Component needs position XYZ and size XYZ")
    x,y,z=map(float,position)
    width,depth,height=map(float,size)
    if not all(map(math.isfinite,(x,y,z,width,depth,height))) or min(width,depth,height)<=0:
        raise ValueError("Invalid house component dimensions")
    yaw=options.get("yaw",0)
    if yaw not in (0,90,180,270):
        raise ValueError("Kit parts rotate in quarter turns")
    turn=yaw//90
    co,si=((1,0),(0,1),(-1,0),(0,-1))[turn]

    def at(p):
        a,b,c=p
        return (x+co*a-si*b,y+si*a+co*b,z+c)

    def put(part,p,d,m,roll=0,collision=False):
        if "house_"+m not in PALETTE:
            raise ValueError(f"Unknown architectural material: {m}")
        if roll and turn%2:
            raise ValueError("Quarter-turn inclined boxes require a mesh callback")
        if turn%2:
            d=(d[1],d[0],d[2])
        box(label+" · "+part,at(p),d,"house_"+m,
            roll=(-roll if turn==2 else roll),collision=collision)

    def put_mesh(part,data,m):
        pts,faces=data
        mesh(label+" · "+part,[at(p) for p in pts],faces,"house_"+m)

    def wall_rect(part,x0,x1,z0,z1):
        if x1-x0>1e-6 and z1-z0>1e-6:
            put(part,((x0+x1)/2,0,(z0+z1)/2),(x1-x0,depth,z1-z0),material,collision=True)

    if kind=="floor":
        put("dalle de plancher",(0,0,-height/2),(width,depth,height),material,collision=True)
    elif kind=="solid-wall":
        wall_rect("mur plein",-width/2,width/2,0,height)
    elif kind in ("window-wall","door-wall"):
        window=kind=="window-wall"
        opening=options.get("opening_width",108 if window else 106)
        offset=options.get("opening_offset",0)
        floor=options.get("sill",92) if window else 0
        top=options.get("lintel",225 if window else 222)
        a,b=offset-opening/2,offset+opening/2
        if not (-width/2<a<b<width/2 and 0<=floor<top<height):
            raise ValueError("Opening exceeds wall kit piece")
        wall_rect("fascia gauche",-width/2,a,0,height)
        wall_rect("fascia droite",b,width/2,0,height)
        wall_rect("allège",a,b,0,floor)
        wall_rect("linteau porteur",a,b,top,height)
        trim=options.get("trim","pale_stone")
        outer=-depth/2
        mid=(floor+top)/2
        put("linteau saillant",(offset,outer-11,top+7),
            (opening+(26 if window else 42),26,14 if window else 18),trim)
        for side in (-1,1):
            jamb=offset+side*(opening/2+6)
            put("jambage saillant",(jamb,outer-8,mid),(12,22,top-floor),trim)
        if window:
            # Glass is located behind the wall's street-facing surface, not in front of it.
            put("vitrage en retrait",(offset,depth/2-7,mid),(opening-4,5,top-floor-4),"glass",collision=True)
            put("croisée verticale",(offset,depth/2-12,mid),(5,5,top-floor-4),"frame")
            put("croisée horizontale",(offset,depth/2-12,mid),(opening-4,5,6),"frame")
            put("appui en pierre",(offset,outer-7,floor-3),(opening+36,44,13),trim)
            shutter_color=options.get("shutter","sage")
            for side in (-1,1):
                shutter=offset+side*(opening/2+28)
                put("volet battant",(shutter,outer-5,mid),(29,10,top-floor+6),shutter_color)
                for q in (-.28,.28):
                    put("penture",(shutter,outer-12,mid+q*(top-floor)),(26,4,4),"zinc")
        else:
            put("seuil affleurant",(offset,outer+5,-1),(opening+14,60,2),"stone",collision=True)
    elif kind=="flat-roof":
        put("terrasse étanche",(0,0,height/2),(width,depth,height),material)
        for sign in (-1,1):
            put("acrotère",(sign*(width/2-11),0,height+26),(22,depth,52),material)
            put("acrotère",(0,sign*(depth/2-11),height+26),(width-44,22,52),material)
    elif kind=="pitched-roof":
        form=options.get("form","gable")
        if form not in ("gable","mansard","hip"):
            raise ValueError(f"Unknown pitched-roof style: {form}")
        if mesh is None:
            angle=math.degrees(math.atan2(height,depth/2)); slope=math.hypot(height,depth/2)
            for sign in (-1,1):
                put("versant", (0,sign*depth/4,height/2),(width,slope,13),material,roll=sign*angle)
        else:
            put_mesh("toiture "+form,_roof_geometry(width,depth,form,0,height),material)
    elif kind=="rain-gutter":
        if mesh is None:
            return False
        put_mesh("gouttière pendante demi-ronde",half_round_gutter(-width/2,width/2,0,0,
                 options.get("radius",9.),options.get("thickness",1.5)),material)
    elif kind=="downspout":
        if mesh is None:
            return False
        path=options.get("centerline",((0,0,height),(0,0,0)))
        put_mesh("descente pluviale ronde",round_downspout(path,options.get("radius",5.5)),material)
    return True

def build_house(box, mesh, label, center, size=(1200,1100), variant=0):
    """Assemble a house preset from the same independent wall, roof and rainwater kit."""
    if not isinstance(variant,int) or isinstance(variant,bool) or not 0<=variant<len(VARIANTS):
        raise ValueError("Choose house variant 0–4")
    if len(center)!=3 or len(size) not in (2,3):
        raise ValueError("Expected center=(x,y,z), size=(width,depth[,ignored_height])")
    cx,cy,cz=map(float,center)
    width,depth=map(float,size[:2])
    if not all(map(math.isfinite,(cx,cy,cz,width,depth))) or width<760 or depth<650:
        raise ValueError("House footprint must be at least 760 × 650 cm")
    st=VARIANTS[variant]
    fw=width-96; wall=46
    f,b=-depth/2+55,depth/2-55
    h=st["floor"]*st["floors"]
    door_w,door_h=106,222
    left,right=-fw/2,fw/2

    def add(part,p,d,m,roll=0,collision=False):
        box(label+" · "+part,(cx+p[0],cy+p[1],cz+p[2]),d,
            "house_"+m,roll=roll,collision=collision)

    def part(kind,p,size,m,**kw):
        return build_part(box,mesh,kind,label,(cx+p[0],cy+p[1],cz+p[2]),size,m,**kw)

    add("dallage",(0,0,-10),(width,depth,20),"stone",collision=True)
    for sign in (-1,1):
        part("solid-wall",(sign*(fw/2-wall/2),0,0),(b-f,wall,h),st["wall"],yaw=90)
    part("solid-wall",(0,b,0),(fw,wall,h),st["wall"])
    side_timber_phase= -.004 if variant==2 else 0
    for floor in range(st["floors"]):
        z=floor*st["floor"]
        ww=min(108+variant*3,fw*.152)
        xwin=[-fw*(.29+side_timber_phase),fw*(.29-side_timber_phase)]
        if floor and variant in (1,4) and fw>=970:
            xwin=[-fw*.315,0.,fw*.315]
        sill=100 if variant==3 else 92
        lintel=min(st["floor"]-31,225 if variant!=4 else 244)
        bays=[(x,"window-wall") for x in xwin]
        if floor==0:
            bays.append((0.,"door-wall"))
        bays.sort()
        joins=[left]+[(a[0]+b[0])/2 for a,b in zip(bays,bays[1:])]+[right]
        for (x,kind),x0,x1 in zip(bays,joins,joins[1:]):
            middle=(x0+x1)/2
            opts=dict(opening_offset=x-middle,trim=st["trim"])
            if kind=="window-wall":
                opts.update(opening_width=ww,sill=sill,lintel=lintel,shutter=st["shutter"])
            else:
                opts.update(opening_width=door_w,lintel=door_h)
            part(kind,(middle,f,z),(x1-x0,wall,st["floor"]),st["wall"],**opts)
    for sign in (-1,1):
        flank=(fw-door_w-24)/2
        add("soubassement",(sign*(door_w/2+12+flank/2),f-25,17),(flank,10,34),st["base"])
        if st.get("timber"):
            x=sign*fw*.075
            # Keep decorative timber entirely to the sides of the actual doorway.
            if abs(x)>=door_w/2+8:
                add("poteau de colombage",(x,f-28,h/2),(16,12,h),st["trim"] if variant==2 else "oak")
    add("plaque de numéro",(-82,f-30,169),(30,8,21),st["shutter"])
    add("boîte aux lettres",(101,f-73,108),(39,29,25),st["shutter"])
    if st["floors"]>1:
        add("bandeau d'étage",(0,f-26,st["floor"]+13),(fw+6,10,15),st["trim"])

    roof_w,roof_d=width,depth
    g=-roof_d/2-5.;ztop=h-1.
    rise=(185 if st["floors"]==1 else 203)*(depth/1100)**.46
    if st["roof_form"]=="flat":
        rise=25
        part("flat-roof",(0,0,h),(roof_w,roof_d,rise),st["roof"])
        g=-roof_d/2-5.;ztop=h+rise*.6
    else:
        part("pitched-roof",(0,0,h),(roof_w,roof_d,rise),st["roof"],form=st["roof_form"])
    xchim=fw*st["chimney"]
    add("cheminée",(xchim,roof_d*.14,h+rise-10),(59,62,151),st["base"])
    add("chapeau de cheminée",(xchim,roof_d*.14,h+rise+67),(80,81,12),st["roof"])
    if part("rain-gutter",(0,g,ztop),(roof_w,18,9),"zinc"):
        xp=fw/2-18
        path=[(0,g,ztop-7),(0,g+14,ztop-22),(0,f-38,ztop-54),(0,f-38,24),(0,f-56,11)]
        part("downspout",(xp,0,0),(11,11,ztop),"zinc",centerline=path)
        for z in (81,h*.45,h*.68):
            add("collier de descente",(xp,f-36,z),(15,12,5),"zinc")
    if st["roof_form"]=="mansard":
        for sign in (-1,1):
            x=sign*fw*.26; y=-roof_d*.365
            add("lucarne de mansarde",(x,y,h+75),(88,95,107),"pale_stone")
            add("œil de lucarne",(x,y-50,h+77),(57,6,71),"glass")
            add("toit de lucarne",(x,y,h+133),(111,112,12),st["roof"])
    return {
        "variant": st["name"], "floorHeightCm": st["floor"], "storeys": st["floors"],
        "entrance": (cx,cy+f-52,cz), "doorClearanceCm": (door_w,door_h),
        "hasRealRainwaterMeshes": mesh is not None,
    }

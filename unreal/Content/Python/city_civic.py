"""Original modular French town hall. All dimensions in centimeters.

Pass the same box callback as the city builder. Center Z is ground elevation.
No resident, behavior, or path is created. Geometry leaves a real public passage.
"""
import math

PALETTE = {
    "municipal_stone": (.73, .64, .50),
    "municipal_trim": (.88, .80, .64),
    "municipal_slate": (.065, .088, .113),
    "municipal_glass": (.056, .130, .176),
    "municipal_wood": (.29, .146, .068),
    "municipal_metal": (.082, .095, .104),
    "municipal_clock": (.93, .90, .77),
    "municipal_floor": (.61, .57, .51),
    "municipal_blue": (.104, .216, .42),
    "municipal_red": (.49, .067, .055),
    "municipal_white": (.86, .86, .79),
}

def build_municipal(box, label, center, size):
    """Emit the town hall and return local landmark coordinates in world space."""
    if len(center) != 3 or len(size) not in (2, 3):
        raise ValueError("Expected center=(x,y,z), size=(width,depth[,ignored_height])")
    cx, cy, cz = map(float, center)
    width, depth = map(float, size[:2])
    if not all(map(math.isfinite, (cx, cy, cz, width, depth))) or width < 1500 or depth < 1000:
        raise ValueError("Town hall needs a finite footprint of at least 1500 × 1000 cm")
    f, b = -depth/2+48, depth/2-48
    w = width-120
    eave = 690
    door_width, door_height = min(390, w*.26), 330

    def add(part, p, d, mat, roll=0, collision=False):
        box(label+" · "+part, (cx+p[0], cy+p[1], cz+p[2]), d,
            "municipal_"+mat, roll=roll, collision=collision)

    def wall(part, x, y, z, a, d, h):
        add(part, (x,y,z), (a,d,h), "stone", collision=True)

    def span_wall(part, y, opening, clear_h, top, thick):
        side=(w-opening)/2
        for sign in (-1,1):
            wall(part,sign*(opening+side)/2,y,top/2,side,thick,top)
        if top > clear_h:
            wall(part+" · linteau",0,y,(top+clear_h)/2,opening,thick,top-clear_h)

    add("dallage", (0,0,-13), (width,depth,26), "floor", collision=True)
    span_wall("façade",f,door_width,door_height,eave,46)
    wall("mur arrière",0,b,eave/2,w,46,eave)
    for sign in (-1,1):
        wall("mur latéral",sign*(w/2-23),0,eave/2,46,b-f,eave)

    # The limestone portico is outside the rooms and never blocks the central landing.
    portico=min(880,w*.58)
    for sign in (-1,1):
        for x in (door_width/2+65, portico/2-32):
            if x+30 >= portico/2+10:
                continue
            add("socle de colonne",(sign*x,f-99,14),(72,76,28),"trim")
            add("pilastre d'entrée",(sign*x,f-99,175),(44,48,310),"trim",collision=True)
            add("chapiteau",(sign*x,f-99,337),(70,75,25),"trim")
    add("entablement du porche",(0,f-80,365),(portico+65,145,35),"trim")
    for step in range(7):
        add("fronton de pierre",(0,f-69,393+step*17),
            (portico*(1-step/7),89,19),"trim")

    # Two tall stories, with sills and glazed fenestration.
    for sign in (-1,1):
        for fraction in (.25,.36,.46):
            x=sign*w*fraction
            for z in (205,510):
                add("encadrement de fenêtre",(x,f-26,z),(130,13,183),"trim")
                add("fenêtre",(x,f-35,z),(96,9,142),"glass")
                add("croisée verticale",(x,f-41,z),(5,5,142),"trim")
                add("croisée horizontale",(x,f-41,z),(96,5,5),"trim")
                add("appui en pierre",(x,f-38,z-82),(145,36,13),"trim")
    add("bandeau de corniche",(0,f-25,661),(w+22,27,24),"trim")
    add("bandeau d'étage",(0,f-25,355),(w+18,23,14),"trim")
    add("bandeau de soubassement",(0,b+25,20),(w+18,19,40),"trim")

    # Mansard of slate supported by a tiered hull; its maximum width is the footprint.
    add("terrasse technique",(0,0,689),(width,depth,22),"slate")
    for tier in range(1,9):
        shrink=tier/9
        add("mansarde en ardoise",(0,0,eave+tier*15),
            (width*(1-.26*shrink),depth*(1-.32*shrink),18),"slate")
    for sign in (-1,1):
        for x in (.29,.40):
            add("lucarne",(sign*w*x,f+79,750),(105,103,118),"trim")
            add("vitrage de lucarne",(sign*w*x,f+25,749),(68,7,78),"glass")
            add("toit de lucarne",(sign*w*x,f+76,813),(121,116,14),"slate")

    # Central clock tower, tricolor, and simple geometric clock readable at distance.
    ty = f+224
    add("beffroi",(0,ty,845),(382,334,480),"stone")
    add("corniche du beffroi",(0,ty,1077),(421,364,31),"trim")
    for tier in range(10):
        add("flèche du beffroi",(0,ty,1100+tier*19),
            (405-tier*32,350-tier*28,22),"slate")
    add("épi de toiture",(0,ty,1300),(16,16,50),"metal")
    face=ty-177
    for iy in range(-4,5):
        h=iy*22
        outer=2*math.sqrt(110**2-h**2)
        inner=2*math.sqrt(91**2-min(abs(h),90)**2)
        add("cerclage de l'horloge",(0,face,941+h),(outer,13,23),"metal")
        if abs(iy) < 4:
            add("cadran d'horloge",(0,face-9,941+h),(inner,8,23),"clock")
    for i in range(12):
        t=i*math.tau/12
        add("index de l'horloge",(math.sin(t)*73,face-16,941+math.cos(t)*73),(8,5,8),"metal")
    add("petite aiguille",(-26,face-19,941),(55,6,9),"metal")
    add("grande aiguille",(0,face-19,970),(7,6,58),"metal")
    add("mât de façade",(305,f-35,700),(9,9,226),"metal")
    for i,mat in enumerate(("blue","white","red")):
        add("drapeau français",(329+i*34,f-35,763),(34,6,72),mat)

    # A true opening connects the entrance hall and the council hall.
    sep=depth*.06
    span_wall("cloison salle du conseil",sep,300,284,320,26)
    for sign in (-1,1):
        add("guichet d'accueil",(sign*w*.23,-depth*.19,55),
            (260,79,110),"wood",collision=True)
        for i in range(3):
            add("banc de la salle",(sign*w*.21,sep+115+i*118,28),
                (300,42,55),"wood",collision=True)
        add("luminaire du hall",(sign*w*.24,-depth*.22,322),
            (12,12,22),"clock")
    add("table du conseil",(0,b-133,47),(w*.42,120,94),"wood",collision=True)
    return {
        "entrance": (cx,cy+f-175,cz),
        "reception": (cx,cy-depth*.19,cz),
        "councilHall": (cx,cy+sep+235,cz),
    }

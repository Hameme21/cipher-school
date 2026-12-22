"""CipherSchool teaching exhibits. Run inside Blender with create_asset(name, project).

Every selectable device is a single named mesh with its own semantic identifier.
All material colours, geometry and animation curves are authored here in metres.
"""

import bpy
import math
from mathutils import Vector, Matrix
from pathlib import Path
from math import pi, sin, cos, radians


PALETTE = {
    # linear RGB, metallic, roughness, emission strength
    'graphite': ((.055, .076, .11), .75, .31, 0),
    'housing': ((.10, .15, .20), .72, .27, 0),
    'gunmetal': ((.24, .31, .38), .82, .27, 0),
    'silver': ((.51, .61, .68), .85, .24, 0),
    'carbon': ((.011, .021, .034), .40, .43, 0),
    'glass': ((.011, .076, .12), .62, .16, 0),
    'enamel': ((.012, .23, .33), .60, .21, 0),
    'cobalt': ((.036, .084, .36), .50, .30, 0),
    'cyan': ((.012, .71, .96), .32, .23, 1.7),
    'trace': ((.015, .35, .53), .5, .33, .44),
    'mint': ((.12, .95, .62), .28, .29, 1.3),
    'amber': ((1, .30, .035), .35, .29, 1.4),
    'ivory': ((.74, .85, .91), .51, .24, 0),
}


class Exhibit:
    def __init__(self, scene):
        self.scene = scene
        self.materials = {}
        self.owned = []
        for name, (rgb, metal, rough, emit) in PALETTE.items():
            m = bpy.data.materials.new('CS | ' + name)
            m.diffuse_color = (*rgb, 1)
            m.use_nodes = True
            shader = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            for key, val in [('Base Color', (*rgb, 1)), ('Roughness', rough),
                             ('Metallic', metal), ('Emission Color', (*rgb, 1)),
                             ('Emission Strength', emit)]:
                shader.inputs[key].default_value = val
            self.materials[name] = m

    def group(self, part, label='', at=(0, 0, 0), yaw=0, select=True):
        return Geometry(self, part, label, at, yaw, select)


class Geometry:
    def __init__(self, exhibit, part, label, at, yaw, select):
        self.exhibit = exhibit
        self.part, self.label, self.at, self.yaw = part, label, at, yaw
        self.select = select
        self.verts, self.faces, self.slots, self.face_colors = [], [], [], []

    def mesh(self, vertices, faces, material):
        start = len(self.verts)
        self.verts.extend(vertices)
        self.faces.extend(tuple(i + start for i in face) for face in faces)
        if material not in self.slots:
            self.slots.append(material)
        self.face_colors.extend([self.slots.index(material)] * len(faces))

    def rings(self, rings, mat, cap=True):
        n = len(rings[0])
        faces = []
        if cap:
            faces.append(tuple(reversed(range(n))))
        for k in range(len(rings)-1):
            i = k*n
            faces.extend((i+j, i+(j+1)%n, i+n+(j+1)%n, i+n+j) for j in range(n))
        if cap:
            faces.append(tuple(range(n*(len(rings)-1), n*len(rings))))
        self.mesh([pt for ring in rings for pt in ring], faces, mat)

    def box(self, p, size, mat, bevel=.035, corner=None):
        x, y, z = p
        a, b, h = (i/2 for i in size)
        e = min(bevel, a*.24, b*.24, h*.40)
        cut = min(corner if corner is not None else e*1.7, a*.45, b*.45)
        def octagon(A,B,C,Z):
            return [(x+u,y+v,z+Z) for u,v in [(-A+C,-B),(A-C,-B),(A,-B+C),
                    (A,B-C),(A-C,B),(-A+C,B),(-A,B-C),(-A,-B+C)]]
        self.rings([octagon(a-e,b-e,max(cut-e*.55,0),-h), octagon(a,b,cut,-h+e),
                   octagon(a,b,cut,h-e), octagon(a-e,b-e,max(cut-e*.55,0),h)], mat)

    def cyl(self, p, radius, height, mat, n=28, bevel=.025):
        x,y,z = p
        b = min(bevel, height*.22, radius*.18)
        self.rings([[(x+r*cos(i*2*pi/n), y+r*sin(i*2*pi/n), z+d) for i in range(n)]
                    for r,d in [(radius-b,-height/2),(radius,-height/2+b),
                    (radius,height/2-b),(radius-b,height/2)]],mat)

    def line(self, pts, radius, mat, n=6, loop=False):
        pts = [Vector(p) for p in pts]
        if len(pts)<2:
            return
        rings=[]
        for i,p in enumerate(pts):
            prev = pts[(i-1)%len(pts)] if i or loop else p
            nxt = pts[(i+1)%len(pts)] if i<len(pts)-1 or loop else p
            direction=(nxt-prev).normalized()
            up = Vector((0,0,1)) if abs(direction.z)<.91 else Vector((0,1,0))
            a=direction.cross(up).normalized()*radius
            b=direction.cross(a).normalized()*radius
            rings.append([tuple(p+a*cos(k*2*pi/n)+b*sin(k*2*pi/n)) for k in range(n)])
        if loop:
            rings.append(rings[0])
        self.rings(rings,mat,not loop)

    def orb(self, p, radius, mat, n=20, m=12):
        x,y,z=p
        self.rings([[(x+radius*cos(lat)*cos(j*2*pi/n),y+radius*cos(lat)*sin(j*2*pi/n),
                      z+radius*sin(lat)) for j in range(n)]
                    for lat in (-pi/2+.0001+i*(pi-.0002)/m for i in range(m+1))],mat)

    def face(self, points, front, back, mat):
        # The front of a display faces -Y. Wind the front toward the observer.
        self.rings([[(x,back,z) for x,z in reversed(points)],
                    [(x,front,z) for x,z in reversed(points)]],mat)

    def done(self):
        mesh = bpy.data.meshes.new(self.part+' geometry')
        mesh.from_pydata(self.verts,[],self.faces)
        mesh.materials.clear()
        for c in self.slots:
            mesh.materials.append(self.exhibit.materials[c])
        if self.faces:
            mesh.polygons.foreach_set('material_index',self.face_colors)
        mesh.update()
        obj=bpy.data.objects.new(self.part,mesh)
        self.exhibit.scene.collection.objects.link(obj)
        obj.location=self.at
        obj.rotation_euler.z=self.yaw
        if self.select:
            obj['part']=self.part
            obj['label']=self.label
        self.exhibit.owned.append(obj)
        return obj


def placement(e, key, label, at, yaw=.18):
    g=e.group(key,label,at,yaw)
    return g


def server(g, height=2.4, width=1.1, slots=9):
    h,w=height,width
    d=w*.83
    g.box((0,0,h/2),(w,d,h),'housing',.065,.075)
    g.box((0,-d/2-.008,h*.50),(w*.88,.046,h*.92),'carbon')
    for x in [-1,1]:
        g.box((x*w*.47,-d*.49,h*.50),(.038,.07,h*.91),'silver')
    for i in range(slots):
        z=.16+(i+.5)*(h-.34)/slots
        slot_h=(h-.34)/slots*.84
        g.box((0,-d*.525,z),(w*.81,.07,slot_h),'gunmetal',.012)
        g.box((-.045*w,-d*.575,z),(w*.57,.038,slot_h*.59),'carbon',.009)
        for k in range(5):
            g.box((w*(-.27+k*.084),-d*.60,z),(.019,.02,slot_h*.50),'housing',.003)
        g.box((w*.29,-d*.59,z),(w*.068,.02,.024),'cyan' if i%4 else 'amber',.003)
    for k in range(7):
        g.box((0,-d*.32+k*d*.103,h+.004),(w*.73,d*.035,.013),'carbon',.002)
    # side perforations, tall front edge light and side asset stripes
    for k in range(6):
        g.box((w/2+.006,d*(.1+k*.045),h*.6),(.013,.016,h*.55),'carbon',.002)
    g.box((-w*.45,-d*.545,h*.78),(.018,.015,h*.31),'trace',.003)


def screen(g, w=1.35, h=.88, z=.78, face='chart'):
    g.box((0,0,.055),(w*.68,.61,.11),'gunmetal')
    g.box((0,.045,z*.55),(.13,.13,z),'housing')
    g.box((0,0,z),(w,.12,h),'gunmetal',.05)
    g.box((0,-.072,z),(w*.91,.026,h*.85),'glass',.02)
    y=-.092
    if face in ('chart','events'):
        for i in range(4):
            hh=h*(.13+[.12,.29,.19,.42][i])
            g.box((w*(-.34+i*.079),y,z-h*.29+hh/2),(w*.047,.012,hh),'cyan' if i%2 else 'trace',.001)
        for i,width in enumerate([.25,.33,.19,.29,.12]):
            g.box((w*(.045+width/2),y,z+h*(.27-i*.112)),(w*width,.013,h*.022),'mint' if i==2 else 'trace',.002)
    elif face=='browser':
        g.box((0,y,z+h*.25),(w*.77,.012,.023),'cyan')
        for i in range(3):
            g.box((-w*.16,y,z+h*(.13-i*.13)),(w*(.43-i*.06),.015,.026),'trace')
        g.box((w*.25,y,z-h*.05),(w*.20,.013,h*.34),'cobalt')
    g.box((0,-.3,.085),(w*.77,.29,.05),'carbon',.013)
    for i in range(3):
        g.box((-.025,-.39+i*.067,.116),(w*.66,.024,.01),'gunmetal',.001)


def device(g, kind='switch', width=1.38):
    w=width
    g.box((0,0,.23),(w,.81,.46),'housing',.06)
    g.box((0,-.413,.24),(w*.92,.035,.31),'carbon')
    for i in range(6):
        x=w*(-.38+i*.145)
        g.box((x,-.439,.225),(w*.10,.034,.11),'gunmetal',.009)
        g.box((x,-.462,.225),(w*.073,.018,.067),'carbon',.003)
        g.box((x,-.464,.334),(w*.051,.01,.018),'mint',.002)
    for i in range(5):
        g.box((w*.26,-.20+i*.095,.465),(w*.28,.034,.009),'carbon',.001)
    if kind=='router':
        for side in [-1,1]:
            g.line([(side*w*.38,.24,.44),(side*w*.47,.26,1.0)],.035,'gunmetal',8)


def databases(g):
    for j in range(3):
        z=.24+j*.40
        g.cyl((0,0,z),.72,.36,'housing',40,.035)
        g.cyl((0,0,z+.145),.727,.035,'gunmetal',40)
        g.cyl((0,0,z-.12),.726,.025,'trace',40)
        g.box((.1,-.711,z),(.32,.02,.025),'cyan',.002)
    g.cyl((0,0,1.24),.54,.025,'carbon',40)


def wall(g, wide=1.8):
    g.box((0,0,.085),(wide+.24,.70,.17),'gunmetal')
    for row in range(4):
        count=3 if row%2==0 else 4
        edges=[-wide/2+i*wide/3 for i in range(4)] if count==3 else [-wide/2,-wide/3,0,wide/3,wide/2]
        for a,b in zip(edges,edges[1:]):
            g.box(((a+b)/2,0,.31+row*.28),(b-a-.032,.40,.255),'housing' if row%2 else 'gunmetal',.026)
            g.box(((a+b)/2,-.205,.226+row*.28),(b-a-.07,.013,.018),'amber',.002)
    g.box((0,0,1.34),(wide+.04,.44,.09),'carbon')


def globe(g,r=.9):
    g.orb((0,0,0),r*.95,'glass',36,20)
    for lat_deg in range(-60,61,20):
        lat=radians(lat_deg)
        g.line([(r*cos(lat)*cos(a*2*pi/64),r*cos(lat)*sin(a*2*pi/64),r*sin(lat)) for a in range(64)],.009,'trace',4,True)
    for lon in range(0,180,20):
        a=radians(lon)
        g.line([(r*cos(t*2*pi/64)*cos(a),r*cos(t*2*pi/64)*sin(a),r*sin(t*2*pi/64)) for t in range(64)],.008,'trace',4,True)
    for a,b in [(-55,39),(-76,8),(-115,52),(5,40),(32,-12),(80,40),(116,14),(143,-26)]:
        a,b=radians(a),radians(b)
        g.orb((r*cos(b)*cos(a),r*cos(b)*sin(a),r*sin(b)),.035,'cyan',10,6)
    # Satellite orbit inclined relative to equator.
    pts=[]
    for i in range(80):
        a=i*2*pi/80
        pts.append((r*1.14*cos(a),r*1.14*sin(a)*.68,r*1.14*sin(a)*.73))
    g.line(pts,.016,'cyan',5,True)


def shield(g,s=1):
    # A gently faceted escutcheon with three material layers and a luminous perimeter.
    outline=[(0,1.27),(.52,1.09),(1.01,.98),(1.01,.19),(.92,-.24),(.68,-.68),(.34,-.99),(0,-1.22),
             (-.34,-.99),(-.68,-.68),(-.92,-.24),(-1.01,.19),(-1.01,.98),(-.52,1.09)]
    def perimeter(scale, y):
        return [(x*scale*s,y*s,z*scale*s) for x,z in outline]
    g.rings([perimeter(.95,.20),perimeter(1,.10),perimeter(1,-.12),perimeter(.94,-.23)],'gunmetal')
    g.line(perimeter(.943,-.231),.033*s,'cyan',8,True)
    g.rings([perimeter(.908,-.225),perimeter(.891,-.266)],'enamel')
    outer=perimeter(.882,-.268)
    center=(0,-.43*s,.08*s)
    for i in range(len(outer)):
        g.mesh([center,outer[i],outer[(i+1)%len(outer)]],[(0,2,1)],'glass' if i>=7 else 'enamel')
    g.line(perimeter(.82,-.303),.014*s,'trace',6,True)
    # Raised segmented geometric keyhole / lock at the centre.
    g.box((0,-.437*s,-.065*s),(.57*s,.112*s,.47*s),'cyan',.045*s)
    g.line([(.192*s*cos(t*pi/24),-.443*s,.13*s+.25*s*sin(t*pi/24)) for t in range(25)],
           .048*s,'cyan',8)
    g.orb((0,-.5*s,-.05*s),.065*s,'glass',14,8)
    g.box((0,-.51*s,-.112*s),(.040*s,.023*s,.087*s),'glass',.003)


def base(e,w,d):
    g=e.group('circuit-board',select=False)
    for z,h,scale,mat in [(-.19,.18,.965,'carbon'),(-.10,.09,1,'gunmetal'),(-.042,.035,.992,'trace'),(.007,.082,1,'graphite')]:
        g.box((0,0,z),(w*scale,d*scale,h),mat,.025,.32)
    for x in (-w/2+.24,w/2-.24):
        for y in (-d/2+.25,d/2-.25):
            g.cyl((x,y,.052),.082,.022,'silver',16,.002)
            g.box((x,y,.064),(.106,.018,.004),'carbon',.001)
    for i in range(14):
        g.box((w*.12+i*.11,-d*.5+.14,.054),(.040,.12 if i%3==0 else .075,.009),'gunmetal',.001)
    for j in range(3):
        g.line([(-w*.46+j*.09,-d*.13,.056),(-w*.46+j*.09,-d*.36,.056),
                (-w*.40+j*.09,-d*.44,.056),(-w*.23+j*.09,-d*.44,.056)],.009,'gunmetal',4)
    g.done()


def animate(obj, prop, values):
    for frame,value in values:
        setattr(obj,prop,value)
        obj.keyframe_insert(data_path=prop,frame=frame,group='Exhibit loop')


def route(e, name, pts, color='cyan', moving=True, phase=0):
    g=e.group('route-'+name,select=False)
    line=[(x,y,.083) for x,y in pts]
    g.line(line,.063,'carbon',8)
    g.line([(x,y,.107) for x,y in pts],.017,'trace',6)
    for x,y in [pts[0],pts[-1]]:
        g.cyl((x,y,.09),.10,.05,'gunmetal',14)
    g.done()
    if moving:
        p=e.group('packet-'+name,select=False)
        p.orb((0,0,0),.088,color,12,7)
        ob=p.done()
        # Return along the same physical channel to make a seamless repeating loop.
        positions=pts + pts[-2:0:-1]
        phase=phase%len(positions)
        positions=positions[phase:]+positions[:phase]+[positions[phase]]
        animate(ob,'location',[(1+round(i*144/(len(positions)-1)),(x,y,.148)) for i,(x,y) in enumerate(positions)])
    return g


def pedestal(e, part, x,y,r):
    g=e.group(part, select=False)
    for z,rad,h,c in [( .12,r,.15,'gunmetal'),(.21,r*.96,.065,'carbon'),(.255,r*.93,.031,'trace'),(.302,r*.86,.077,'graphite')]:
        g.cyl((x,y,z),rad,h,c,56)
    for k in range(24):
        a=2*pi*k/24
        g.line([(x+(r-.02)*cos(a),y+(r-.02)*sin(a),.20),(x+(r-.11)*cos(a),y+(r-.11)*sin(a),.20)],.009,'cyan' if k%6==0 else 'silver',4)
    g.done()


def hero(e):
    base(e,9.35,6.55)
    pedestal(e,'shield-projector',-.1,-.15,1.55)
    for j,(x,y,h,w) in enumerate([(-2.95,1.15,3.02,1.10),(-1.81,1.5,3.3,1.08),(-3.77,.63,2.4,.78)]):
        g=placement(e,'rack-'+str(j+1),'Server rack',(x,y,.055),.06)
        server(g,h,w,11 if j<2 else 8);g.done()
    g=placement(e,'shield','Digital shield',(-.1,-.15,2.40),.27)
    shield(g,1.36)
    ob=g.done()
    animate(ob,'rotation_euler',[(1,(0,0,.27)),(37,(0,0,.4)),(73,(0,0,.27)),(109,(0,0,.14)),(145,(0,0,.27))])
    animate(ob,'location',[(1,(-.1,-.15,2.4)),(73,(-.1,-.15,2.52)),(145,(-.1,-.15,2.4))])
    pedestal(e,'orbital-projector',2.33,1.7,.91)
    g=placement(e,'globe','Digital globe',(2.33,1.70,1.52),0);globe(g,.94)
    ob=g.done();animate(ob,'rotation_euler',[(1,(0,0,-.16)),(73,(0,0,.22)),(145,(0,0,-.16))])
    for j,(x,y,a) in enumerate([(-3.25,-1.55,.27),(-1.72,-2.09,.26)]):
        g=placement(e,'terminal-'+str(j+1),'Operator workstation',(x,y,.052),a);screen(g,1.22,.76,.69);g.done()
    g=placement(e,'firewall','Firewall appliance',(2.32,-1.57,.052),.12);wall(g,1.62);g.done()
    g=placement(e,'switch','Network switch',(3.38,.16,.065),.1);device(g,'switch',1.24);g.done()
    # Floating diagnostic vanes with self-lit graphs.
    for j,(x,y,z,w) in enumerate([(-3.51,.14,3.34,.81),(1.90,.52,2.64,.9)]):
        g=placement(e,'interface-'+str(j+1),'Network telemetry',(x,y,z),.29)
        g.box((0,0,0),(w,.04,.49),'glass')
        g.line([(-w*.46,-.03,.2),(-w*.46,-.03,-.2),(w*.46,-.03,-.2)],.011,'trace',4)
        g.line([(-w*.40+k*w*.073,-.04,-.1+v) for k,v in enumerate([.05,.05,.12,.08,.11,.26,.05,.09,.10,.18,.13])],.012,'cyan',5)
        ob=g.done()
        animate(ob,'location',[(1,(x,y,z)),(73,(x,y,z+.10)),(145,(x,y,z))])
    for n,pts,phase in [('west',[(-3.2,-1.17),(-3.2,-.89),(-2.65,-.34),(-1.45,-.34)],0),
                       ('east',[(1.31,-.45),(1.67,-.45),(2.34,-1.12)],2),
                       ('rack',[(-2.94,.70),(-2.94,.35),(-2.48,-.11),(-1.44,-.11)],1),
                       ('switch',[(2.50,1.07),(2.50,.80),(2.92,.38),(3.38,.38)],2),
                       ('workstation',[(-1.68,-1.85),(-1.46,-1.63),(-.75,-1.63),(-.50,-1.38)],3)]:
        route(e,n,pts,phase=phase)
    # Quarter-length traces breathe in sequence beside the routed data lanes.
    for k in range(3):
        g=e.group('activity-'+str(k),at=(-2.43+k*.23,-.52,.099),select=False)
        g.box((0,0,0),(.18,.025,.026),'cyan',.004)
        ob=g.done()
        animate(ob,'scale',[(1,(.32,1,.5)),(24+k*12,(1,1,1)),(79+k*10,(.34,1,.5)),(145,(.32,1,.5))])
    # Dynamic indicator precisely aligned with a rack bay.
    g=e.group('server-activity',at=(-2.61,.68,2.36),select=False)
    g.orb((0,0,0),.035,'mint',10,5)
    ob=g.done();animate(ob,'scale',[(1,(.6,)*3),(42,(1.5,)*3),(81,(.6,)*3),(112,(1.2,)*3),(145,(.6,)*3)])

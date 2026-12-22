"""Run in Blender after build_assets.py. Each exhibit has an independent scene."""
from pathlib import Path
import bpy
from mathutils import Vector

PARTS = {
    'network': [('client','screen'),('switch','switch'),('router','router'),('server','rack')],
    'dns': [('browser','screen'),('resolver','router'),('root','globe'),('tld','rack'),('authoritative','database')],
    'firewall': [('client','screen'),('firewall','wall'),('server','rack')],
    'crypto': [('plaintext','doc'),('public-key','key'),('ciphertext','database'),('private-key','key')],
    'auth': [('user','screen'),('application','rack'),('identity','badge'),('mfa','key')],
    'phishing': [('sender','screen'),('link','doc'),('attachment','drive'),('report','badge')],
    'web': [('browser','screen'),('application','rack'),('database','database')],
    'soc': [('sensor','router'),('events','database'),('analyst','screen'),('alert','badge')],
    'forensics': [('source','drive'),('copy','drive'),('hash','screen'),('ledger','doc')],
    'incident': [('detect','screen'),('contain','wall'),('recover','database'),('restore','rack')]
}

def educational(e, key):
    if key == 'osi':
        base(e,4.2,3.1)
        for i, part in enumerate(['physical','data-link','network','transport','session','presentation','application']):
            g=placement(e,part,part.title(),(0,0,.16+.40*i),0)
            g.box((0,0,0),(2.65,1.64,.22),'housing',.055,.20)
            g.box((0,-.80,.015),(2.31,.04,.09),'cyan' if i%2 else 'trace')
            for j in range(i+1): g.cyl((-.90+.29*j,-.63,.12),.057,.023,'mint',12)
            ob=g.done();animate(ob,'location',[(1,(0,0,.16+.40*i)),(73,(0,0,.16+.50*i)),(145,(0,0,.16+.40*i))])
        return
    parts=PARTS[key]
    base(e,2.05*len(parts)+.85,3.8)
    positions=[]
    for i,(part,shape) in enumerate(parts):
        x=(i-(len(parts)-1)/2)*2.04
        y=.52 if i%2 else -.49
        positions.append((x,y))
        g=placement(e,part,part.replace('-',' ').title(),(x,y,.10),.10)
        if shape=='screen': screen(g,1.48,.99,.85,'browser' if key in ['web','phishing','dns'] else 'events')
        elif shape=='rack': server(g,2.03,.95,6)
        elif shape=='database': databases(g)
        elif shape in ['switch','router']: device(g,shape)
        elif shape=='wall': wall(g,1.45)
        elif shape=='globe':
            g.cyl((0,0,.12),.65,.20,'housing');g.orb((0,0,1.0),.67,'enamel')
            for loop in range(4):
                a=pi*loop/4
                g.line([(.69*cos(t*pi/36)*cos(a),.69*cos(t*pi/36)*sin(a),1+.69*sin(t*pi/36)) for t in range(72)],.016,'cyan',5,True)
        elif shape=='key':
            g.box((0,0,.18),(.97,.67,.32),'gunmetal')
            g.box((0,0,.69),(.18,.16,1.06),'cyan')
            g.box((.17,0,.40),(.36,.15,.12),'cyan')
            g.line([(.35*cos(t*pi/24),0,1.48+.35*sin(t*pi/24)) for t in range(48)],.08,'cyan',8,True)
        elif shape=='badge':
            g.cyl((0,0,.12),.58,.22,'gunmetal');shield(g,.67)
            # Elevate the emblem above its base.
            g.verts=[(x,y,z+.92) if n>=4*28 else (x,y,z) for n,(x,y,z) in enumerate(g.verts)]
        elif shape=='drive':
            g.box((0,0,.27),(1.28,1.1,.53),'gunmetal',.09);g.cyl((-.15,.09,.56),.38,.04,'carbon');g.cyl((-.15,.09,.59),.11,.02,'cyan')
            g.line([(.45,-.37,.56),(.23,-.06,.61),(.03,.06,.61)],.037,'silver')
        else:
            for j in range(3):g.box((.04*j,-.03*j,.10+j*.10),(1.14,1.46,.075),'gunmetal')
            for j in range(5):g.box((-.04,-.4+.17*j,.35),(.75 if j<4 else .42,.03,.014),'cyan' if j==4 else 'trace')
        g.done()
    for i in range(len(positions)-1):
        x,y=positions[i];u,v=positions[i+1]
        route(e,'hop-'+str(i),[(x+.48,y),((x+u)/2,y),((x+u)/2,v),(u-.48,v)],color='amber' if key=='firewall' and i==0 else 'cyan',phase=i)

def create_asset(name, project):
    root=Path(project); original=bpy.context.window.scene
    sc=bpy.data.scenes.new('CipherSchool - '+name)
    bpy.context.window.scene=sc
    try:
        e=Exhibit(sc);hero(e) if name=='hero' else educational(e,name)
        sc.frame_start=1;sc.frame_end=145;sc.render.fps=24;sc.frame_set(1)
        sc.world=bpy.data.worlds.new('Studio '+name);sc.world.color=(.13,.17,.23)
        sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.use_denoising=True
        sc.render.resolution_x=1000 if name=='hero' else 680
        sc.render.resolution_y=700 if name=='hero' else 440
        sc.render.resolution_percentage=100;sc.render.film_transparent=True
        def light(label,location,power,color,size):
            data=bpy.data.lights.new(label,'AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=size
            obj=bpy.data.objects.new(label,data);sc.collection.objects.link(obj);obj.location=location;obj.rotation_euler=(Vector((0,0,.5))-obj.location).to_track_quat('-Z','Y').to_euler()
        light('Softbox',(-5,-7,9),1500,(.76,.88,1),7)
        light('Cyan rim',(2,6,6),1300,(.16,.67,1),5)
        light('Fill',(8,-4,6),900,(.61,.72,1),5)
        bpy.context.view_layer.update()
        cam=bpy.data.cameras.new('Exhibit lens');cam.type='ORTHO';ob=bpy.data.objects.new('Exhibit camera',cam);sc.collection.objects.link(ob);sc.camera=ob
        direction=Vector((.70,-1.36,.87)).normalized()
        rot=(-direction).to_track_quat('-Z','Y');inv=rot.inverted()
        pts=[inv@(o.matrix_world@Vector(v)) for o in e.owned for v in o.bound_box]
        a=Vector([min(v[i] for v in pts) for i in range(3)]);b=Vector([max(v[i] for v in pts) for i in range(3)])
        center=rot@((a+b)*.5);ob.location=center+direction*17;ob.rotation_euler=rot.to_euler()
        cam.ortho_scale=max((b.x-a.x),(b.y-a.y)*sc.render.resolution_x/sc.render.resolution_y)*1.10
        for folder in ['blender/scenes','public/assets/models','public/assets/images']:(root/folder).mkdir(parents=True,exist_ok=True)
        bpy.context.view_layer.update()
        sc.render.image_settings.file_format='WEBP';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.quality=84
        sc.render.filepath=str(root/'public/assets/images'/(name+'.webp'))
        bpy.data.libraries.write(str(root/'blender/scenes'/(name+'.blend')),{sc},compress=True,fake_user=True)
        bpy.ops.export_scene.gltf(filepath=str(root/'public/assets/models'/(name+'.glb')),export_format='GLB',use_active_scene=True,export_extras=True,export_cameras=True,export_lights=False,export_animation_mode='SCENE',export_frame_step=6)
        bpy.ops.render.render(write_still=True,scene=sc.name)
    finally:
        bpy.context.window.scene=original
        # Remove only this newly authored exhibit; the source scene remains untouched.
        for obj in list(sc.objects):bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.scenes.remove(sc)

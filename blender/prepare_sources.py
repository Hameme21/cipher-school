"""Convert scene-only exports to editable projects in a separate Blender process.

Run from the project root with blender -b --factory-startup -P blender/prepare_sources.py.
"""
from pathlib import Path
import bpy

for source in sorted(Path("blender/scenes").glob("*.blend")):
    bpy.ops.wm.open_mainfile(filepath=str(source.resolve()))
    scene = bpy.data.scenes["CipherSchool - " + source.stem]
    bpy.context.window.scene = scene
    scene.frame_set(1)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.region_3d.view_perspective = "CAMERA"
                area.spaces.active.overlay.show_overlays = False
                area.spaces.active.shading.color_type = "MATERIAL"
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(source.resolve()), compress=True)

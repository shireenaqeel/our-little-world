"""Renders the room's furniture as images that line up with the room drawing.

Run it through tools/room-art/render.sh, which exports the room themes and
starts Blender in the background.

The furniture is built in a space that matches src/features/world/geometry.ts:
a floor point (u, v) sits at (u * S, -v * S, 0), and the camera is set so
that point lands exactly where P(u, v) puts it in the drawing. Heights are
in the drawing's own units (WALL_HEIGHT is 300), so numbers from geometry.ts
can be used as they are.

Walls, floor, the window's view and anything that changes during the day
stay in the drawing. Blender draws the furniture and the things hung on the
walls, with their shadows falling on the walls and floor.
"""

import json
import math
import os
import subprocess
import sys

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

# ------------------------------------------------------------------ arguments

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


THEMES_JSON = arg("--themes")
OUT_DIR = arg("--out")
TS_OUT = arg("--ts")
ONLY = arg("--theme")
SCALE = float(arg("--scale", "2"))
SAMPLES = int(arg("--samples", "96"))
DRAFT = "--draft" in argv

# ------------------------------------------------------------------ geometry
# Mirrors geometry.ts. Keep the two in step.

VIEW = {"x": 40, "y": -86, "w": 720, "h": 700}
WALL_HEIGHT = 300
UNIT = 100.0  # drawing units per Blender unit, across the screen
S = 320 * math.sqrt(2) / UNIT  # length of a floor edge
HK = 1 / (UNIT * math.cos(math.radians(30)))  # one drawing unit of height
WU = 0.894 / (UNIT * math.sqrt(0.5))  # one unit along a picture on a wall


def F(u, v, h=0.0):
    """Floor point (u, v), lifted h drawing units."""
    return Vector((u * S, -v * S, h * HK))


def P(u, v):
    """geometry.ts P(): floor point to drawing units."""
    return (80 + 320 * u + 320 * v, 410 - 160 * u + 160 * v)


FURNITURE = {
    "fridge": dict(u=0.84, v=0.04, w=0.13, d=0.2, h=178),
    "table": dict(u=0.4, v=0.34, w=0.21, d=0.15, h=30),
    "deck": dict(u=0.47, v=0.39, w=0.075, d=0.05, h=7, z=30),
    "plantPot": dict(u=0.05, v=0.03, w=0.07, d=0.07, h=34),
    "rack": dict(u=0.03, v=0.36, w=0.1, d=0.2, h=26),
}
WALL_ITEMS = {
    "window": ("left", 0.07, 262, 104, 118),
    "photos": ("left", 0.47, 270, 186, 150),
    "calendar": ("right", 0.3, 262, 62, 70),
    "chores": ("right", 0.5, 240, 92, 70),
    "door": ("right", 0.74, 212, 72, 212),
}
DOORMAT = (0.8, 0.74, 0.94, 0.92)
LAMP = (0.77, 0.08)
# Pieces an avatar can stand behind, by the name prefixes of their parts.
FRONTS = {"table": ("table.", "deck.", "chai."), "gym": ("rack.",)}
PLANT_TOP = (0.085, 0.065, 36)

# ------------------------------------------------------------------ colours

INK = "#1d1535"
FIXED = {
    "ink": INK,
    "white": "#ffffff",
    "fridge": "#e8f3ff",
    "steel": "#8aa6c4",
    "jar": "#dff6ff",
    "rack": "#3a3f58",
    "rackTop": "#6b7290",
    "calendarRed": "#ff5a5f",
    "cork": "#d9a066",
    "corkFrame": "#9c6a37",
    "mat": "#ffd23f",
    "matEdge": "#d9a32a",
    "letter": "#ffffff",
    "letterPink": "#ffe3ee",
    "seal": "#ff4f8b",
    "soil": "#5b3a22",
    "feet": "#6b4a2f",
    "leafA": "#3ccf7f",
    "leafB": "#27b265",
    "stem": "#178a4c",
    "bloomCentre": "#fff3b0",
    "lit": "#fff3c4",
}
NOTE_COLOURS = ["#ffd23f", "#ff8fc7", "#9fe3c4"]
PLATES = ["#ff4f8b", "#2346ff", "#ffd23f", "#2fb67c"]
POLAROIDS = [
    (0, 18, -6, "#ff9a5c"),
    (52, 4, 5, "#7fd0ff"),
    (104, 22, -3, "#2fb67c"),
    (26, 82, 4, "#ffd23f"),
    (80, 74, -5, "#ff8fc7"),
    (134, 90, 6, "#8a5cf6"),
]
BLOOM_COLOURS = ["#ff7eb6", "#ffd166", "#c39bff", "#ff9e6d", "#7fd8ff", "#ff6b8b"]
BULB_COLOURS = ["#ffd23f", "#ff8fc7", "#9fe3c4", "#ffb26b", "#b8e2ff"]


def linear(hexc):
    h = hexc.lstrip("#")
    s = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in s) + (1.0,)


def mix(a, b, t):
    ha, hb = a.lstrip("#"), b.lstrip("#")
    ca = [int(ha[i : i + 2], 16) for i in (0, 2, 4)]
    cb = [int(hb[i : i + 2], 16) for i in (0, 2, 4)]
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(ca, cb))


_materials = {}


def mat(hexc, rough=0.62, alpha=1.0, emit=0.0):
    key = (hexc, rough, alpha, emit)
    if key in _materials:
        return _materials[key]
    m = bpy.data.materials.new(f"c{hexc.lstrip('#')}")
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = linear(hexc)
    b.inputs["Roughness"].default_value = rough
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
    if emit > 0:
        b.inputs["Emission Color"].default_value = linear(hexc)
        b.inputs["Emission Strength"].default_value = emit
    _materials[key] = m
    return m


# ------------------------------------------------------------------ building


class Group:
    """Objects that make up one piece, so they can be shown or hidden together."""

    def __init__(self, name):
        self.name = name
        self.objects = []

    def add(self, o):
        self.objects.append(o)
        return o


def _finish(o, name, material, group, smooth=True):
    o.name = name
    o.data.materials.clear()
    o.data.materials.append(material if not isinstance(material, str) else mat(material))
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    if group is not None:
        group.add(o)
    return o


def _bevel(o, width, segments=3, by_angle=False):
    if width <= 0:
        return
    m = o.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE" if by_angle else "NONE"
    m.harden_normals = False


def box(name, lo, hi, material, group, bevel=0.03, rot=None, pivot=None):
    """Box between two corners, with rounded edges."""
    lo, hi = Vector(lo), Vector(hi)
    size = hi - lo
    centre = (lo + hi) / 2
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    o = bpy.context.active_object
    o.scale = (abs(size.x), abs(size.y), abs(size.z))
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    _bevel(o, min(bevel, min(abs(size.x), abs(size.y), abs(size.z)) * 0.45))
    if rot is not None:
        turn(o, rot, pivot or centre)
    return _finish(o, name, material, group)


def cyl(name, centre, radius, depth, material, group, axis="Z", bevel=0.02, verts=40, r2=None):
    rot = {"Z": (0, 0, 0), "X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0)}[axis]
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(
            radius=radius, depth=depth, location=centre, rotation=rot, vertices=verts
        )
    else:
        bpy.ops.mesh.primitive_cone_add(
            radius1=radius, radius2=r2, depth=depth, location=centre, rotation=rot, vertices=verts
        )
    o = bpy.context.active_object
    _bevel(o, min(bevel, radius * 0.4, depth * 0.4), by_angle=True)
    return _finish(o, name, material, group)


def ball(name, centre, radius, material, group, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=centre, segments=32, ring_count=16)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(o, name, material, group)


def ring(name, centre, major, minor, material, group, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major, minor_radius=minor, location=centre, rotation=rot,
        major_segments=40, minor_segments=12,
    )
    return _finish(bpy.context.active_object, name, material, group)


def tube(name, points, radius, material, group):
    """A thin round wire through a list of points."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = 3
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, q in zip(sp.points, points):
        p.co = (q[0], q[1], q[2], 1)
    o = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(mat(material) if isinstance(material, str) else material)
    group.add(o)
    return o


def prism(name, outline, depth, material, group, origin, axes):
    """A flat shape (2D outline in wall units) pushed out of a wall by depth."""
    bm = bmesh.new()
    ax, ay, an = axes
    base = [origin + ax * x + ay * y for x, y in outline]
    vs = [bm.verts.new(p) for p in base]
    face = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=an * depth)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return _finish(o, name, material, group, smooth=False)


def turn(o, rot, pivot):
    """Rotate an object (Euler, radians) about a world pivot."""
    from mathutils import Euler

    pivot = Vector(pivot)
    R = Euler(rot).to_matrix().to_4x4()
    o.matrix_world = Matrix.Translation(pivot) @ R @ Matrix.Translation(-pivot) @ o.matrix_world


class Wall:
    """Places things on a wall using the picture units of geometry.ts.

    (px, py) is a point on a wall picture whose top-left corner sits at
    position s along the wall and h drawing units above the floor. d is how
    far out of the wall, in Blender units.
    """

    def __init__(self, side, s, h):
        self.side, self.s, self.h = side, s, h
        if side == "left":
            self.along, self.out = Vector((1, 0, 0)), Vector((0, -1, 0))
            self.origin = Vector((s * S, 0, 0))
        else:
            self.along, self.out = Vector((0, -1, 0)), Vector((-1, 0, 0))
            self.origin = Vector((S, -s * S, 0))

    def at(self, px, py, d=0.0):
        return self.origin + self.along * (px * WU) + Vector((0, 0, (self.h - py) * HK)) + self.out * d

    def rect(self, name, px, py, pw, ph, depth, material, group, d0=0.0, bevel=0.012, tilt=0.0):
        a = self.at(px, py + ph, d0)
        b = self.at(px + pw, py, d0 + depth)
        o = box(name, [min(a[i], b[i]) for i in range(3)], [max(a[i], b[i]) for i in range(3)],
                material, group, bevel=bevel)
        if tilt:
            centre = self.at(px + pw / 2, py + ph / 2, d0)
            turn(o, axis_rot_to_euler(self.out, math.radians(-tilt)), centre)
        return o

    def disc(self, name, px, py, r, depth, material, group, d0=0.0):
        c = self.at(px, py, d0 + depth / 2)
        axis = "Y" if self.side == "left" else "X"
        return cyl(name, c, r * WU, depth, material, group, axis=axis, bevel=depth * 0.4, verts=24)

    def ball(self, name, px, py, r, material, group, d0=0.0):
        return ball(name, self.at(px, py, d0 + r * WU), r * WU, material, group)

    def wire(self, name, pts, radius, material, group, d=0.02):
        return tube(name, [self.at(x, y, d) for x, y in pts], radius, material, group)

    def shape(self, name, outline, depth, material, group, d0=0.0):
        axes = (self.along * WU, Vector((0, 0, -HK)), self.out)
        origin = self.origin + Vector((0, 0, self.h * HK)) + self.out * d0
        return prism(name, outline, depth, material, group, origin, axes)


def axis_rot_to_euler(axis, angle):
    return Matrix.Rotation(angle, 3, axis).to_euler()


def quad_bezier(p0, p1, p2, n=24):
    return [
        (
            (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
            (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
        )
        for t in (i / n for i in range(n + 1))
    ]


# ------------------------------------------------------------------ the pieces


def build_sofa(t, g):
    u0, u1, v1 = 0.24, 0.73, 0.16
    arm = 0.03
    seat_h, arm_h, back_h = 34 * HK, 54 * HK, 86 * HK
    sofa, side = t["sofa"], t["sofaArm"]
    box("sofa.base", F(u0 + arm, 0, 6), F(u1 - arm, v1, 22), side, g, bevel=0.05)
    mid = (u0 + u1) / 2
    for i, (a, b) in enumerate(((u0 + arm, mid), (mid, u1 - arm))):
        box(f"sofa.seat{i}", F(a + 0.003, 0.04, 20), F(b - 0.003, v1 - 0.005, 34), sofa, g, bevel=0.07)
    box("sofa.back", F(u0 + arm, 0, 14), F(u1 - arm, 0.05, 86), sofa, g, bevel=0.1)
    for i, a in enumerate((u0, u1 - arm)):
        box(f"sofa.arm{i}", F(a, 0, 0), F(a + arm, v1, 50), side, g, bevel=0.06)
        c = F(a + arm / 2, v1 / 2, 50)
        cyl(f"sofa.roll{i}", c, arm * S * 0.62, v1 * S, side, g, axis="Y", bevel=0.04)
    for i, (a, b, col, lean) in enumerate(
        ((0.3, 0.45, t["pillows"][0], 0.12), (0.52, 0.67, t["pillows"][1], -0.1))
    ):
        o = box(f"sofa.pillow{i}", F(a, 0.05, 32), F(b, 0.1, 58), col, g, bevel=0.07)
        turn(o, (math.radians(-14), 0, lean), F((a + b) / 2, 0.075, 45))
    box("sofa.throw", F(0.44, 0.06, 34), F(0.57, 0.16, 36), t["rugTrim"], g, bevel=0.012)
    box("sofa.throwFold", F(0.44, 0.155, 12), F(0.57, 0.163, 36), t["rugTrim"], g, bevel=0.01)
    for i, (u, v) in enumerate(((u0 + 0.02, 0.02), (u1 - 0.02, 0.02), (u0 + 0.02, v1 - 0.02), (u1 - 0.02, v1 - 0.02))):
        cyl(f"sofa.foot{i}", F(u, v, 3), 0.04, 6 * HK, FIXED["feet"], g, bevel=0.01)


def build_lamp(t, g, shade_group):
    u, v = LAMP
    cyl("lamp.base", F(u, v, 2), 0.17, 4 * HK, FIXED["ink"], g, bevel=0.03)
    cyl("lamp.pole", F(u, v, 75), 0.024, 146 * HK, FIXED["ink"], g, bevel=0.0, verts=16)
    shade = cyl("lamp.shade", F(u, v, 161), 0.25, 42 * HK, t["lampShade"], g, r2=0.15, bevel=0.02, verts=48)
    ring("lamp.trim", F(u, v, 140), 0.25, 0.012, FIXED["ink"], g)
    lit = cyl("lampLit.shade", F(u, v, 161), 0.252, 42 * HK, mat(FIXED["lit"], emit=2.5), shade_group,
              r2=0.152, bevel=0.02, verts=48)
    return shade, lit


def build_fridge(g):
    f = FURNITURE["fridge"]
    lo, hi = F(f["u"], f["v"], 0), F(f["u"] + f["w"], f["v"] + f["d"], f["h"])
    lo, hi = Vector((lo.x, hi.y, 3 * HK)), Vector((hi.x, lo.y, hi.z))
    box("fridge.body", lo, hi, FIXED["fridge"], g, bevel=0.1)
    x = lo.x - 0.004
    box("fridge.split", (x - 0.01, hi.y + 0.05, 116 * HK), (x + 0.01, lo.y - 0.05, 119 * HK), FIXED["steel"], g, bevel=0.004)
    hy = F(0, 0.205).y
    for i, (z0, z1) in enumerate(((128, 160), (70, 108))):
        box(f"fridge.handle{i}", (x - 0.06, hy - 0.03, z0 * HK), (x - 0.01, hy + 0.03, z1 * HK), FIXED["steel"], g, bevel=0.02)
    for i, (v, h, col) in enumerate(((0.06, 150, NOTE_COLOURS[0]), (0.13, 136, NOTE_COLOURS[1]), (0.09, 96, NOTE_COLOURS[2]))):
        y0, y1 = F(0, v).y, F(0, v + 0.05).y
        o = box(f"fridge.note{i}", (x - 0.012, y1, (h - 22) * HK), (x - 0.002, y0, h * HK), col, g, bevel=0.003)
        turn(o, (math.radians((-1) ** i * 6), 0, 0), o.location)
        ball(f"fridge.magnet{i}", (x - 0.02, (y0 + y1) / 2, (h - 3) * HK), 0.028, PLATES[i], g)
    for i, (du, dv) in enumerate(((0.01, 0.015), (0.12, 0.015), (0.01, 0.185), (0.12, 0.185))):
        cyl(f"fridge.foot{i}", F(f["u"] + du, f["v"] + dv, 1.5), 0.035, 3 * HK, FIXED["ink"], g, bevel=0.01)


def heart_outline(cx, cy, size, n=28):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        x = 16 * math.sin(a) ** 3
        y = 13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)
        pts.append((cx + x * size / 32, cy - y * size / 32))
    return pts


def build_jar(g):
    top = F(0.905, 0.14, FURNITURE["fridge"]["h"])
    r, hgt = 0.15, 0.4
    cyl("jar.glass", top + Vector((0, 0, hgt / 2)), r, hgt, mat(FIXED["jar"], rough=0.15, alpha=0.5), g, bevel=0.05)
    cyl("jar.lid", top + Vector((0, 0, hgt + 0.04)), r * 0.92, 0.09, FIXED["seal"], g, bevel=0.025)
    ring("jar.band", top + Vector((0, 0, hgt - 0.01)), r * 0.98, 0.018, FIXED["seal"], g)
    inside = [(-0.05, -0.04, 0.07, "#ff4f8b"), (0.05, 0.02, 0.1, "#ffd23f"), (-0.02, 0.05, 0.17, "#2fb67c"),
              (0.04, -0.05, 0.22, "#2346ff"), (-0.05, 0.0, 0.27, "#ff8fc7"), (0.02, 0.03, 0.31, "#ffffff")]
    for i, (dx, dy, dz, col) in enumerate(inside):
        o = box(f"jar.note{i}", top + Vector((dx - 0.05, dy - 0.035, dz)), top + Vector((dx + 0.05, dy + 0.035, dz + 0.018)), col, g, bevel=0.005)
        turn(o, (math.radians(12 * (i % 3 - 1)), math.radians(15), math.radians(35 * i)), o.location)


def build_table(t, g):
    f = FURNITURE["table"]
    top_lo, top_hi = F(f["u"], f["v"] + f["d"], 23), F(f["u"] + f["w"], f["v"], 30)
    box("table.top", top_lo, top_hi, t["table"], g, bevel=0.035)
    dark = mix(t["table"], "#000000", 0.18)
    box("table.apron", F(f["u"] + 0.012, f["v"] + f["d"] - 0.012, 19), F(f["u"] + f["w"] - 0.012, f["v"] + 0.012, 24), dark, g, bevel=0.012)
    for i, (du, dv) in enumerate(((0.02, 0.02), (f["w"] - 0.02, 0.02), (0.02, f["d"] - 0.02), (f["w"] - 0.02, f["d"] - 0.02))):
        cyl(f"table.leg{i}", F(f["u"] + du, f["v"] + dv, 11), 0.045, 22 * HK, dark, g, bevel=0.015, verts=20)


def build_deck(g):
    f = FURNITURE["deck"]
    z0 = f["z"]
    lo, hi = F(f["u"], f["v"] + f["d"], z0), F(f["u"] + f["w"], f["v"], z0 + 6)
    box("deck.box", lo, hi, "#ffffff", g, bevel=0.02)
    box("deck.lid", F(f["u"] - 0.003, f["v"] + f["d"] + 0.003, z0 + 5), F(f["u"] + f["w"] + 0.003, f["v"] - 0.003, z0 + 9), FIXED["seal"], g, bevel=0.02)
    mid = F(f["u"] + f["w"] / 2, f["v"] + f["d"] / 2, z0 + 9)
    box("deck.ribbon", mid + Vector((-0.025, -0.13, -0.005)), mid + Vector((0.025, 0.13, 0.008)), "#ffd23f", g, bevel=0.006)
    for i, side in enumerate((-1, 1)):
        ball(f"deck.bow{i}", mid + Vector((side * 0.04, 0, 0.025)), 0.035, "#ffd23f", g, scale=(1.4, 0.8, 0.7))
    fan = [("#2346ff", -24), ("#ff7a5c", -8), ("#2fb67c", 8)]
    base = F(0.585, 0.44, 30)
    for i, (col, ang) in enumerate(fan):
        o = box(f"deck.card{i}", base + Vector((-0.05, -0.075, 0.004 * i)), base + Vector((0.05, 0.075, 0.004 * i + 0.008)), col, g, bevel=0.006)
        turn(o, (0, 0, math.radians(ang)), base + Vector((0, -0.06, 0)))


def build_rack(g):
    f = FURNITURE["rack"]
    lo, hi = F(f["u"], f["v"] + f["d"], 0), F(f["u"] + f["w"], f["v"], f["h"])
    box("rack.body", lo, hi, FIXED["rack"], g, bevel=0.03)
    box("rack.top", F(f["u"] - 0.004, f["v"] + f["d"] + 0.004, f["h"]), F(f["u"] + f["w"] + 0.004, f["v"] - 0.004, f["h"] + 4), FIXED["rackTop"], g, bevel=0.015)
    for i, v in enumerate((0.4, 0.445, 0.49, 0.535)):
        c = F(0.08, v, 37)
        cyl(f"rack.bar{i}", c, 0.016, 0.3, FIXED["ink"], g, axis="X", bevel=0.0, verts=12)
        for j, dx in enumerate((-0.11, 0.11)):
            cyl(f"rack.plate{i}{j}", c + Vector((dx, 0, 0)), 0.078, 0.06, PLATES[i], g, axis="X", bevel=0.015)
    kb = F(0.08, 0.68, 0)
    ball("rack.kettlebell", kb + Vector((0, 0, 0.16)), 0.17, FIXED["ink"], g, scale=(1, 1, 0.92))
    ring("rack.kbHandle", kb + Vector((0, 0, 0.33)), 0.1, 0.026, FIXED["ink"], g, rot=(math.pi / 2, 0, math.pi / 4))


def build_pot(t, g):
    u, v, h = PLANT_TOP
    c = F(u, v, 0)
    cyl("plant.pot", c + Vector((0, 0, 15 * HK)), 0.155, 30 * HK, t["pot"], g, r2=0.175, bevel=0.03)
    ring("plant.rim", c + Vector((0, 0, 31 * HK)), 0.175, 0.03, t["pot"], g)
    cyl("plant.soil", c + Vector((0, 0, 31 * HK)), 0.16, 0.02, FIXED["soil"], g, bevel=0.0)


# Leaves in the order the plant grows them. Each is (lean, reach, length, forward):
# lean is the side it leans to on screen (-1 left .. 1 right), reach how far
# it leans, length the size of the leaf, forward how far it tips toward you.
LEAF_SLOTS = [
    (0.0, 0.15, 0.62, 0.2), (-0.7, 0.55, 0.56, 0.1), (0.7, 0.55, 0.58, 0.15),
    (-0.3, 0.3, 0.66, -0.1), (0.35, 0.3, 0.64, 0.3), (-1.0, 0.8, 0.48, 0.2),
    (1.0, 0.8, 0.5, 0.0), (-0.5, 0.45, 0.6, 0.45), (0.15, 0.2, 0.7, -0.2),
    (0.55, 0.5, 0.55, -0.1), (-0.85, 0.7, 0.52, -0.05), (0.85, 0.7, 0.52, 0.4),
    (-0.15, 0.25, 0.68, 0.35),
]
LEFT_DIR = Vector((-1, -0.25, 0)).normalized()
RIGHT_DIR = Vector((0.25, -1, 0)).normalized()
TOWARD_YOU = Vector((-1, -1, 0)).normalized()


def leaf_tip(i):
    lean, reach, length, fwd = LEAF_SLOTS[i]
    length *= 1.5
    side = LEFT_DIR if lean < 0 else RIGHT_DIR
    horiz = side * abs(lean) * reach + TOWARD_YOU * fwd * 0.35
    d = (Vector((0, 0, 1)) + horiz).normalized()
    u, v, h = PLANT_TOP
    base = F(u, v, h - 4)
    return base, d, length


def build_leaf(i, g):
    base, d, length = leaf_tip(i)
    colour = FIXED["leafA"] if i % 2 else FIXED["leafB"]
    stem_len = length * 0.45
    stem_end = base + d * stem_len
    tube(f"leaf{i}.stem", [base, base + d * stem_len * 0.5 + Vector((0, 0, 0.02)), stem_end], 0.014, FIXED["stem"], g)
    # the blade: a flattened ball, long along d, facing the camera side
    blade_len = length * 0.62
    o = ball(f"leaf{i}.blade", (0, 0, 0), 1.0, colour, g, scale=(0.19 * length, 0.035, blade_len / 2))
    # Teardrop: widest near the stem, pointed at the tip, curling back a little.
    half = blade_len / 2
    for vtx in o.data.vertices:
        t = (vtx.co.z + half) / (2 * half)
        vtx.co.x *= max(0.0, 1.35 - 1.1 * t)
        vtx.co.y += 0.06 * length * t * t
    o.data.update()
    # orient: local Z along d, local Y (thin axis) roughly toward the camera
    zaxis = d
    cam = Vector((-1, -1, 1.2)).normalized()
    xaxis = zaxis.cross(cam).normalized()
    yaxis = zaxis.cross(xaxis)
    rot = Matrix((xaxis, yaxis, zaxis)).transposed().to_4x4()
    centre = stem_end + d * (blade_len / 2 - 0.02)
    o.matrix_world = Matrix.Translation(centre) @ rot
    vein = box(f"leaf{i}.vein", (-0.008, -0.04, -blade_len / 2 * 0.85), (0.008, -0.025, blade_len / 2 * 0.85),
               mix(colour, "#0b4f2b", 0.45), g, bevel=0.003)
    vein.matrix_world = Matrix.Translation(centre) @ rot
    return stem_end + d * blade_len


def build_bloom(i, at, g):
    col = BLOOM_COLOURS[i % len(BLOOM_COLOURS)]
    cam = Vector((-1, -1, 1.15)).normalized()
    a = cam.cross(Vector((0, 0, 1))).normalized()
    b = a.cross(cam).normalized()
    for k in range(5):
        ang = 2 * math.pi * k / 5
        p = at + (a * math.cos(ang) + b * math.sin(ang)) * 0.065
        ball(f"bloom{i}.petal{k}", p, 0.05, col, g, scale=(1, 1, 1))
    ball(f"bloom{i}.centre", at + cam * 0.03, 0.04, FIXED["bloomCentre"], g)


def build_doormat(g):
    u0, v0, u1, v1 = DOORMAT
    box("mat.body", F(u0, v1, 0), F(u1, v0, 3), FIXED["mat"], g, bevel=0.015)
    box("mat.inner", F(u0 + 0.012, v1 - 0.012, 3), F(u1 - 0.012, v0 + 0.012, 3.6), FIXED["matEdge"], g, bevel=0.005)
    for i, (u, v, col, ang) in enumerate(((0.83, 0.78, FIXED["letter"], -8), (0.86, 0.84, FIXED["letterPink"], 12), (0.885, 0.775, FIXED["letter"], 25))):
        lo, hi = F(u, v + 0.06, 3.6 + i * 0.6), F(u + 0.05, v, 4.6 + i * 0.6)
        o = box(f"mat.letter{i}", lo, hi, col, g, bevel=0.006)
        turn(o, (0, 0, math.radians(ang)), (lo + hi) / 2)
        c = (lo + hi) / 2
        flap = box(f"mat.flap{i}", c + Vector((-0.07, -0.005, 0.005)), c + Vector((0.07, 0.005, 0.012)), mix(col, INK, 0.25), g, bevel=0.002)
        turn(flap, (0, 0, math.radians(ang + 45)), c)
    cyl("mat.seal", F(0.885, 0.82, 6.5), 0.035, 0.015, FIXED["seal"], g, bevel=0.005)


def build_window(t, g):
    side, s, h, w, ht = WALL_ITEMS["window"]
    W = Wall(side, s, h)
    style = t.get("window", "classic")
    if style == "porthole":
        # Round brass porthole; the drawing clips the view to the same circle.
        c = W.at(52, 59, 0.06)
        brass = "#c9a24a"
        ring("window.porthole", c, 49 * WU, 6 * WU, brass, g, rot=(math.pi / 2, 0, 0))
        ring("window.portholeInner", W.at(52, 59, 0.03), 45 * WU, 2.5 * WU, mix(brass, INK, 0.25), g, rot=(math.pi / 2, 0, 0))
        for k in range(8):
            a = 2 * math.pi * k / 8
            W.ball(f"window.bolt{k}", 52 + 49 * math.cos(a), 59 + 49 * math.sin(a), 2.6, mix(brass, "#ffffff", 0.3), g, d0=0.1)
        return
    frame = {"classic": "#ffffff", "cottage": t["table"], "steel": "#23262e", "shutters": t["wallCap"]}[style]
    bar = 4 if style == "steel" else 5
    W.rect("window.top", 0, 0, w, 8, 0.07, frame, g)
    W.rect("window.bottom", 0, ht - 8, w, 8, 0.07, frame, g)
    W.rect("window.left", 0, 0, 8, ht, 0.07, frame, g)
    W.rect("window.right", w - 8, 0, 8, ht, 0.07, frame, g)
    cols = [49.5] if style in ("classic", "shutters") else [34, 66]
    rows = [56.5] if style != "steel" else [37, 76]
    for k, x in enumerate(cols):
        W.rect(f"window.barV{k}", x, 8, bar, ht - 16, 0.05, frame, g)
    for k, y in enumerate(rows):
        W.rect(f"window.barH{k}", 8, y, w - 16, bar, 0.05, frame, g)
    W.rect("window.sill", -6, ht - 6, w + 12, 9, 0.16, t["wallCap"] if style != "cottage" else t["table"], g, bevel=0.015)
    if style == "cottage":
        # a flower box under the sill
        W.rect("window.box", 4, ht + 3, w - 8, 16, 0.14, mix(t["table"], "#000000", 0.15), g, bevel=0.012)
        for k in range(9):
            x = 10 + k * 10.5
            W.ball(f"window.flowerLeaf{k}", x, ht + 1, 5.5, "#4f8a4a", g, d0=0.04)
            W.ball(f"window.flower{k}", x + 2, ht - 4 - (k % 2) * 3, 3.6, ["#e8505b", "#f2c14e", "#f59bb5"][k % 3], g, d0=0.08)
    if style in ("classic", "cottage"):
        W.rect("window.rod", -16, -9, w + 32, 5, 0.12, INK, g, d0=0.04, bevel=0.01)
        for i, x0 in enumerate((-14, w - 10)):
            for k in range(3):
                W.rect(f"window.curtain{i}{k}", x0 + k * 8, -6, 9, ht + 8, 0.07, t["curtain"], g, d0=0.05 + 0.02 * (k % 2), bevel=0.03)
            W.rect(f"window.tie{i}", x0 - 1, ht * 0.55, 26, 5, 0.1, mix(t["curtain"], "#ffffff", 0.45), g, d0=0.04, bevel=0.01)
    if style == "shutters":
        for i, x0 in enumerate((-34, w + 4)):
            W.rect(f"window.shutter{i}", x0, 0, 30, ht, 0.04, t["door"], g, bevel=0.012)
            for k in range(11):
                W.rect(f"window.louvre{i}{k}", x0 + 4, 8 + k * 9.6, 22, 4, 0.03, mix(t["door"], "#000000", 0.22), g, d0=0.04, bevel=0.006)


def build_photos(g):
    side, s, h, w, ht = WALL_ITEMS["photos"]
    W = Wall(side, s, h)
    W.wire("photos.string", quad_bezier((-6, 6), (90, -14), (186, 14)), 0.008, INK, g, d=0.015)
    for i, (x, y, r, col) in enumerate(POLAROIDS):
        parts = [
            W.rect(f"photo{i}.card", x, y, 44, 52, 0.02, "#ffffff", g, d0=0.01, bevel=0.006),
            W.rect(f"photo{i}.pic", x + 5, y + 5, 34, 32, 0.006, col, g, d0=0.03, bevel=0.002),
            W.disc(f"photo{i}.sun", x + 16, y + 16, 5, 0.004, "#ffffff", g, d0=0.035),
            W.shape(f"photo{i}.hill", [(x + 5, y + 37), (x + 18, y + 24), (x + 28, y + 32), (x + 39, y + 22), (x + 39, y + 37)], 0.004, mix(col, INK, 0.35), g, d0=0.035),
            W.rect(f"photo{i}.peg", x + 19, y - 4, 6, 10, 0.02, "#c9834f", g, d0=0.02, bevel=0.004),
        ]
        centre = W.at(x + 22, y + 26)
        rot = axis_rot_to_euler(W.out, math.radians(-r))
        for o in parts:
            turn(o, rot, centre)


def build_calendar(g):
    side, s, h, w, ht = WALL_ITEMS["calendar"]
    W = Wall(side, s, h)
    W.rect("calendar.page", 0, 0, w, ht, 0.03, "#ffffff", g, bevel=0.015)
    W.rect("calendar.band", 0, 0, w, 18, 0.034, FIXED["calendarRed"], g, bevel=0.015)
    for i, x in enumerate((16, 46)):
        W.disc(f"calendar.ring{i}", x, 4, 3.2, 0.05, INK, g)


def build_chores(g):
    side, s, h, w, ht = WALL_ITEMS["chores"]
    W = Wall(side, s, h)
    W.rect("chores.frame", -2, -2, w + 4, ht + 4, 0.04, FIXED["corkFrame"], g, bevel=0.012)
    W.rect("chores.cork", 3, 3, w - 6, ht - 6, 0.046, FIXED["cork"], g, bevel=0.005)
    for i, (x, y, col) in enumerate(((10, 10, "#ffffff"), (48, 8, "#ffd23f"), (14, 40, "#ff8fc7"), (52, 38, "#9fe3c4"))):
        W.rect(f"chores.note{i}", x, y, 30, 22, 0.008, col, g, d0=0.046, bevel=0.002)
        W.ball(f"chores.pin{i}", x + 15, y + 3, 2.6, "#ff4f8b", g, d0=0.05)


def build_door(t, g):
    side, s, h, w, ht = WALL_ITEMS["door"]
    W = Wall(side, s, h)
    trim = t["wallCap"]
    W.rect("door.trimL", -7, 0, 7, ht, 0.06, trim, g, bevel=0.012)
    W.rect("door.trimR", w, 0, 7, ht, 0.06, trim, g, bevel=0.012)
    W.rect("door.trimT", -7, -7, w + 14, 7, 0.06, trim, g, bevel=0.012)
    W.rect("door.slab", 0, 0, w, ht, 0.04, t["door"], g, bevel=0.012)
    panel = mix(t["door"], "#ffffff", 0.16)
    W.rect("door.panelTop", 10, 14, 52, 70, 0.012, panel, g, d0=0.04, bevel=0.01)
    W.rect("door.panelBottom", 10, 100, 52, 90, 0.012, panel, g, d0=0.04, bevel=0.01)
    if "wreath" in t["extras"]:
        c = W.at(36, 44, 0.07)
        ring("door.wreath", c, 15 * WU, 5 * WU, "#4f7a45", g, rot=(0, math.pi / 2, 0))
        for k in range(10):
            a = 2 * math.pi * k / 10
            W.ball(f"door.berry{k}", 36 + 15 * math.cos(a), 44 + 15 * math.sin(a), 2.2, "#c0392b", g, d0=0.1)
        for k, dx in enumerate((-4, 4)):
            W.ball(f"door.bow{k}", 36 + dx, 30, 3.6, "#c0392b", g, d0=0.1)
    else:
        W.shape("door.heart", heart_outline(36, 46, 24), 0.014, "#ffd6e8", g, d0=0.05)
    W.rect("door.slot", 18, 91, 34, 7, 0.02, INK, g, d0=0.04, bevel=0.005)
    W.ball("door.knob", 61, 112, 5.5, "#ffd23f", g, d0=0.04)


def build_extras(t, g):
    extras = t["extras"]
    if "fairyLights" in extras:
        W = Wall("left", 0, WALL_HEIGHT)
        pts = []
        for a, c, b in (((8, 14), (65, 38), (123, 14)), ((123, 14), (180, 38), (238, 14)), ((238, 14), (295, 38), (353, 14))):
            pts += quad_bezier(a, c, b, 16)[:-1]
        pts.append((353, 14))
        W.wire("fairy.wire", pts, 0.006, INK, g, d=0.02)
        for i in range(15):
            x = 10 + i * 24
            tt = ((x - 8) % 115) / 115
            y = 14 + 48 * tt * (1 - tt)
            W.ball(f"fairy.bulb{i}", x, y + 3, 3.2, BULB_COLOURS[i % len(BULB_COLOURS)], g, d0=0.02)
    if "bunting" in extras:
        W = Wall("right", 0, WALL_HEIGHT)
        W.wire("bunting.string", quad_bezier((6, 12), (130, 30), (254, 12)), 0.006, INK, g, d=0.02)
        cols = [t["pillows"][0], t["pillows"][1], t["rug"], t["curtain"]]
        for i in range(11):
            x = 12 + i * 22
            tt = (x - 6) / 248
            y = 12 + 36 * tt * (1 - tt)
            W.shape(f"bunting.flag{i}", [(x - 8, y), (x + 8, y), (x, y + 16)], 0.01, cols[i % 4], g, d0=0.02)
    build_signature_pieces(t, g)
    if "shelf" in extras:
        W = Wall("right", 0.04, 178)
        W.rect("shelf.plank", 0, 0, 86, 6, 0.16, t["table"], g, bevel=0.012)
        W.rect("shelf.pot", 8, -14, 14, 14, 0.1, t["pot"], g, d0=0.03, bevel=0.012)
        W.ball("shelf.leaf0", 12, -18, 6, "#3f9a4f", g, d0=0.04)
        W.ball("shelf.leaf1", 19, -20, 5, "#57b062", g, d0=0.06)
        for i, (x, ht, col) in enumerate(((34, 22, t["pillows"][0]), (41, 19, t["pillows"][1]), (48, 24, t["rug"]))):
            W.rect(f"shelf.book{i}", x, -ht, 6.5, ht, 0.12, col, g, d0=0.02, bevel=0.006)
        W.rect("shelf.jar", 63, -12, 12, 12, 0.08, t["pot"], g, d0=0.04, bevel=0.02)


def star_outline(cx, cy, r, points=5):
    pts = []
    for k in range(points * 2):
        a = -math.pi / 2 + math.pi * k / points
        rr = r if k % 2 == 0 else r * 0.45
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return pts


def leaf_outline(cx, cy, length, width, angle):
    pts = []
    for k in range(16):
        t_ = k / 15
        x = (t_ - 0.5) * length
        y = math.sin(math.pi * t_) * width / 2
        pts.append((x, y))
    pts += [(x, -y) for x, y in reversed(pts[1:-1])]
    ca, sa = math.cos(angle), math.sin(angle)
    return [(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in pts]


def bush(name, centre, radius, colours, g, puffs=7):
    """A round leafy plant made of a few overlapping balls."""
    for k in range(puffs):
        a = 2 * math.pi * k / puffs
        off = Vector((math.cos(a) * radius * 0.55, math.sin(a) * radius * 0.55, (k % 3 - 1) * radius * 0.25))
        ball(f"{name}{k}", centre + off, radius * 0.62, colours[k % len(colours)], g)
    ball(f"{name}Top", centre + Vector((0, 0, radius * 0.45)), radius * 0.6, colours[0], g)


def build_signature_pieces(t, g):
    """Each theme's own pieces. They sit where nothing can be tapped or walked to:
    along the right wall under the calendar (u 0.9 to 1, v 0.3 to 0.62), high
    on the walls, and on the table."""
    extras = t["extras"]
    if "beanbag" in extras:
        ball("beanbag", F(0.925, 0.47, 0) + Vector((0, 0, 0.19)), 0.3, "#ff4f8b", g, scale=(1, 1, 0.64))
        ball("beanbag.dent", F(0.915, 0.47, 0) + Vector((0, 0, 0.36)), 0.15, "#ff6b9d", g, scale=(1, 1, 0.3))
    if "starGarland" in extras:
        W = Wall("left", 0.02, 296)
        W.wire("stars.string", quad_bezier((0, 4), (62, 30), (124, 4)), 0.005, INK, g, d=0.02)
        for k in range(6):
            x = 10 + k * 21
            tt = x / 124
            y = 4 + 52 * tt * (1 - tt)
            W.shape(f"stars.star{k}", star_outline(x, y + 9, 8), 0.015, ["#ffd23f", "#2346ff", "#7bd9b3", "#ff4f8b"][k % 4], g, d0=0.02)
    if "beams" in extras:
        oak = "#6b4a33"
        box("beam.left", F(0, 0.035, 282), F(1, 0, 300), oak, g, bevel=0.015)
        box("beam.right", (S - 0.035 * S, -S, 282 * HK), (S, -0.036 * S, 300 * HK), oak, g, bevel=0.015)
        box("post.left", F(0.405, 0.03, 0), F(0.43, 0, 282), oak, g, bevel=0.012)
        box("post.right", (S - 0.03 * S, -0.295 * S, 0), (S, -0.27 * S, 282 * HK), oak, g, bevel=0.012)
        for k, (u0, u1) in enumerate(((0.36, 0.405), (0.43, 0.475))):
            o = box(f"brace.left{k}", F(u0, 0.025, 262), F(u1, 0.005, 270), oak, g, bevel=0.008)
            turn(o, (0, math.radians(-28 if k == 0 else 28), 0), o.location)
    if "readingNook" in extras:
        cyl("nook.pouf", F(0.935, 0.54, 13), 0.2, 26 * HK, "#e3b04b", g, bevel=0.06)
        for k in range(3):
            ring(f"nook.knit{k}", F(0.935, 0.54, 5 + k * 8), 0.205, 0.012, mix("#e3b04b", "#000000", 0.12), g)
        for k, (col, rot) in enumerate((("#b8553a", 6), ("#7a9a76", -10), ("#f2d9b0", 18))):
            c = F(0.945, 0.38, 3 + k * 6)
            o = box(f"nook.book{k}", c + Vector((-0.14, -0.1, 0)), c + Vector((0.14, 0.1, 6 * HK)), col, g, bevel=0.01)
            turn(o, (0, 0, math.radians(rot)), c)
        cyl("nook.mug", F(0.945, 0.38, 22), 0.045, 8 * HK, "#fffaf0", g, bevel=0.01)
    if "heartMirror" in extras:
        W = Wall("right", 0.06, 292)
        W.shape("mirror.frame", heart_outline(30, 30, 58), 0.04, "#e8c36a", g)
        W.shape("mirror.glass", heart_outline(30, 31, 46), 0.012, "#f1f7ff", g, d0=0.04)
    if "pouf" in extras:
        c = F(0.93, 0.52, 0) + Vector((0, 0, 0.17))
        ball("pouf", c, 0.25, "#ffc2da", g, scale=(1, 1, 0.68))
        ball("pouf.button", c + Vector((0, 0, 0.165)), 0.035, "#f6aecb", g, scale=(1, 1, 0.5))
        for k, (dx, dy, r) in enumerate(((0, 0, 0.14), (0.13, 0.05, 0.1), (-0.13, -0.04, 0.1), (0.02, 0.1, 0.09))):
            ball(f"pouf.cloud{k}", F(0.94, 0.36, 0) + Vector((dx, dy, 0.11)), r, "#ffffff", g)
    if "pipes" in extras:
        copper = "#b87333"
        cyl("pipe.left", F(0.5, 0.025, 284), 0.035, S, copper, g, axis="X", bevel=0.0, verts=20)
        cyl("pipe.right", F(0.975, 0.5, 284), 0.035, S, copper, g, axis="Y", bevel=0.0, verts=20)
        ball("pipe.elbow", F(0.975, 0.025, 284), 0.045, copper, g)
        for k in range(4):
            box(f"pipe.clipL{k}", F(0.12 + k * 0.25, 0.03, 278), F(0.14 + k * 0.25, 0, 290), "#2b2b2b", g, bevel=0.006)
    if "recordPlayer" in extras:
        crate = "#a8693c"
        box("crate", F(0.905, 0.56, 0), F(0.985, 0.4, 44), crate, g, bevel=0.015)
        for k in range(3):
            box(f"crate.slat{k}", F(0.9, 0.555, 6 + k * 13), F(0.905, 0.405, 13 + k * 13), mix(crate, "#000000", 0.2), g, bevel=0.005)
        top = F(0.945, 0.48, 44)
        box("player.base", top + Vector((-0.17, -0.15, 0)), top + Vector((0.17, 0.15, 0.08)), "#2a2622", g, bevel=0.015)
        cyl("player.platter", top + Vector((0, 0, 0.1)), 0.12, 0.02, "#111111", g, bevel=0.004)
        cyl("player.label", top + Vector((0, 0, 0.113)), 0.04, 0.008, "#d9694f", g, bevel=0.0)
        o = box("player.arm", top + Vector((0.08, -0.13, 0.11)), top + Vector((0.1, 0.02, 0.13)), "#c9c9c9", g, bevel=0.005)
        turn(o, (0, 0, math.radians(25)), top + Vector((0.09, -0.12, 0.12)))
        for k, col in enumerate(("#e7b84b", "#d9694f", "#2f5d62")):
            c = F(0.885 - k * 0.006, 0.44 + k * 0.05, 18)
            o = box(f"sleeve{k}", c + Vector((-0.012, -0.15, -0.15)), c + Vector((0.012, 0.15, 0.15)), col, g, bevel=0.006)
            turn(o, (0, math.radians(-14), 0), c)
    if "surfboard" in extras:
        c = F(0.955, 0.45, 0) + Vector((0, 0, 0.86))
        board = ball("surfboard", c, 1.0, "#fdfaf2", g, scale=(0.035, 0.18, 0.88))
        stripe = ball("surfboard.stripe", c + Vector((-0.012, 0, 0)), 1.0, "#ff8a65", g, scale=(0.032, 0.05, 0.8))
        for o in (board, stripe):
            turn(o, (0, math.radians(11), 0), F(0.93, 0.45, 0))
    if "lifeRing" in extras:
        W = Wall("right", 0.06, 292)
        centre = W.at(30, 32, 0.1)
        R = 22 * WU
        ring("lifeRing", centre, R, 8 * WU, "#ffffff", g, rot=(0, math.pi / 2, 0))
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            p = centre + W.along * (R * math.cos(a)) + Vector((0, 0, R * math.sin(a)))
            o = box(f"lifeRing.band{k}", p - Vector((0.11, 0.06, 0.06)), p + Vector((0.11, 0.06, 0.06)), "#e8505b", g, bevel=0.04)
            turn(o, axis_rot_to_euler(W.out, a + math.pi / 2), p)
        W.wire("lifeRing.rope", [(30 + 30 * math.cos(a), 32 + 30 * math.sin(a)) for a in (2 * math.pi * i / 40 for i in range(41))], 0.01, "#d8b98a", g, d=0.1)
    if "plants" in extras:
        pot = t["pot"]
        for k, (u, v, r, hh, cols) in enumerate((
            (0.93, 0.55, 0.19, 30, ("#3f8f5a", "#57a86d", "#2f7a4b")),
            (0.945, 0.41, 0.14, 22, ("#6aa84f", "#4f8f3a")),
            (0.95, 0.3, 0.11, 16, ("#2f7a4b", "#3f8f5a")),
        )):
            cyl(f"plants.pot{k}", F(u, v, hh / 2), r, hh * HK, pot, g, r2=r * 1.12, bevel=0.025)
            ring(f"plants.rim{k}", F(u, v, hh), r * 1.12, 0.022, pot, g)
            bush(f"plants.bush{k}", F(u, v, hh) + Vector((0, 0, r * 1.2)), r * 1.15, cols, g)
    if "chai" in extras:
        base = F(0.435, 0.455, 30)
        steel = "#c7ccd1"
        ball("chai.kettle", base + Vector((0, 0, 0.09)), 0.1, steel, g, scale=(1, 1, 0.85))
        cyl("chai.lid", base + Vector((0, 0, 0.18)), 0.05, 0.02, steel, g, bevel=0.006)
        ball("chai.knob", base + Vector((0, 0, 0.205)), 0.018, "#2a2552", g)
        o = cyl("chai.spout", base + Vector((-0.1, -0.06, 0.1)), 0.018, 0.12, steel, g, bevel=0.0, verts=12)
        turn(o, (math.radians(35), math.radians(-40), 0), o.location)
        ring("chai.handle", base + Vector((0.09, 0.06, 0.12)), 0.05, 0.012, "#2a2552", g, rot=(math.pi / 2, 0, math.radians(-30)))
        for k, (u, v) in enumerate(((0.49, 0.475), (0.53, 0.478))):
            c = F(u, v, 30)
            cyl(f"chai.cup{k}", c + Vector((0, 0, 0.045)), 0.038, 0.09, "#f3e6c9", g, r2=0.045, bevel=0.006)
            cyl(f"chai.tea{k}", c + Vector((0, 0, 0.082)), 0.04, 0.008, "#b5733a", g, bevel=0.0)
    if "toran" in extras:
        W = Wall("right", 0.74, 228)
        pts = quad_bezier((-12, 0), (36, 14), (84, 0), 24)
        W.wire("toran.string", pts, 0.006, "#7a4a2a", g, d=0.03)
        for k, (x, y) in enumerate(pts[::2]):
            W.ball(f"toran.marigold{k}", x, y + 2, 4.2, "#f28c1b" if k % 2 else "#f2c12e", g, d0=0.02)
            if k % 2 == 0 and 0 < k < 12:
                W.shape(f"toran.leaf{k}", leaf_outline(x, y + 14, 18, 7, math.pi / 2), 0.008, "#3f8f3a", g, d0=0.035)
    if "lantern" in extras:
        brass = "#c9a24a"
        top = F(0.415, 0.055, 0)
        box("lantern.bracket", F(0.41, 0.06, 252), F(0.42, 0, 256), INK, g, bevel=0.005)
        tube("lantern.chain", [F(0.415, 0.058, 252), F(0.415, 0.055, 232)], 0.006, INK, g)
        cyl("lantern.cap", F(0.415, 0.055, 228), 0.08, 8 * HK, brass, g, r2=0.02, bevel=0.01)
        cyl("lantern.glass", F(0.415, 0.055, 210), 0.07, 28 * HK, mat("#ffe7a8", rough=0.3, emit=0.6), g, bevel=0.01)
        cyl("lantern.base", F(0.415, 0.055, 194), 0.085, 4 * HK, brass, g, bevel=0.01)
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            p = F(0.415, 0.055, 210) + Vector((math.cos(a) * 0.072, math.sin(a) * 0.072, 0))
            box(f"lantern.bar{k}", p - Vector((0.008, 0.008, 0.16)), p + Vector((0.008, 0.008, 0.16)), brass, g, bevel=0.003)


# ------------------------------------------------------------------ scene


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()


def setup_scene():
    sc = bpy.context.scene
    try:
        sc.render.engine = "CYCLES"
    except TypeError as e:
        raise SystemExit(f"Cycles is needed: {e}")
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type != "CPU"]
            if gpus:
                for d in prefs.devices:
                    d.use = True
                sc.cycles.device = "GPU"
                break
        except TypeError:
            continue
    sc.cycles.samples = 16 if DRAFT else SAMPLES
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = round(VIEW["w"] * SCALE)
    sc.render.resolution_y = round(VIEW["h"] * SCALE)
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0

    world = bpy.data.worlds.new("World")
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = linear("#f3f0ff")
    bg.inputs["Strength"].default_value = 0.55

    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 2.4
    sun.angle = math.radians(18)
    sun.color = (1.0, 0.97, 0.92)
    so = bpy.data.objects.new("sun", sun)
    # from the front left, high, so shadows fall back onto the walls
    so.rotation_euler = (math.radians(38), 0, math.radians(-62))
    sc.collection.objects.link(so)

    fill = bpy.data.lights.new("fill", "SUN")
    fill.energy = 0.5
    fill.angle = math.radians(40)
    fo = bpy.data.objects.new("fill", fill)
    fo.rotation_euler = (math.radians(55), 0, math.radians(200))
    sc.collection.objects.link(fo)

    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = VIEW["w"] / UNIT
    cam.sensor_fit = "HORIZONTAL"
    cam.clip_start = 0.1
    cam.clip_end = 200
    co = bpy.data.objects.new("cam", cam)
    co.rotation_euler = (math.radians(60), 0, math.radians(-45))
    sc.collection.objects.link(co)
    sc.camera = co
    # Aim the middle of the frame at the middle of the drawing's view box.
    cx, cy = VIEW["x"] + VIEW["w"] / 2, VIEW["y"] + VIEW["h"] / 2
    xmy = (cx - 80) / (UNIT * math.sqrt(0.5))
    xpy = (410 - cy) / (UNIT * math.sqrt(0.5) * 0.5)
    target = Vector(((xmy + xpy) / 2, (xpy - xmy) / 2, 0))
    bpy.context.view_layer.update()
    forward = co.matrix_world.to_3x3() @ Vector((0, 0, -1))
    co.location = target - forward * 40

    # Planes where the walls and floor are, to catch shadows. The drawing
    # shows the walls; these only darken them.
    catchers = []
    for name, lo, hi in (
        ("floor", (0, -S, -0.02), (S, 0, 0)),
        ("wallLeft", (0, 0, 0), (S, 0.02, WALL_HEIGHT * HK)),
        ("wallRight", (S, -S, 0), (S + 0.02, 0, WALL_HEIGHT * HK)),
    ):
        o = box(f"catch.{name}", lo, hi, "#ffffff", None, bevel=0)
        o.is_shadow_catcher = True
        o.visible_shadow = False
        catchers.append(o)
    return catchers


def check_projection():
    sc = bpy.context.scene
    worst = 0.0
    for u, v, h in ((0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0), (1, 0, 300), (0.5, 0.5, 100)):
        n = world_to_camera_view(sc, sc.camera, F(u, v, h))
        x = VIEW["x"] + n.x * VIEW["w"]
        y = VIEW["y"] + (1 - n.y) * VIEW["h"]
        px, py = P(u, v)
        worst = max(worst, abs(x - px), abs(y - (py - h)))
    if worst > 0.05:
        raise SystemExit(f"Camera does not match the drawing (off by {worst:.3f} units)")
    print(f"camera matches the drawing to {worst:.4f} units")


# ------------------------------------------------------------------ rendering


def evaluated_points(objects):
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objects:
        if o.type not in ("MESH", "CURVE"):
            continue
        eo = o.evaluated_get(dg)
        me = eo.to_mesh()
        for v in me.vertices:
            yield eo.matrix_world @ v.co
        eo.to_mesh_clear()


def crop_to(objects, margin):
    """Limit the render to the objects' footprint, snapped to whole pixels."""
    sc = bpy.context.scene
    W, H = sc.render.resolution_x, sc.render.resolution_y
    xs, ys = [], []
    for p in evaluated_points(objects):
        n = world_to_camera_view(sc, sc.camera, p)
        xs.append(n.x)
        ys.append(n.y)
    m = margin * SCALE
    x0 = max(0, math.floor(min(xs) * W - m))
    x1 = min(W, math.ceil(max(xs) * W + m))
    y0 = max(0, math.floor(min(ys) * H - m))
    y1 = min(H, math.ceil(max(ys) * H + m))
    r = sc.render
    # Render only around the objects, then cut the exact pixels out ourselves:
    # Blender's own crop rounds the edges its own way.
    r.use_border = True
    r.use_crop_to_border = False
    r.border_min_x, r.border_max_x = max(0, x0 - 2) / W, min(W, x1 + 2) / W
    r.border_min_y, r.border_max_y = max(0, y0 - 2) / H, min(H, y1 + 2) / H
    return {
        "box": (x0, y0, x1, y1),
        "x": round(VIEW["x"] + x0 / SCALE, 2),
        "y": round(VIEW["y"] + (H - y1) / SCALE, 2),
        "w": round((x1 - x0) / SCALE, 2),
        "h": round((y1 - y0) / SCALE, 2),
        "px": (x1 - x0, y1 - y0),
    }


def full_frame():
    r = bpy.context.scene.render
    r.use_border = False
    r.use_crop_to_border = False
    return {"x": VIEW["x"], "y": VIEW["y"], "w": VIEW["w"], "h": VIEW["h"],
            "px": (r.resolution_x, r.resolution_y), "box": None}


def set_roles(show, holdout=(), hide=(), catch=True, catchers=()):
    """show: rendered; holdout: block what's behind them but stay invisible."""
    for o in show:
        o.hide_render = False
        o.is_holdout = False
        o.visible_shadow = True
    for o in holdout:
        o.hide_render = False
        o.is_holdout = True
        o.visible_shadow = False
    for o in hide:
        o.hide_render = True
    for o in catchers:
        o.hide_render = not catch


def render_to(path_png, rect):
    sc = bpy.context.scene
    sc.render.filepath = path_png
    bpy.ops.render.render(write_still=True)


def to_webp(path_png, path_webp, rect, quality=88):
    """Compress to WebP, cutting out the layer's own pixels when it has a box."""
    crop = []
    if rect["box"] is not None:
        x0, y0, x1, y1 = rect["box"]
        H = bpy.context.scene.render.resolution_y
        crop = ["-crop", str(x0), str(H - y1), str(x1 - x0), str(y1 - y0)]
    subprocess.run(
        ["cwebp", "-quiet", "-q", str(quality), "-alpha_q", "100", "-m", "6", "-exact", *crop,
         path_png, "-o", path_webp],
        check=True,
    )
    os.remove(path_png)


# ------------------------------------------------------------------ main


def build_room(t):
    groups = {k: Group(k) for k in ("room", "plant", "lampLit")}
    g = groups["room"]
    build_window(t, g)
    build_photos(g)
    build_calendar(g)
    build_chores(g)
    build_door(t, g)
    build_extras(t, g)
    build_doormat(g)
    build_sofa(t, g)
    build_lamp(t, g, groups["lampLit"])
    build_fridge(g)
    build_jar(g)
    build_table(t, g)
    build_deck(g)
    build_rack(g)
    build_pot(t, g)
    return groups


def main():
    with open(THEMES_JSON) as fh:
        themes = json.load(fh)
    first = themes[0]["id"]
    if ONLY:
        themes = [t for t in themes if t["id"] == ONLY]
    os.makedirs(OUT_DIR, exist_ok=True)
    manifest = {"rooms": {}, "lampLit": None, "leaves": [], "blooms": []}
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    if ONLY and os.path.exists(manifest_path):
        with open(manifest_path) as fh:
            manifest = json.load(fh)

    for n, t in enumerate(themes):
        reset()
        catchers = setup_scene()
        if n == 0:
            check_projection()
        groups = build_room(t)
        room = groups["room"].objects
        lit = groups["lampLit"].objects

        # the room's furniture, full frame
        set_roles(show=room, hide=lit, catchers=catchers)
        rect = full_frame()
        os.makedirs(os.path.join(OUT_DIR, t["id"]), exist_ok=True)
        png = os.path.join(OUT_DIR, t["id"], "room.png")
        render_to(png, rect)
        to_webp(png, png[:-4] + ".webp", rect)
        rect.pop("px"), rect.pop("box")
        manifest["rooms"][t["id"]] = rect
        print(f"rendered {t['id']}")

        # Pieces an avatar can walk behind, cut out so they can be drawn again
        # over the avatar. Everything else still blocks and shadows them.
        fronts = manifest.setdefault("fronts", {})[t["id"]] = {}
        for name, prefixes in FRONTS.items():
            parts = [o for o in room if o.name.startswith(prefixes)]
            rest = [o for o in room if o not in parts]
            set_roles(show=parts, holdout=rest, hide=lit, catchers=catchers)
            for o in rest:
                o.visible_shadow = True
            # The floor and walls still bounce light onto the piece, but stay
            # out of the picture, so it matches the room exactly.
            for o in catchers:
                o.visible_camera = False
            rect = crop_to(parts, 2)
            png = os.path.join(OUT_DIR, t["id"], f"front-{name}.png")
            render_to(png, rect)
            to_webp(png, png[:-4] + ".webp", rect)
            rect.pop("px"), rect.pop("box")
            fronts[name] = rect
        for o in catchers:
            o.visible_camera = True
        set_roles(show=room, hide=lit, catchers=catchers)

        # The lit lamp shade and the plant don't change with the theme, so
        # they're rendered with the first theme only.
        if t["id"] != first:
            continue

        shade = next(o for o in room if o.name == "lamp.shade")
        set_roles(show=lit, holdout=[o for o in room if o is not shade], hide=[shade], catch=False, catchers=catchers)
        rect = crop_to(lit, 2)
        png = os.path.join(OUT_DIR, "lamp-lit.png")
        render_to(png, rect)
        to_webp(png, png[:-4] + ".webp", rect)
        rect.pop("px"), rect.pop("box")
        manifest["lampLit"] = rect
        set_roles(show=[shade], hide=lit, catchers=catchers)

        leaf_groups, bloom_groups = [], []
        for i in range(len(LEAF_SLOTS)):
            lg = Group(f"leaf{i}")
            tip = build_leaf(i, lg)
            bg = Group(f"bloom{i}")
            build_bloom(i, tip, bg)
            leaf_groups.append(lg)
            bloom_groups.append(bg)
        every = [o for gr in leaf_groups + bloom_groups for o in gr.objects]
        os.makedirs(os.path.join(OUT_DIR, "plant"), exist_ok=True)
        cam = bpy.context.scene.camera
        toward = cam.matrix_world.to_3x3() @ Vector((0, 0, 1))
        for kind, gs, store in (("leaf", leaf_groups, manifest["leaves"]), ("bloom", bloom_groups, manifest["blooms"])):
            store.clear()
            for i, gr in enumerate(gs):
                others = [o for o in every if o not in gr.objects]
                # Only the furniture blocks a leaf. Leaves overlap each other by
                # being drawn back to front, since not all of them are shown.
                block = room
                set_roles(show=gr.objects, holdout=block, hide=[o for o in others if o not in block] + lit, catchers=catchers, catch=False)
                rect = crop_to(gr.objects, 10 if kind == "leaf" else 2)
                png = os.path.join(OUT_DIR, "plant", f"{kind}-{i:02d}.png")
                render_to(png, rect)
                to_webp(png, png[:-4] + ".webp", rect)
                rect.pop("px"), rect.pop("box")
                depth = sum((o.matrix_world.translation.dot(toward) for o in gr.objects)) / len(gr.objects)
                store.append({"slot": i, "depth": round(depth, 4), **rect})
                print(f"rendered {kind} {i}")

    with open(manifest_path, "w") as fh:
        json.dump(manifest, fh, indent=2)
    if TS_OUT:
        write_ts(manifest)


def write_ts(m):
    rel = os.path.relpath(OUT_DIR, os.path.dirname(TS_OUT)).replace(os.sep, "/")

    def layer(path, r):
        return f"{{ src: require('{rel}/{path}'), x: {r['x']}, y: {r['y']}, w: {r['w']}, h: {r['h']} }}"

    lines = [
        "// Made by tools/room-art/render.sh from the Blender scene in tools/room-art.",
        "// Re-run that script instead of editing this file.",
        "import type { ImageSourcePropType } from 'react-native';",
        "",
        "import type { RoomThemeId } from './room-themes';",
        "",
        "/** A rendered picture and where it sits, in room units. */",
        "export type ArtLayer = { src: ImageSourcePropType; x: number; y: number; w: number; h: number };",
        "",
        "export const ROOM_ART: Partial<Record<RoomThemeId, ArtLayer>> = {",
    ]
    for tid, r in m["rooms"].items():
        lines.append(f"  {tid}: {layer(f'{tid}/room.webp', r)},")
    lines += ["};", "", f"export const LAMP_LIT: ArtLayer = {layer('lamp-lit.webp', m['lampLit'])};", ""]
    lines += [
        "/** Leaves in the order they grow (slot), listed back to front for drawing. */",
        "export const LEAF_ART: (ArtLayer & { slot: number })[] = [",
    ]
    for r in sorted(m["leaves"], key=lambda r: r["depth"]):
        lines.append(f"  {{ slot: {r['slot']}, ...{layer(f'plant/leaf-{r['slot']:02d}.webp', r)} }},")
    lines += ["];", "", "/** The flower at the tip of each leaf, by slot. */", "export const BLOOM_ART: ArtLayer[] = ["]
    for r in sorted(m["blooms"], key=lambda r: r["slot"]):
        lines.append(f"  {layer(f'plant/bloom-{r['slot']:02d}.webp', r)},")
    lines += [
        "];",
        "",
        "/** The pieces an avatar can walk behind, cut out to draw over it. */",
        "export const FRONT_ART: Partial<Record<RoomThemeId, Record<'table' | 'gym', ArtLayer>>> = {",
    ]
    for tid, fr in m.get("fronts", {}).items():
        lines.append(f"  {tid}: {{")
        for name, r in fr.items():
            lines.append(f"    {name}: {layer(f'{tid}/front-{name}.webp', r)},")
        lines.append("  },")
    lines += ["};", ""]
    with open(TS_OUT, "w") as fh:
        fh.write("\n".join(lines))


if __name__ == "__main__":
    main()

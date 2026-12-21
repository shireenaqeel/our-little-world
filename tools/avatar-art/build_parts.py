"""Builds the avatar's body parts in 3D and renders each one in grey, so the app
can colour them for any look and move them on a jointed 2D rig.

Every part is rendered three ways:
  light   lit grey, as the room is lit: the shading
  shine   the same with no colour of its own: only the gloss
  masks   one per colour (skin, hair, top, ...), anti-aliased
After rendering, light and shine are folded into one overlay (grey plus alpha)
that the app lays over the tinted masks. Each item (a hairstyle, a top, a face
shape) becomes one sheet image: full detail in public/avatar-packs, which the
app downloads when the item is worn, and a half-size preview in assets/avatar,
which ships with the app. The index of what's where is written to
src/features/avatar/avatar-art.ts.

Coordinates: one unit of the rig's 120 x 200 canvas (feet at y 196) is 0.1
Blender units. Canvas (x, y) maps to Blender (x - 60, depth, -y) / 10, with the
camera looking along +Y from the front.

  blender --background --factory-startup --python build_parts.py -- \
      --out assets/avatar --ts src/features/avatar/avatar-art.ts [--only NAME] [--draft]
"""
import hashlib
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


OUT = arg("--out", "assets/avatar")
# Full-detail sheets, served by the web app and downloaded when an item is worn.
HOSTED = arg("--hosted", "public/avatar-packs")
TS = arg("--ts", "src/features/avatar/avatar-art.ts")
ONLY = arg("--only")
HERE = os.path.dirname(os.path.abspath(__file__))
DRAFT = "--draft" in ARGS
PX = 4  # render pixels per canvas unit
GREY = 0.735  # sRGB grey whose linear value is 0.5
SHINE = 0.45  # how strongly gloss shows over a colour

# One body for now: the rig's "regular" build at "mid" height.
SW, WW, HW = 19, 16, 17  # shoulder, waist and hip half widths
TH, SH = 27, 25  # thigh and shin lengths
HIP = 190 - TH - SH
HY = 52  # head centre
ARM_X = (60 - SW + 5, 60 + SW - 5)
LEG_X = (60 - HW * 0.5, 60 + HW * 0.5)

# Colour slots, in the order they're laid down. The first slot of a part
# fills the whole part, so no background shows through where two colours meet.
SLOTS = ["skin", "bottom", "top", "hair", "shoe", "cream", "ink", "pink", "gold", "petal", "pattern"]


# ------------------------------------------------------------------ geometry

def W(x, y, d=0.0):
    """Canvas point to world; d is toward the camera in canvas units."""
    return Vector(((x - 60) / 10, -d / 10, -y / 10))


def link(name, mesh):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def smooth(o, subsurf=2):
    for p in o.data.polygons:
        p.use_smooth = True
    if subsurf:
        m = o.modifiers.new("s", "SUBSURF")
        m.levels = m.render_levels = subsurf
    return o


def loft(name, rings, segs=24, cap_top=True, cap_bottom=True, subsurf=2, cx=60):
    """rings: (canvas y, half width, half depth[, depth offset]) from top to bottom."""
    bm = bmesh.new()
    loops = []
    for y, hw, hd, *rest in rings:
        off = rest[0] if rest else 0.0
        loops.append([bm.verts.new(W(cx + hw * math.cos(2 * math.pi * i / segs), y, off + hd * math.sin(2 * math.pi * i / segs))) for i in range(segs)])
    for a, b in zip(loops, loops[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap_top:
        bm.faces.new(list(reversed(loops[0])))
    if cap_bottom:
        bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return smooth(link(name, me), subsurf)


def ball(name, c, r, scale=(1, 1, 1)):
    """A sphere; scale is (across, up, depth)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = link(name, me)
    o.scale = (r * scale[0] / 10, r * scale[2] / 10, r * scale[1] / 10)
    o.location = c
    return smooth(o, 0)


def capsule(name, x, y0, y1, r, r1=None, d=0.0):
    """An upright capsule from canvas y0 to y1 with round ends."""
    r1 = r1 or r
    rings = []
    for k in range(5):
        a = math.pi / 2 * k / 4
        rings.append((y0 + r - r * math.cos(a), r * math.sin(a) + 0.01, r * math.sin(a) + 0.01, d))
    for k in range(5):
        a = math.pi / 2 * (4 - k) / 4
        rings.append((y1 - r1 + r1 * math.cos(a), r1 * math.sin(a) + 0.01, r1 * math.sin(a) + 0.01, d))
    return loft(name, rings, subsurf=1, cx=x)


def rounded_box(name, c, size, radius):
    """A box with rounded edges; size is (across, up, depth) in canvas units."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0] / 10, size[2] / 10, size[1] / 10)
    bpy.ops.object.transform_apply(scale=True)
    m = o.modifiers.new("b", "BEVEL")
    m.width = radius / 10
    m.segments = 8
    m.limit_method = "NONE"
    o.location = c
    return smooth(o, 1)


def cut(o, point, normal):
    """Keeps the side of a plane that the normal points to, and closes the hole."""
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    mw = Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)
    bmesh.ops.transform(bm, matrix=mw, verts=bm.verts)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=point, plane_no=normal, clear_inner=True)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.transform(bm, matrix=mw.inverted(), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    return o


def tilt(o, degrees, pivot):
    """Turns an object in the picture plane (positive is clockwise on screen) round a canvas point."""
    bpy.context.view_layer.update()
    m = Matrix.Translation(W(*pivot)) @ Matrix.Rotation(math.radians(-degrees), 4, "Y") @ Matrix.Translation(-W(*pivot))
    o.matrix_world = m @ o.matrix_world
    return o


# ------------------------------------------------------------------ colour tags
# Each object carries its colour slot, how much darker than that colour it is
# (a cuff or pocket), and whether it has the stripe pattern.

def tag(o, slot, dark=1.0, pattern=False):
    o["slot"] = slot
    o["dark"] = dark
    o["pattern"] = pattern
    return o


def stripes_factor(nt, y0, period, width):
    """Shader nodes giving 1 on a horizontal stripe and 0 between, in canvas units."""
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    m1 = nt.nodes.new("ShaderNodeMath")
    m1.operation = "MULTIPLY_ADD"
    m1.inputs[1].default_value = -10
    m1.inputs[2].default_value = -y0
    nt.links.new(sep.outputs["Z"], m1.inputs[0])
    m2 = nt.nodes.new("ShaderNodeMath")
    m2.operation = "FLOORED_MODULO"
    m2.inputs[1].default_value = period
    nt.links.new(m1.outputs[0], m2.inputs[0])
    m3 = nt.nodes.new("ShaderNodeMath")
    m3.operation = "LESS_THAN"
    m3.inputs[1].default_value = width
    nt.links.new(m2.outputs[0], m3.inputs[0])
    return m3.outputs[0]


_mats = {}


def grey_mat(dark):
    key = f"grey{dark:.3f}"
    if key not in _mats:
        v = GREY * dark
        lin = v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
        m = bpy.data.materials.new(key)
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        b.inputs["Base Color"].default_value = (lin, lin, lin, 1)
        b.inputs["Roughness"].default_value = 0.62
        _mats[key] = m
    return _mats[key]


def emission_mat(key, stripes=False):
    if key not in _mats:
        m = bpy.data.materials.new(key)
        nt = m.node_tree
        for n in list(nt.nodes):
            if n.type != "OUTPUT_MATERIAL":
                nt.nodes.remove(n)
        out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
        em = nt.nodes.new("ShaderNodeEmission")
        if stripes:
            nt.links.new(stripes_factor(nt, 100, 11, 5), em.inputs["Color"])
        else:
            em.inputs["Color"].default_value = (1, 1, 1, 1)
        nt.links.new(em.outputs[0], out.inputs["Surface"])
        _mats[key] = m
    return _mats[key]


def use(objs, how):
    for o in objs:
        o.data.materials.clear()
        if how == "grey":
            o.data.materials.append(grey_mat(o["dark"]))
        elif how == "black":
            o.data.materials.append(grey_mat(0.0))
        elif how == "pattern":
            o.data.materials.append(emission_mat("pattern", stripes=True))
        else:
            o.data.materials.append(emission_mat("white"))


# ------------------------------------------------------------------ the items
# Each builder returns {part name: [objects]} plus pivots, and the parts that
# hide it (a hairstyle is hidden where the head is in front of it).

def head_shape(face, name="head"):
    if face == "square":
        return rounded_box(name, W(60, HY, 0), (59.4, 60, 52), 24)
    if face == "oval":
        return ball(name, W(60, HY), 27, (1, 31.5 / 27, 0.95))
    return ball(name, W(60, HY), 29.7, (1, 1, 0.95))


def ear_x(face):
    return 27 if face == "oval" else 29.7


def item_face(face):
    ex = ear_x(face)
    return {
        "head": [tag(head_shape(face), "skin")],
        "earL": [tag(ball("earL", W(60 - ex, HY + 3.6, -2), 6.3, (0.75, 1, 0.6)), "skin")],
        "earR": [tag(ball("earR", W(60 + ex, HY + 3.6, -2), 6.3, (0.75, 1, 0.6)), "skin")],
    }, {}, {}


def cap_shell(r=32, y=HY - 4, cut_y=HY - 13, cut_d=24, normal=(0, 0.8, 1), scale=(1.04, 1.0, 0.95)):
    cap = ball("cap", W(60, y), r, scale)
    cut(cap, W(60, cut_y, cut_d), Vector(normal).normalized())
    return tag(cap, "hair")


def hair_front(style):
    """Hair that sits on and around the head, drawn over it."""
    bits = []
    if style == "buzz":
        bits.append(cap_shell(30.8, HY - 1, HY - 12, 22, (0, 0.55, 1), (1.03, 1.02, 1.0)))
    elif style == "crop":
        bits += [cap_shell(), tag(ball("fringe", W(64, HY - 18, 22), 14, (1.7, 0.5, 0.6)), "hair")]
    elif style == "side":
        bits += [
            cap_shell(32.5, HY - 4, HY - 12, 24, (0, 0.75, 1), (1.05, 1.0, 0.96)),
            tilt(tag(ball("swoop", W(52, HY - 19, 21), 15, (1.75, 0.55, 0.7)), "hair"), -12, (52, HY - 19)),
            tag(ball("sideL", W(34, HY - 9, 12), 10, (0.8, 1.3, 0.9)), "hair"),
        ]
    elif style == "curly":
        bits.append(cap_shell(30.5, HY - 1, HY - 15, 20, (0, 0.45, 1), (1.05, 1.02, 1.02)))
        for i in range(13):
            a = math.pi * (1.0 + i / 12)
            for ring, (rr, dd) in enumerate(((29, 10), (25, -12))):
                c = W(60 + rr * math.cos(a), HY - 3 + rr * 0.95 * math.sin(a), dd + (6 if ring == 0 else 0))
                bits.append(tag(ball(f"curl{i}{ring}", c, 9.6 if ring == 0 else 10.5), "hair"))
        for i in range(7):
            x = 38 + i * 7.3
            bits.append(tag(ball(f"fringe{i}", W(x, HY - 13 - 5 * math.sin(math.pi * i / 6), 25 - abs(x - 60) * 0.35), 7.2), "hair"))
    elif style == "long":
        bits += [
            cap_shell(32.5, HY - 3, HY - 13, 24, (0, 0.7, 1), (1.05, 1.02, 0.97)),
            tilt(tag(ball("partL", W(47, HY - 17, 21), 13, (1.5, 0.55, 0.65)), "hair"), 14, (47, HY - 17)),
            tilt(tag(ball("partR", W(73, HY - 17, 21), 13, (1.5, 0.55, 0.65)), "hair"), -14, (73, HY - 17)),
        ]
    elif style in ("bun", "braids"):
        bits += [
            cap_shell(31.2, HY - 2, HY - 13, 23, (0, 0.6, 1), (1.04, 1.02, 0.98)),
            tilt(tag(ball("partL", W(49, HY - 18, 21), 11.5, (1.4, 0.5, 0.6)), "hair"), 10, (49, HY - 18)),
            tilt(tag(ball("partR", W(71, HY - 18, 21), 11.5, (1.4, 0.5, 0.6)), "hair"), -10, (71, HY - 18)),
        ]
        if style == "bun":
            bits.append(tag(ball("bun", W(60, HY - 33, -4), 13), "hair"))
            bits.append(tag(ball("bunTie", W(60, HY - 25, -1), 7.5, (1.2, 0.45, 1.2)), "hair", 0.75))
    elif style == "afro":
        bits.append(cap_shell(31, HY - 1, HY - 14, 22, (0, 0.5, 1), (1.04, 1.02, 1.0)))
        for i in range(9):
            x = 36 + i * 6
            bits.append(tag(ball(f"edge{i}", W(x, HY - 15 - 4 * math.sin(math.pi * i / 8), 24 - abs(x - 60) * 0.3), 6.5), "hair"))
    elif style == "bob":
        bits += [
            cap_shell(32.5, HY - 3, HY - 12, 24, (0, 0.75, 1), (1.05, 1.02, 0.97)),
            tag(ball("fringe", W(60, HY - 17, 24), 15, (2.0, 0.45, 0.55)), "hair"),
        ]
    return bits


def hair_back(style):
    """Hair that hangs behind the head and body, drawn first."""
    if style == "long":
        rings = [(HY - 24, 22, 14, -6), (HY - 8, 33, 20, -8), (HY + 20, 33, 16, -12), (HY + 55, 31, 12, -14), (HY + 74, 27, 9, -14), (HY + 78, 18, 5, -14)]
        return [tag(loft("long", rings, cap_top=True, cap_bottom=True), "hair")]
    if style == "afro":
        bits = [tag(ball("afro", W(60, HY - 4, -6), 42, (1.0, 0.95, 0.85)), "hair")]
        for i in range(14):
            a = 2 * math.pi * i / 14
            bits.append(tag(ball(f"puff{i}", W(60 + 41 * math.cos(a), HY - 4 + 39 * math.sin(a), -4), 12), "hair"))
        return bits
    if style == "braids":
        bits = []
        for side, x in (("L", 30.3), ("R", 89.7)):
            for i in range(6):
                bits.append(tag(ball(f"braid{side}{i}", W(x, HY + 15 + i * 9, -4), 6.2, (1.05, 0.95, 1)), "hair"))
            bits.append(tag(ball(f"tie{side}", W(x, HY + 15 + 6 * 9 - 2, -4), 3.6), "pink"))
        return bits
    if style == "bob":
        rings = [(HY - 26, 20, 16, -4), (HY - 12, 33.5, 27, -4), (HY + 14, 35, 26, -5), (HY + 34, 34, 22, -6), (HY + 38, 24, 14, -6)]
        return [tag(loft("bob", rings, cap_top=True, cap_bottom=True), "hair")]
    return []


def item_hair(style, face):
    return {"hair": hair_front(style)}, {}, {"hair": [head_shape(face, "holdout")]}


def item_hair_back(style):
    return {"hairBack": hair_back(style)}, {}, {}


def item_body():
    parts, pivots = {}, {}
    parts["neck"] = [tag(capsule("neck", 60, 74, 94, 6.6), "skin", 0.88)]
    parts["hips"] = [tag(loft("hips", [(HIP - 14, HW, HW * 0.58), (HIP + 2, HW + 0.5, HW * 0.62), (HIP + 6, HW - 3, HW * 0.5)]), "bottom")]
    for side, x in zip("LR", LEG_X):
        parts[f"thigh{side}"] = [tag(capsule(f"thigh{side}", x, HIP - 6, HIP + TH + 4, 6.8, 6.2), "bottom")]
        foot = HIP + TH + SH + 1.5
        parts[f"shin{side}"] = [
            tag(capsule(f"shin{side}", x, HIP + TH - 3, HIP + TH + SH, 6.0, 5.4), "bottom"),
            tag(ball(f"shoe{side}", W(x, foot, 4), 8, (1, 0.62, 1.35)), "cream"),
            tag(ball(f"sole{side}", W(x, foot + 3.2, 4), 8.3, (1.02, 0.3, 1.38)), "shoe"),
        ]
        parts[f"knee{side}"] = [tag(ball(f"knee{side}", W(x, HIP + TH + 1, 3), 8.2, (1, 0.95, 1)), "bottom")]
        pivots[f"thigh{side}"] = (x, HIP)
        pivots[f"shin{side}"] = (x, HIP + TH)
        pivots[f"knee{side}"] = (x, HIP + TH)
    return parts, pivots, {}


def item_top(style):
    striped = style == "stripes"
    rings = [(87, 6, 5), (89.5, SW - 6, SW * 0.42), (93, SW - 1, SW * 0.5), (101, SW, SW * 0.52), (120, WW, WW * 0.6), (132, HW, HW * 0.6), (140, HW - 1, HW * 0.55)]
    torso = [tag(loft("torso", rings), "top", 1.0, striped)]
    if style == "tee":
        torso.append(tag(loft("collar", [(88, 7.5, 5.5, 0.5), (90.5, 8.5, 6.2, 0.5)], cap_top=False, cap_bottom=False, subsurf=1), "top", 0.78))
    if style == "hoodie":
        bpy.ops.mesh.primitive_torus_add(major_radius=1.25, minor_radius=0.42, major_segments=40, minor_segments=16)
        hood = bpy.context.active_object
        hood.name = "hood"
        hood.scale = (0.9, 0.9, 0.75)
        hood.location = W(60, 90, -1)
        hood.rotation_euler = (math.radians(70), 0, 0)
        torso += [
            tag(smooth(hood, 1), "top", 0.8),
            tag(rounded_box("pocket", W(60, 124, WW * 0.6 - 1), (25, 12, 4), 3), "top", 0.88),
            tag(capsule("stringL", 56, 98, 110, 1.1, d=SW * 0.5 + 1), "cream"),
            tag(capsule("stringR", 64, 98, 110, 1.1, d=SW * 0.5 + 1), "cream"),
        ]
    if style == "overalls":
        torso += [
            tag(rounded_box("bib", W(60, 125, WW * 0.6 + 0.5), (26, 30, 4), 4), "bottom"),
            tilt(tag(capsule("strapL", 49, 92, 112, 2.2, d=SW * 0.5), "bottom"), 8, (49, 102)),
            tilt(tag(capsule("strapR", 71, 92, 112, 2.2, d=SW * 0.5), "bottom"), -8, (71, 102)),
            tag(ball("buttonL", W(50.5, 112, WW * 0.6 + 3), 2.2, (1, 1, 0.6)), "gold"),
            tag(ball("buttonR", W(69.5, 112, WW * 0.6 + 3), 2.2, (1, 1, 0.6)), "gold"),
        ]
    parts = {"torso": torso}
    pivots = {}
    long_sleeve = style != "tee"
    for side, x in zip("LR", ARM_X):
        if long_sleeve:
            upper = [tag(capsule(f"upper{side}", x, 92, 120, 6.2), "top", 1.0, striped)]
            fore = [
                tag(capsule(f"fore{side}", x, 115, 136, 5.7, 5.5), "top", 1.0, striped),
                tag(capsule(f"cuff{side}", x, 131, 137, 6.1), "top", 0.82),
            ]
        else:
            upper = [
                tag(capsule(f"arm{side}", x, 94, 120, 5.6), "skin"),
                tag(capsule(f"sleeve{side}", x, 91, 106, 6.7), "top"),
            ]
            fore = [tag(capsule(f"fore{side}", x, 115, 136, 5.2, 5.0), "skin")]
        fore.append(tag(ball(f"hand{side}", W(x, 138.5, 0), 6.4, (1, 1.05, 0.9)), "skin"))
        parts[f"upper{side}"] = upper
        parts[f"fore{side}"] = fore
        pivots[f"upper{side}"] = (x, 97)
        pivots[f"fore{side}"] = (x, 117.5)
    return parts, pivots, {}


def item_extra(kind, face=None):
    if kind == "cap":
        dome = ball("capDome", W(60, HY - 6), 32.5, (1.06, 0.82, 1.03))
        cut(dome, W(60, HY - 7, 0), Vector((0, 0, 1)))
        brim = ball("capBrim", W(66, HY - 7, 27), 17, (1.25, 0.16, 0.95))
        button = ball("capButton", W(60, HY - 33.5, 0), 3.4, (1, 0.6, 1))
        return {"headwear": [tag(dome, "top"), tag(brim, "top", 0.78), tag(button, "top", 0.78)]}, {}, {"headwear": [head_shape(face, "holdout")]}
    if kind == "headphones":
        bits = []
        for i in range(19):
            a = math.pi * (1.08 + 0.84 * i / 18)
            bits.append(tag(ball(f"band{i}", W(60 + 34 * math.cos(a), HY + 2 + 36 * math.sin(a), 0), 3.4), "ink"))
        ex = ear_x(face) + 3
        for side, s in (("L", -1), ("R", 1)):
            bits.append(tag(rounded_box(f"cup{side}", W(60 + s * ex, HY + 5, 0), (9, 21, 15), 4), "pink"))
        return {"headwear": bits}, {}, {}
    if kind == "flower":
        cx, cy, d = 83.4, 28.6, 18
        bits = [tag(ball(f"petal{i}", W(cx + 5 * math.cos(2 * math.pi * i / 5), cy + 5 * math.sin(2 * math.pi * i / 5), d), 4.2, (1, 1, 0.55)), "petal") for i in range(5)]
        bits.append(tag(ball("middle", W(cx, cy, d + 1.5), 3.1, (1, 1, 0.7)), "gold"))
        return {"headwear": bits}, {}, {}
    raise ValueError(kind)


FACES = ["round", "oval", "square"]
HAIR = ["buzz", "crop", "side", "curly", "long", "bun", "afro", "braids", "bob"]
BACK_HAIR = ["long", "afro", "braids", "bob"]
TOPS = ["tee", "hoodie", "stripes", "overalls"]


def items():
    out = [("body", item_body)]
    out += [(f"top-{t}", lambda t=t: item_top(t)) for t in TOPS]
    out += [(f"face-{f}", lambda f=f: item_face(f)) for f in FACES]
    for h in HAIR:
        out += [(f"hair-{h}-{f}", lambda h=h, f=f: item_hair(h, f)) for f in FACES]
    out += [(f"hair-{h}-back", lambda h=h: item_hair_back(h)) for h in BACK_HAIR]
    out += [(f"extra-cap-{f}", lambda f=f: item_extra("cap", f)) for f in FACES]
    out += [(f"extra-headphones-{f}", lambda f=f: item_extra("headphones", f)) for f in FACES]
    out += [("extra-flower", lambda: item_extra("flower"))]
    return out


# ------------------------------------------------------------------ rendering

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except TypeError:
        pass
    sc.render.film_transparent = True
    sc.render.resolution_x = 120 * PX
    sc.render.resolution_y = 200 * PX
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "16"
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    sc.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.9, 0.87, 1.0, 1)  # the room's lavender sky light
    bg.inputs["Strength"].default_value = 0.55
    # The room's sun and fill, turned to stand where they do for the room's camera.
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 2.4
    sun.angle = math.radians(18)
    sun.color = (1.0, 0.97, 0.92)
    so = bpy.data.objects.new("sun", sun)
    so.rotation_euler = (math.radians(38), 0, math.radians(-17))
    sc.collection.objects.link(so)
    fill = bpy.data.lights.new("fill", "SUN")
    fill.energy = 0.5
    fill.angle = math.radians(40)
    fo = bpy.data.objects.new("fill", fill)
    fo.rotation_euler = (math.radians(55), 0, math.radians(245))
    sc.collection.objects.link(fo)
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = 20
    cam.sensor_fit = "VERTICAL"
    co = bpy.data.objects.new("cam", cam)
    co.rotation_euler = (math.radians(90), 0, 0)
    co.location = W(60, 100, 300)
    sc.collection.objects.link(co)
    sc.camera = co


def render(path, show, everything, holdout, samples, denoise):
    for o in everything:
        o.hide_render = o not in show and o not in holdout
        o.is_holdout = o in holdout
    sc = bpy.context.scene
    sc.cycles.samples = max(4, samples // (4 if DRAFT else 1))
    sc.cycles.use_denoising = denoise
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def render_item(name, build, tmp):
    setup()
    parts, pivots, hidden_by = build()
    holders = [o for objs in hidden_by.values() for o in objs]
    everything = [o for objs in parts.values() for o in objs] + holders
    info = {}
    for part, objs in parts.items():
        hold = hidden_by.get(part, [])
        base = os.path.join(tmp, f"{name}.{part}")
        use(objs, "grey")
        render(base + ".light.png", objs, everything, hold, 64, True)
        use(objs, "black")
        render(base + ".shine.png", objs, everything, hold, 64, True)
        slots = sorted({o["slot"] for o in objs}, key=SLOTS.index)
        for slot in slots:
            mine = [o for o in objs if o["slot"] == slot]
            use(mine, "white")
            render(f"{base}.{slot}.png", mine, everything, hold + [o for o in objs if o not in mine], 32, False)
        striped = [o for o in objs if o["pattern"]]
        if striped:
            use(striped, "pattern")
            render(f"{base}.pattern.png", striped, everything, hold + [o for o in objs if o not in striped], 32, False)
            slots.append("pattern")
        info[part] = {"slots": slots, "pivot": pivots.get(part)}
    return info


# ------------------------------------------------------------------ packing

def load(path):
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = "Non-Color"  # keep the stored sRGB numbers as they are
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]
    bpy.data.images.remove(img)
    return a


def lin(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def srgb(x):
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 0), 1 / 2.4) - 0.055)


def blur(x, r=4, passes=2):
    for _ in range(passes):
        for ax in (0, 1):
            pad = [(r + 1, r) if i == ax else (0, 0) for i in range(2)]
            c = np.cumsum(np.pad(x, pad, mode="edge"), axis=ax)
            n = c.shape[ax]
            x = (np.take(c, range(2 * r + 1, n), axis=ax) - np.take(c, range(0, n - 2 * r - 1), axis=ax)) / (2 * r + 1)
    return x


def spread(val, cov):
    """Carries values from inside a part out to its anti-aliased edge."""
    m = (cov > 0.9).astype(np.float32)
    soft = blur(val * m) / np.maximum(blur(m), 1e-4)
    return np.where(m > 0, val, np.where(blur(m) > 1e-4, soft, val))


def light_of(base):
    L1, L0 = load(base + ".light.png"), load(base + ".shine.png")
    cov = L1[..., 3]
    light = np.maximum(lin(L1[..., :3]) - lin(L0[..., :3]), 0) / 0.5  # per channel
    return cov, light, lin(L0[..., :3].mean(-1))


def save_png(arr, path):
    h, w = arr.shape[:2]
    img = bpy.data.images.new("sheet", w, h, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels[:] = np.clip(arr[::-1], 0, 1).astype(np.float32).ravel()
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def pack(name, info, tmp, gain):
    """Crops each part, folds light and shine into one overlay, and stacks every
    layer of the item into one sheet."""
    layers, placed = [], {}
    for part, pinfo in info.items():
        base = os.path.join(tmp, f"{name}.{part}")
        cov, light, shine = light_of(base)
        ys, xs = np.nonzero(cov > 0.004)
        if not len(xs):
            continue
        x0, x1, y0, y1 = max(xs.min() - 2, 0), xs.max() + 3, max(ys.min() - 2, 0), ys.max() + 3
        E = spread(light.mean(-1), cov)
        S = spread(shine, cov)
        a1 = 1 - srgb(np.clip(E / gain, 0, 1))
        a2 = np.clip(srgb(S) * SHINE, 0, 1)
        A = 1 - (1 - a1) * (1 - a2)
        g = np.where(A > 1e-4, a2 / np.maximum(A, 1e-4), 0)
        over = np.dstack([g, g, g, A * cov])[y0:y1, x0:x1]
        part_layers = []
        for i, slot in enumerate(pinfo["slots"]):
            m = load(f"{base}.{slot}.png")
            alpha = cov if i == 0 else m[..., :3].mean(-1) * m[..., 3]
            part_layers.append((slot, np.dstack([np.ones_like(alpha)] * 3 + [alpha])[y0:y1, x0:x1]))
        part_layers.append(("light", over))
        placed[part] = {
            "x": x0 / PX, "y": y0 / PX, "w": (x1 - x0) / PX, "h": (y1 - y0) / PX,
            "pivot": pinfo["pivot"], "layers": [],
        }
        for slot, arr in part_layers:
            layers.append((part, slot, arr))
    # one column of layers, 2 px apart
    # Even sizes, so the half-size preview lines up exactly.
    width = max(a.shape[1] for _, _, a in layers)
    width += width % 2
    height = sum(a.shape[0] + 2 for _, _, a in layers)
    height += height % 2
    sheet = np.zeros((height, width, 4), np.float32)
    y = 0
    for part, slot, arr in layers:
        h, w = arr.shape[:2]
        # straight alpha in the file: keep colour under transparent pixels clean
        sheet[y : y + h, :w] = arr
        placed[part]["layers"].append({"slot": slot, "sy": y})
        y += h + 2
    png = os.path.join(tmp, f"{name}.sheet.png")
    save_png(sheet, png)
    webp = ["cwebp", "-quiet", "-q", "88", "-alpha_q", "100", "-exact"]
    # The full sheet is named by its content, so a changed item is a new file
    # and nothing cached can go stale.
    full = os.path.join(tmp, f"{name}.full.webp")
    subprocess.run(webp + [png, "-o", full], check=True)
    digest = hashlib.sha256(open(full, "rb").read()).hexdigest()[:12]
    hosted = f"{name}.{digest}.webp"
    for old in os.listdir(HOSTED):
        if old.startswith(f"{name}.") and old.count(".") == 2 and old != hosted:
            os.remove(os.path.join(HOSTED, old))
    shutil.copy(full, os.path.join(HOSTED, hosted))
    # The app ships a half-size preview, shown until the full sheet is on the phone.
    preview = os.path.join(OUT, f"{name}.webp")
    subprocess.run(webp + ["-resize", str(width // 2), str(height // 2), png, "-o", preview], check=True)
    return {"sheet": f"{name}.webp", "hosted": hosted, "w": width, "h": height, "parts": placed}


def measure_gain(names_info, tmp):
    """How bright the brightest lit grey gets, and the light's colour, across every part."""
    samples, colour = [], np.zeros(3)
    count = 0
    for name, info in names_info:
        for part in info:
            cov, light, _ = light_of(os.path.join(tmp, f"{name}.{part}"))
            inside = cov > 0.9
            if inside.any():
                samples.append(light.mean(-1)[inside][::7])
                colour += light[inside].sum(0)
                count += int(inside.sum())
    gain = float(np.percentile(np.concatenate(samples), 98))
    tint = colour / count
    return gain, (tint / tint.mean()).tolist()


# ------------------------------------------------------------------ output

def write_ts(index, gain, tint):
    lines = [
        "// Made by tools/avatar-art/render.sh from the Blender models in tools/avatar-art.",
        "// Re-run that script instead of editing this file.",
        "import type { ImageSourcePropType } from 'react-native';",
        "",
        "import type { ArtSlot, ItemArt } from './avatar-art-types';",
        "",
        f"/** Pixels per rig unit in the sheets. */",
        f"export const ART_SCALE = {PX};",
        "",
        "/** How the grey renders were lit, so colours can be lit the same way. */",
        f"export const ART_LIGHT = {{ gain: {gain:.4f}, tint: [{', '.join(f'{c:.4f}' for c in tint)}] as const }};",
        "",
        "const sheet = (preview: ImageSourcePropType, file: string, w: number, h: number) => ({",
        "  preview,",
        "  file,",
        "  w,",
        "  h,",
        "});",
        "",
        "export const AVATAR_ART: Record<string, ItemArt> = {",
    ]
    for name, item in sorted(index.items()):
        lines.append(f"  '{name}': {{")
        lines.append(
            f"    sheet: sheet(require('../../../assets/avatar/{item['sheet']}'), '{item['hosted']}', {item['w']}, {item['h']}),"
        )
        lines.append("    parts: {")
        for part, p in item["parts"].items():
            pivot = f"[{p['pivot'][0]:g}, {p['pivot'][1]:g}]" if p["pivot"] else "null"
            ls = ", ".join(f"{{ slot: '{l['slot']}' as ArtSlot, sy: {l['sy']} }}" for l in p["layers"])
            lines.append(f"      {part}: {{ x: {p['x']:g}, y: {p['y']:g}, w: {p['w']:g}, h: {p['h']:g}, pivot: {pivot}, layers: [{ls}] }},")
        lines.append("    },")
        lines.append("  },")
    lines.append("};")
    with open(TS, "w") as f:
        f.write("\n".join(lines) + "\n")


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(HOSTED, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="avatar-art-")
    try:
        todo = [(n, b) for n, b in items() if not ONLY or n.startswith(ONLY)]
        done = [(name, render_item(name, build, tmp)) for name, build in todo]
        cache = os.path.join(HERE, "light.json")
        if ONLY and os.path.exists(cache):
            light = json.load(open(cache))  # a partial run keeps the full set's lighting
            gain, tint = light["gain"], light["tint"]
        else:
            gain, tint = measure_gain(done, tmp)
        index_path = os.path.join(HERE, "index.json")
        index = json.load(open(index_path)) if ONLY and os.path.exists(index_path) else {}
        for name, info in done:
            index[name] = pack(name, info, tmp, gain)
        with open(index_path, "w") as f:
            json.dump(index, f)
        with open(cache, "w") as f:
            json.dump({"gain": gain, "tint": tint}, f)
        write_ts(index, gain, tint)
        print(f"avatar art: {len(done)} items, gain {gain:.3f}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


main()

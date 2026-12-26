"""Step 1 of people.py, run by it with bpy: "Ambulance driver EHBO Netherlands" by ustoopia (CC BY 4.0, picked by Martin 26 Dec 2026), thinned out and set into
the poses of the rescue mode through its own skeleton. Writes /tmp/resc/pose.npz: for every pose vertices, normals, triangles, uv (our frame: x left, y up, z ahead)
and where the head and the chest went (4 x 4, from the T pose)."""
import bpy, numpy as np
from mathutils import Vector, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='scripts/models/raw/src/medic-ehbo.glb')
A = bpy.data.objects['GLTF_created_1']; parts = [bpy.data.objects[n] for n in ('Object_46', 'Object_47')]
bpy.context.view_layer.update()
bone = {b.name.split(':')[-1].rsplit('_', 1)[0]: b for b in A.pose.bones}; bind = {k: (A.matrix_world @ b.matrix).copy() for k, b in bone.items()}
T0 = {b.name: b.matrix_basis.copy() for b in A.pose.bones}
KEEP = [4200 / len(parts[0].data.polygons), 420 / len(parts[1].data.polygons)]
def aim(k, d):
    b = bone[k]; M = A.matrix_world @ b.matrix; cur = (A.matrix_world @ b.tail - A.matrix_world @ b.head).normalized(); q = cur.rotation_difference(Vector(d).normalized()).to_matrix().to_4x4(); h = M.translation.copy()
    b.matrix = A.matrix_world.inverted() @ Matrix.Translation(h) @ q @ Matrix.Translation(-h) @ M; bpy.context.view_layer.update()
def turn(k, ax, deg):
    b = bone[k]; M = A.matrix_world @ b.matrix; h = M.translation.copy(); b.matrix = A.matrix_world.inverted() @ Matrix.Translation(h) @ Matrix.Rotation(np.radians(deg), 4, ax) @ Matrix.Translation(-h) @ M; bpy.context.view_layer.update()
def flat(): # the feet stay flat
    for s, x in (('Left', 0.1), ('Right', -0.1)): aim(s + 'Foot', (x, -0.85, -0.45)); aim(s + 'ToeBase', (x, -1, -0.05))
def fist():
    for s in ('Left', 'Right'):
        for i in (1, 2, 3): turn(f'{s}HandIndex{i}', 'X', -35)
# directions in Blender's frame: x the man's left, -y ahead, z up
def rest(): aim('LeftArm', (0.22, 0.02, -1)); aim('LeftForeArm', (0.1, -0.22, -1)); aim('LeftHand', (0.0, -0.25, -1)); aim('RightArm', (-0.22, 0.02, -1)); aim('RightForeArm', (-0.1, -0.22, -1)); aim('RightHand', (0.0, -0.25, -1))
def hose():
    aim('LeftUpLeg', (0.12, -0.5, -1)); aim('LeftLeg', (0.03, 0.12, -1)); aim('RightUpLeg', (-0.14, 0.22, -1)); aim('RightLeg', (-0.06, 0.42, -1)); flat(); aim('Spine', (0, -0.2, 1)); aim('Spine1', (0, -0.2, 1)); aim('Spine2', (0, -0.18, 1)); aim('Head', (0, -0.02, 1))
    aim('LeftArm', (0.12, -0.62, -0.8)); aim('LeftForeArm', (-0.5, -0.85, 0.05)); aim('LeftHand', (-0.6, -0.8, 0)); aim('RightArm', (-0.3, 0.05, -1)); aim('RightForeArm', (0.5, -0.85, 0.12)); aim('RightHand', (0.6, -0.75, 0.05))
def carry():
    aim('LeftUpLeg', (0.08, -0.28, -1)); aim('LeftLeg', (0.02, 0.1, -1)); aim('RightUpLeg', (-0.08, 0.12, -1)); aim('RightLeg', (-0.02, 0.3, -1)); flat(); aim('Spine', (0, -0.12, 1)); aim('Spine1', (0, -0.12, 1)); aim('Spine2', (0, -0.1, 1)); aim('Head', (0, -0.12, 1))
    for s, x in (('Left', 1), ('Right', -1)): aim(s + 'Arm', (x * 0.12, -0.12, -1)); aim(s + 'ForeArm', (x * 0.02, -0.75, -0.7)); aim(s + 'Hand', (x * -0.05, -0.9, -0.45))
def show(): rest(); aim('RightArm', (-0.45, -0.75, -0.3)); aim('RightForeArm', (-0.15, -1, 0.12)); aim('RightHand', (-0.1, -1, 0.1)); aim('LeftArm', (0.45, 0.1, -1)); aim('LeftForeArm', (-0.55, -0.35, -0.6)); aim('LeftUpLeg', (0.12, 0, -1)); aim('RightUpLeg', (-0.12, -0.06, -1)); flat()
def wave(): rest(); aim('RightArm', (-0.75, -0.1, 0.65)); aim('RightForeArm', (-0.15, -0.1, 1)); aim('RightHand', (-0.05, -0.1, 1)); aim('LeftUpLeg', (0.1, 0, -1)); aim('RightUpLeg', (-0.12, -0.04, -1)); flat()
def lie(): rest(); aim('LeftArm', (0.35, -0.1, -1)); aim('LeftForeArm', (-0.45, -0.5, -0.7)); aim('RightUpLeg', (-0.12, -0.3, -1)); aim('RightLeg', (-0.05, 0.35, -1))
def recline(): rest(); aim('LeftArm', (0.2, -0.12, -1)); aim('LeftForeArm', (-0.5, -0.45, -0.7)); aim('RightArm', (-0.2, -0.12, -1)); aim('RightForeArm', (0.5, -0.45, -0.7)); [turn(k, 'X', d) for k, d in (('Spine', 14), ('Spine1', 14), ('Head', -4))]
out = {}
B2G = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
for name, f in dict(hose=hose, show=show, carry=carry, wave=wave, lie=lie, recline=recline).items():
    for b in A.pose.bones: b.matrix_basis = T0[b.name].copy()
    bpy.context.view_layer.update(); f(); fist() if name in ('hose', 'carry') else None; dg = bpy.context.evaluated_depsgraph_get()
    V, N, F, U, k = [], [], [], [], 0
    for o, keep in zip(parts, KEEP):
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); t = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(t)
        m = t.modifiers.new('d', 'DECIMATE'); m.ratio = keep; m.use_collapse_triangulate = True; bpy.context.view_layer.update(); e = t.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); uv = e.uv_layers[0].data
        for tr in e.loop_triangles:
            q = [uv[l].uv for l in tr.loops]
            if all(0.24 < c[0] < 0.31 and 0.14 < c[1] < 0.21 for c in q): continue  # the lashes: black slabs without their transparency
            for l in tr.loops: v = e.loops[l].vertex_index; V.append(e.vertices[v].co[:]); N.append(e.vertices[v].normal[:]); U.append(uv[l].uv[:])
        bpy.data.objects.remove(t)
    V = np.array(V); N = np.array(N); U = np.array(U); K = np.round(np.c_[V, N, U], 5); _, i, inv = np.unique(K, axis=0, return_index=True, return_inverse=True)
    g = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]]
    out.update({name + '.v': g(V[i]), name + '.n': g(N[i]), name + '.u': np.c_[U[i][:, 0], 1 - U[i][:, 1]], name + '.f': inv.reshape(-1, 3)})
    for q in ('Head', 'Spine2', 'LeftHand', 'RightHand'): out[f'{name}.{q}'] = np.array(B2G @ (A.matrix_world @ bone[q].matrix) @ bind[q].inverted() @ B2G.inverted())
    print(name, len(inv) // 3, g(V).min(0).round(2), g(V).max(0).round(2), [np.array((B2G @ (A.matrix_world @ bone[q].matrix)).translation).round(2) for q in ('LeftHand', 'RightHand', 'Head')])
np.savez('/tmp/resc/pose.npz', **out)

"""花樑鋼橋：一跨桁架＋一座橋墩。用 Blender 的 Python 套件（pip install bpy）跑：python make.py <輸出.bin> [預覽.png]
單位公尺，x 橫向、y 向上、z 沿橋；桁架原點在一跨正中間、下弦插銷的高度。沒有實測圖，照 1908 年同類型的美式 200 呎針接曲弦桁架做。
輸出：JSON 標頭長度(u32)＋標頭＋資料。每個零件 near/far：pos int16（公分×2）、col uint8x4（遮蔽、材質 0 鋼 1 橋面 2 磚 3 石 4 混凝土、0、0）、idx uint16"""
import bpy, bmesh, sys, json, struct, math, time
from mathutils import Vector as V
t0 = time.time(); OUT = sys.argv[1]; PNG = sys.argv[2] if len(sys.argv) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
L, NP, HW = 62.7, 9, 2.62; P = L / NP; TOP = [0, 7.9, 9.3, 10.2, 10.6, 10.6, 10.2, 9.3, 7.9, 0]; X = lambda i: -L / 2 + i * P
class Part:
    def __init__(s): s.v = []; s.f = []; s.m = []
    def add(s, vs, fs, m): b = len(s.v); s.v += vs; s.f += [tuple(b + i for i in f) for f in fs]; s.m += [m] * len(fs)
    def box(s, a, b, w, h, m=0, up=V((0, 1, 0)), ends=True):  # a→b 的長條，w 橫寬、h 高
        a, b = V(a), V(b); d = (b - a).normalized(); up = V(up); r = d.cross(up); r = r.normalized() if r.length > 1e-4 else V((1, 0, 0)); u = r.cross(d).normalized(); r, u = r * w / 2, u * h / 2
        f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)] + ([(3, 2, 1, 0), (4, 5, 6, 7)] if ends else []); s.add([a - r - u, a + r - u, a + r + u, a - r + u, b - r - u, b + r - u, b + r + u, b - r + u], f, m)
    def bar(s, a, b, w, n, m=0):  # 扁鐵條，只有一片（兩面都畫）；n 是面的方向
        a, b = V(a), V(b); k = (b - a).cross(V(n)).normalized() * w / 2; s.add([a - k, a + k, b + k, b - k], [(0, 1, 2, 3)], m)
    def lace(s, a, b, w, n, step, th=.06, x=True):  # 兩支槽鋼之間的斜格條
        a, b = V(a), V(b); d = b - a; c = max(2, round(d.length / step)); k = d.cross(V(n)).normalized() * w / 2
        for i in range(c):
            p, q = a + d * i / c, a + d * (i + 1) / c; e = 1 if i % 2 else -1; s.bar(p + k * e, q - k * e, th, n)
            if x: s.bar(p - k * e, q + k * e, th, n)
def truss(fine):
    s = Part()
    for e in (-1, 1):
        x = e * HW; n = (1, 0, 0); N = lambda i, t=0: V((x, TOP[i] if t else 0, X(i)))
        for i in range(NP):
            for o in (-.17, .17): s.box(N(i) + V((o, 0, 0)), N(i + 1) + V((o, 0, 0)), .05, .20, ends=False)      # 下弦眼桿
            a, b = (N(i) if i == 0 else N(i, 1)), (N(i + 1) if i == NP - 1 else N(i + 1, 1))
            s.box(a, b, .46, .42)                                                                                  # 上弦與端柱（箱形）
            s.box(a + V((0, .23, 0)), b + V((0, .23, 0)), .56, .03)
            if 0 < i < NP - 1:  # 斜桿往跨中下降；正中間一格交叉
                m = i < NP // 2; mid = i == NP // 2
                for o in (-.11, .11): s.box((N(i, 1) if m or mid else N(i)) + V((o, 0, 0)), (N(i + 1) if m or mid else N(i + 1, 1)) + V((o, 0, 0)), .04, .15, ends=False)
                if mid: s.box(N(i), N(i + 1, 1), .04, .12, ends=False)
                elif i in (3, 5): s.box(N(i) if m else N(i, 1), N(i + 1, 1) if m else N(i + 1), .035, .05, ends=False)
        for i in range(1, NP):
            a, b = N(i), N(i, 1)
            if i in (1, NP - 1):
                for o in (-.1, .1): s.box(a + V((o, 0, 0)), b + V((o, 0, 0)), .04, .14, up=(0, 0, 1), ends=False)
            else:
                for o in (-.15, .15): s.box(a + V((0, 0, o)), b + V((0, 0, o)), .28, .05, up=(0, 0, 1), ends=False)
                if fine:
                    for o in (-.14, .14): s.lace(a + V((o, 1.1, 0)), b + V((o, -.5, 0)), .30, n, .42, x=False)
                elif i % 1 == 0: pass
            if fine: s.box(b + V((-.27, -.1, 0)), b + V((.27, -.1, 0)), .6, .55, up=(0, 1, 0)); s.box(a + V((-.27, 0, 0)), a + V((.27, 0, 0)), .16, .16)
    for i in range(NP + 1):  # 橫梁
        z = X(i); s.box((-HW, -.35, z), (HW, -.35, z), .05, .78); s.box((-HW, .03, z), (HW, .03, z), .30, .03); s.box((-HW, -.73, z), (HW, -.73, z), .30, .03)
    for x in (-.9, .9): s.box((x, -.15, -L / 2), (x, -.15, L / 2), .28, .50)
    s.box((0, .25, -L / 2 - .4), (0, .25, L / 2 + .4), 4.3, .16, 1)                                               # 橋面
    for e in (-1, 1):  # 欄杆
        x = e * 2.05
        for y in (.75, 1.1, 1.45): s.box((x, y, -L / 2), (x, y, L / 2), .05, .05 if y < 1.4 else .08, ends=False)
        if fine:
            for k in range(33): z = -L / 2 + L * k / 32; s.box((x, .33, z), (x, 1.45, z), .06, .06, up=(0, 0, 1), ends=False)
    for i in range(1, NP):  # 上橫撐與斜撐
        y, z = TOP[i], X(i); s.box((-HW, y, z), (HW, y, z), .16, .22)
        if i < NP - 1: y2, z2 = TOP[i + 1], X(i + 1); s.bar((-HW, y, z), (HW, y2, z2), .09, (0, 1, 0)); s.bar((HW, y, z), (-HW, y2, z2), .09, (0, 1, 0))
        if 1 < i < NP - 1:
            s.box((-HW, y - 1.5, z), (HW, y - 1.5, z), .12, .14)
            if fine: s.lace((-HW, y - .75, z), (HW, y - .75, z), 1.4, (0, 0, 1), 1.31, .08)
    for e in (-1, 1):  # 橋門：斜面上的花格梁加兩邊弧形托架
        A, B = V((0, 0, e * L / 2)), V((0, TOP[1], e * (L / 2 - P))); d = (B - A).normalized(); n = d.cross(V((1, 0, 0))); c0, c1 = B - d * .25, B - d * 2.0
        for c in (c0, c1): s.box(c - V((HW, 0, 0)), c + V((HW, 0, 0)), .14, .16)
        s.lace((c0 + c1) / 2 - V((HW, 0, 0)), (c0 + c1) / 2 + V((HW, 0, 0)), 1.6, n, .66 if fine else 1.31, .07)
        for k in (-1, 1):
            last = None
            for j in range(7): t = j / 6 * math.pi / 2; q = c1 - d * (1.5 * (1 - math.sin(t))) + V((k * (HW - .1 - 1.5 * (1 - math.cos(t))), 0, 0)); (last is not None) and s.box(last, q, .07, .10); last = q
    return s
def pier(fine):
    s = Part(); n = 10 if fine else 5
    def ring(hx, hz, y): return [V((math.copysign(hx - hz, c) + hz * c, y, hz * sn)) for c, sn in ((math.cos(a), math.sin(a)) for k in (0, 1) for a in [math.pi * k - math.pi / 2 + math.pi * (j / n) for j in range(n + 1)])]
    def loft(rs, m):
        N = len(rs[0]); vs = [v for r in rs for v in r]; fs = [(i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j) for i in range(len(rs) - 1) for j in range(N)]; s.add(vs, [f[::-1] for f in fs] + [tuple(range((len(rs) - 1) * N, len(rs) * N))[::-1]], m)
    H = 11.2  # 頂到混凝土沉箱頂；y=0 是支承墊頂，往下是負的
    loft([ring(4.35, 1.55, -.62), ring(4.35, 1.55, -.05)], 3); loft([ring(4.15, 1.38, -.95), ring(4.35, 1.55, -.62)], 3)
    loft([ring(3.95 + .04 * H, 1.22 + .045 * H, -H), ring(4.0, 1.25, -.95)], 2)
    for y in (-3.6, -6.2, -8.8): k = (-y - .95) / (H - .95); loft([ring(4.02 + .41 * k, 1.28 + .50 * k, y - .32), ring(4.02 + .41 * k, 1.28 + .50 * k, y)], 3)   # 石帶
    loft([ring(5.1, 2.5, -H - 9), ring(5.0, 2.4, -H)], 4)
    for x in (-HW, HW): s.box((x, -.05, -.95), (x, -.05, .95), .8, .30, 0)
    return s
def mesh(s, name):
    me = bpy.data.meshes.new(name); me.from_pydata([(v.x, -v.z, v.y) for v in s.v], [], s.f); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); me.attributes.new('m', 'INT', 'FACE').data.foreach_set('value', s.m); return ob
parts = {k: (truss(k == 'near'), pier(k == 'near')) for k in ('near', 'far')}; sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48
if not sc.world: sc.world = bpy.data.worlds.new('w')
sc.world.light_settings.distance = 2.2; out, blob = {}, b''; t1 = time.time()
for lod, (tr, pi) in parts.items():
    for nm, s in (('truss', tr), ('pier', pi)):
        ob = mesh(s, nm + lod); me = ob.data; ca = me.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        if not me.materials: me.materials.append(bpy.data.materials.get('x') or bpy.data.materials.new('x'))
        sc.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
        ao = [0.] * (len(me.loops) * 4); ca.data.foreach_get('color', ao); nv = len(me.vertices); acc = [0.] * nv; cnt = [0] * nv
        for i, l in enumerate(me.loops): acc[l.vertex_index] += ao[i * 4]; cnt[l.vertex_index] += 1
        fm = s.m; vm = [0] * nv; idx = []
        for f, p in zip(s.f, fm):
            for i in f: vm[i] = p
            for k in range(1, len(f) - 1): idx += [f[0], f[k], f[k + 1]]
        pos = b''.join(struct.pack('<3h', *(round(c * 200) for c in v)) + b'\0\0' for v in s.v); col = bytes(b for i in range(nv) for b in (round(255 * min(1, max(0, acc[i] / max(1, cnt[i])))), vm[i], 0, 0)); ix = struct.pack(f'<{len(idx)}H', *idx); ix += b'\0' * (-len(ix) % 4)
        o = {'nv': nv, 'ni': len(idx), 'pos': len(blob)}; blob += pos; o['col'] = len(blob); blob += col; o['idx'] = len(blob); blob += ix; out[nm + '_' + lod] = o; print(nm, lod, '頂點', nv, '三角形', len(idx) // 3)
hd = json.dumps(out).encode(); hd += b' ' * (-len(hd) % 4); open(OUT, 'wb').write(struct.pack('<I', len(hd)) + hd + blob); print('做模型 %.1f 秒，烘焙陰影 %.1f 秒，檔案 %.0f KB' % (t1 - t0, time.time() - t1, (len(hd) + len(blob) + 4) / 1024))
if PNG:  # 用 Blender 自己畫一張預覽
    for o in list(bpy.data.objects): o.hide_render = not o.name.endswith('near')
    M = {0: (.20, .26, .25), 1: (.16, .16, .17), 2: (.42, .17, .11), 3: (.50, .48, .43), 4: (.42, .41, .39)}
    for o in bpy.data.objects:
        if o.hide_render: continue
        o.data.materials.clear()
        for k, c in M.items(): m = bpy.data.materials.new(f'{o.name}{k}'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .7; o.data.materials.append(m)
        a = o.data.attributes['m']; o.data.polygons.foreach_set('material_index', [d.value for d in a.data])
        if o.name.startswith('pier'): o.location = (0, L / 2 + .4, -1.0); q = o.copy(); q.location = (0, -L / 2 - .4, -1.0); bpy.context.collection.objects.link(q)
    su = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); su.data.energy = 4; su.rotation_euler = (.8, .2, .9); bpy.context.collection.objects.link(su); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes.get('Background'); bg and setattr(bg.inputs[0], 'default_value', (.55, .68, .85, 1))
    cm = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cm.location = (34, 52, -6); cm.data.lens = 30; cm.rotation_euler = (V((0, 2, 0)) - cm.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(cm); sc.camera = cm
    sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.cycles.samples = 24; sc.render.filepath = PNG; t2 = time.time(); bpy.ops.render.render(write_still=True); print('預覽圖 %.1f 秒' % (time.time() - t2))

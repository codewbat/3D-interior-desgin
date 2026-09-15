"""
🏛️ High-Fidelity 3D Banquet Hall Diorama Generator
Produces the exact architectural 3D diorama matching professional reference quality:
- Cutaway diorama room (30m length x 20m width x 6m height)
- 5 Classical recessed wainscoting / wall molding panels on each side wall
- Grand stage (8m x 4m) with center steps and multi-layered backdrop framing
- 10 Elegantly draped round banquet tables (1.8m dia) with realistic cloth folds
- 100 Draped banquet chairs with high backrests and flowing fabric covers
- Ceiling perimeter cornice & cross-beams
- Exported as both .obj and .glb with smooth normals and high-poly clean topology.
"""

import os
import sys
import math
import numpy as np
import trimesh

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "assets", "models")
os.makedirs(MODELS_DIR, exist_ok=True)

# -----------------------------------------------------------------------------
# GEOMETRY HELPERS (TriMesh / NumPy)
# -----------------------------------------------------------------------------

def create_box(cx, cy, cz, sx, sy, sz):
    """Creates a clean box mesh at center (cx, cy, cz) with size (sx, sy, sz)."""
    return trimesh.creation.box(extents=[sx, sy, sz], transform=trimesh.transformations.translation_matrix([cx, cy, cz]))

def create_molding_panel(cx, cy, cz, width, height, depth=0.08, frame_thickness=0.15, is_x_normal=True):
    """
    Creates a classical multi-tier architectural wall panel (frame + recessed center).
    """
    meshes = []
    # Outer frame: top, bottom, left, right bars
    fw = frame_thickness
    hw, hh = width / 2, height / 2
    
    if is_x_normal: # Facing along X axis (on side walls)
        # Top & Bottom bars
        meshes.append(create_box(cx, cy + hh - fw/2, cz, depth, fw, width))
        meshes.append(create_box(cx, cy - hh + fw/2, cz, depth, fw, width))
        # Left & Right bars
        meshes.append(create_box(cx, cy, cz - width/2 + fw/2, depth, height - 2*fw, fw))
        meshes.append(create_box(cx, cy, cz + width/2 - fw/2, depth, height - 2*fw, fw))
        # Recessed inner panel (slightly thinner)
        meshes.append(create_box(cx - 0.02 * (1 if cx > 0 else -1), cy, cz, depth * 0.4, height - 2*fw, width - 2*fw))
        # Inner raised bead molding
        in_w, in_h = width * 0.7, height * 0.7
        bw = fw * 0.5
        meshes.append(create_box(cx, cy + in_h/2 - bw/2, cz, depth * 0.7, bw, in_w))
        meshes.append(create_box(cx, cy - in_h/2 + bw/2, cz, depth * 0.7, bw, in_w))
        meshes.append(create_box(cx, cy, cz - in_w/2 + bw/2, depth * 0.7, in_h - 2*bw, bw))
        meshes.append(create_box(cx, cy, cz + in_w/2 - bw/2, depth * 0.7, in_h - 2*bw, bw))
    else: # Facing along Z axis (on back wall)
        # Top & Bottom bars
        meshes.append(create_box(cx, cy + hh - fw/2, cz, width, fw, depth))
        meshes.append(create_box(cx, cy - hh + fw/2, cz, width, fw, depth))
        # Left & Right bars
        meshes.append(create_box(cx - width/2 + fw/2, cy, cz, fw, height - 2*fw, depth))
        meshes.append(create_box(cx + width/2 - fw/2, cy, cz, fw, height - 2*fw, depth))
        # Recessed panel
        meshes.append(create_box(cx, cy, cz + 0.02, width - 2*fw, height - 2*fw, depth * 0.4))
        # Inner bead
        in_w, in_h = width * 0.75, height * 0.75
        bw = fw * 0.6
        meshes.append(create_box(cx, cy + in_h/2 - bw/2, cz, in_w, bw, depth * 0.7))
        meshes.append(create_box(cx, cy - in_h/2 + bw/2, cz, in_w, bw, depth * 0.7))
        meshes.append(create_box(cx - in_w/2 + bw/2, cy, cz, bw, in_h - 2*bw, depth * 0.7))
        meshes.append(create_box(cx + in_w/2 - bw/2, cy, cz, bw, in_h - 2*bw, depth * 0.7))

    return trimesh.util.concatenate(meshes)

def create_draped_banquet_table(tx, ty, tz, diameter=1.8, height=0.76, radial_segments=36, vertical_segments=16):
    """
    Creates a high-fidelity round banquet table with realistic draped tablecloth ripples/pleats.
    """
    radius = diameter / 2.0
    vertices = []
    faces = []
    
    # Center top vertex
    v_top_center = len(vertices)
    vertices.append([tx, ty + height, tz])
    
    # Ring 0: Table top edge
    for i in range(radial_segments):
        theta = 2.0 * math.pi * i / radial_segments
        x = tx + radius * math.cos(theta)
        z = tz + radius * math.sin(theta)
        vertices.append([x, ty + height, z])
    
    # Top disc faces
    for i in range(radial_segments):
        nxt = (i + 1) % radial_segments
        faces.append([v_top_center, v_top_center + 1 + i, v_top_center + 1 + nxt])
    
    # Draped skirt grid
    # Vertically from height down to ground (0.02m above floor)
    skirt_v_offset = len(vertices)
    y_levels = np.linspace(height, 0.02, vertical_segments)
    num_folds = 16 # realistic cloth ripples
    
    for row, y in enumerate(y_levels):
        t = row / (vertical_segments - 1) # 0 at top, 1 at bottom
        flare = 1.0 + 0.12 * (t ** 1.3) # Slight bell flare towards bottom
        ripple_amp = 0.045 * (t ** 1.5) # Cloth waves grow larger towards bottom
        
        for col in range(radial_segments):
            theta = 2.0 * math.pi * col / radial_segments
            r_curr = (radius * flare) + ripple_amp * math.sin(num_folds * theta)
            x = tx + r_curr * math.cos(theta)
            z = tz + r_curr * math.sin(theta)
            vertices.append([x, ty + y, z])
            
    # Connect skirt quads
    for row in range(vertical_segments - 1):
        r1 = skirt_v_offset + row * radial_segments
        r2 = skirt_v_offset + (row + 1) * radial_segments
        for col in range(radial_segments):
            nxt = (col + 1) % radial_segments
            v1 = r1 + col
            v2 = r1 + nxt
            v3 = r2 + nxt
            v4 = r2 + col
            faces.append([v1, v2, v3])
            faces.append([v1, v3, v4])
            
    # Connect table top edge to skirt top row
    for col in range(radial_segments):
        nxt = (col + 1) % radial_segments
        t1 = v_top_center + 1 + col
        t2 = v_top_center + 1 + nxt
        s1 = skirt_v_offset + col
        s2 = skirt_v_offset + nxt
        faces.append([t1, t2, s2])
        faces.append([t1, s2, s1])
        
    mesh = trimesh.Trimesh(vertices=np.array(vertices, dtype=np.float32), faces=np.array(faces, dtype=np.int32), process=True)
    mesh.fix_normals()
    return mesh

def create_draped_banquet_chair(cx, cy, cz, facing_angle):
    """
    Creates an elegant banquet chair with draped fabric slipcover, tall backrest, and floor-skimming skirt.
    """
    meshes = []
    
    # Seat dimensions
    seat_w, seat_d, seat_h = 0.44, 0.44, 0.45
    back_w, back_t, back_h = 0.42, 0.08, 0.52
    
    # 1. Main draped slipcover (seat + skirt to floor)
    skirt_mesh = trimesh.creation.cylinder(radius=0.24, height=seat_h, sections=16)
    skirt_mesh.apply_translation([0, seat_h / 2, 0])
    meshes.append(skirt_mesh)
    
    # 2. Seat cushion top (rounded box)
    cushion = trimesh.creation.box(extents=[seat_w, 0.08, seat_d])
    cushion.apply_translation([0, seat_h, 0])
    meshes.append(cushion)
    
    # 3. High arched backrest
    back = trimesh.creation.box(extents=[back_w, back_h, back_t])
    back.apply_translation([0, seat_h + back_h / 2, -seat_d / 2 + back_t / 2])
    meshes.append(back)
    
    # Top backrest crown curve (cylinder)
    crown = trimesh.creation.cylinder(radius=back_w / 2, height=back_t, sections=16)
    crown.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))
    crown.apply_translation([0, seat_h + back_h, -seat_d / 2 + back_t / 2])
    meshes.append(crown)
    
    # Combine chair parts
    chair = trimesh.util.concatenate(meshes)
    
    # Apply rotation facing towards table center
    rot_mat = trimesh.transformations.rotation_matrix(facing_angle, [0, 1, 0])
    chair.apply_transform(rot_mat)
    
    # Translate to target position
    chair.apply_translation([cx, cy, cz])
    return chair

# -----------------------------------------------------------------------------
# MASTER SCENE GENERATOR
# -----------------------------------------------------------------------------

def generate_grand_banquet_diorama():
    print("\n" + "="*75)
    print("🏛️ GENERATING HIGH-FIDELITY GRAND BANQUET HALL 3D DIORAMA")
    print("="*75)
    
    all_meshes = []
    
    # Dimensions
    L = 30.0 # Length (Z from -10 to +20, or -15 to +15)
    W = 20.0 # Width (X from -10 to +10)
    H = 6.0  # Height (Y from 0 to 6)
    
    # 1. Floor Slab (30m x 20m x 0.3m) with stepped base
    print("[1/6] Building architectural foundation & room diorama walls...")
    floor = create_box(0, -0.15, 0, W, 0.3, L)
    all_meshes.append(floor)
    
    # Back Wall (at Z = -L/2 = -15m)
    back_wall = create_box(0, H / 2, -L/2, W, H, 0.4)
    all_meshes.append(back_wall)
    
    # Left Wall (at X = -W/2 = -10m)
    left_wall = create_box(-W/2, H / 2, 0, 0.4, H, L)
    all_meshes.append(left_wall)
    
    # Right Wall (at X = +W/2 = +10m)
    right_wall = create_box(W/2, H / 2, 0, 0.4, H, L)
    all_meshes.append(right_wall)
    
    # Floor Baseboards (Molding along bottom of walls)
    all_meshes.append(create_box(0, 0.15, -L/2 + 0.25, W, 0.3, 0.1))
    all_meshes.append(create_box(-W/2 + 0.25, 0.15, 0, 0.1, 0.3, L))
    all_meshes.append(create_box(W/2 - 0.25, 0.15, 0, 0.1, 0.3, L))
    
    # 2. Classical Recessed Wall Molding Panels (5 on Left Wall, 5 on Right Wall)
    print("[2/6] Sculpting 10 classical wall molding panels (wainscoting)...")
    panel_z_positions = np.linspace(-L/2 + 3.0, L/2 - 3.0, 5) # 5 evenly spaced panels
    panel_width = 3.6
    panel_height = 4.2
    
    for pz in panel_z_positions:
        # Left Wall panels (facing inward +X)
        left_panel = create_molding_panel(-W/2 + 0.22, H / 2 + 0.2, pz, panel_width, panel_height, depth=0.08, is_x_normal=True)
        all_meshes.append(left_panel)
        # Right Wall panels (facing inward -X)
        right_panel = create_molding_panel(W/2 - 0.22, H / 2 + 0.2, pz, panel_width, panel_height, depth=0.08, is_x_normal=True)
        all_meshes.append(right_panel)

    # 3. Stage & Backdrop Framing (8m x 4m against back wall)
    print("[3/6] Constructing elevated stage with stairs & grand backdrop frame...")
    stage_w, stage_d, stage_h = 8.0, 4.0, 0.55
    stage_z = -L/2 + stage_d / 2 + 0.2
    stage = create_box(0, stage_h / 2, stage_z, stage_w, stage_h, stage_d)
    all_meshes.append(stage)
    
    # Stage Steps (Center stairs leading up to stage)
    num_steps = 3
    step_w = 2.4
    for s in range(num_steps):
        s_h = stage_h * (s + 1) / num_steps
        s_d = 0.35 * (num_steps - s)
        s_z = stage_z + stage_d / 2 + (s + 0.5) * 0.35
        all_meshes.append(create_box(0, s_h / 2, s_z, step_w, s_h, 0.35))
        
    # Grand Stage Backdrop Frame (on back wall behind stage)
    backdrop_frame = create_molding_panel(0, stage_h + 2.4, -L/2 + 0.22, width=9.2, height=4.2, depth=0.1, is_x_normal=False)
    all_meshes.append(backdrop_frame)
    
    # Two vertical side accent panels flanking stage backdrop
    all_meshes.append(create_molding_panel(-6.2, stage_h + 2.4, -L/2 + 0.22, width=1.6, height=4.2, depth=0.08, is_x_normal=False))
    all_meshes.append(create_molding_panel(6.2, stage_h + 2.4, -L/2 + 0.22, width=1.6, height=4.2, depth=0.08, is_x_normal=False))

    # 4. Central Walkway (4m wide runner)
    print("[4/6] Creating 4m central ceremonial walkway...")
    walkway_w = 4.0
    walkway_l = L - stage_d - 1.0
    walkway_z = ((-L/2 + stage_d) + L/2) / 2
    walkway = create_box(0, 0.015, walkway_z, walkway_w, 0.03, walkway_l)
    all_meshes.append(walkway)
    # Walkway gold trim edges
    all_meshes.append(create_box(-walkway_w/2, 0.02, walkway_z, 0.08, 0.04, walkway_l))
    all_meshes.append(create_box(walkway_w/2, 0.02, walkway_z, 0.08, 0.04, walkway_l))

    # 5. 10 Draped Banquet Tables & 100 Chairs (2 rows of 5 on either side of walkway)
    print("[5/6] Generating 10 draped banquet tables & 100 draped chairs with cloth ripples...")
    table_x_left = -walkway_w/2 - 2.2 # ~ -4.2m
    table_x_right = walkway_w/2 + 2.2  # ~ +4.2m
    
    # 5 tables per row along Z
    z_start = -L/2 + stage_d + 2.8
    z_end = L/2 - 2.5
    table_z_coords = np.linspace(z_start, z_end, 5)
    
    table_positions = []
    for tz in table_z_coords:
        table_positions.append((table_x_left, tz))
        table_positions.append((table_x_right, tz))
        
    for idx, (tx, tz) in enumerate(table_positions):
        # 1. Draped Table
        table_mesh = create_draped_banquet_table(tx, 0, tz, diameter=1.8, height=0.76)
        all_meshes.append(table_mesh)
        
        # 2. 10 Chairs around table
        chair_radius = 1.32
        for c in range(10):
            c_angle = 2.0 * math.pi * c / 10.0
            cx = tx + chair_radius * math.cos(c_angle)
            cz = tz + chair_radius * math.sin(c_angle)
            facing_angle = -c_angle - math.pi / 2 # Face center of table
            chair_mesh = create_draped_banquet_chair(cx, 0, cz, facing_angle)
            all_meshes.append(chair_mesh)

    # 6. Roof Cornice & Perimeter Beams (Diorama Open-Top Framing)
    print("[6/6] Assembling diorama crown molding & ceiling cornice framework...")
    # Top perimeter beam
    all_meshes.append(create_box(0, H + 0.15, -L/2, W + 0.8, 0.3, 0.6))
    all_meshes.append(create_box(-W/2, H + 0.15, 0, 0.6, 0.3, L + 0.8))
    all_meshes.append(create_box(W/2, H + 0.15, 0, 0.6, 0.3, L + 0.8))
    
    # Crossbeams over the ceiling (cutaway lattice style)
    for bz in np.linspace(-L/2 + 2.0, L/2 - 2.0, 7):
        all_meshes.append(create_box(0, H + 0.1, bz, W, 0.2, 0.25))

    # Combine All Geometry into Single Master Mesh
    print("\nMerging into monolithic high-poly architectural asset...")
    combined = trimesh.util.concatenate(all_meshes)
    combined.process(validate=True)
    combined.fix_normals()
    
    print(f"-> Total Vertices: {len(combined.vertices):,}")
    print(f"-> Total Polygons: {len(combined.faces):,}")
    
    # Export Files
    obj_filename = "grand_banquet_hall_diorama.obj"
    glb_filename = "grand_banquet_hall_diorama.glb"
    
    obj_path = os.path.join(BASE_DIR, obj_filename)
    glb_path = os.path.join(MODELS_DIR, glb_filename)
    
    print(f"\nWriting OBJ file: {obj_path} ...")
    combined.export(obj_path)
    
    print(f"Writing GLB file: {glb_path} ...")
    glb_bytes = trimesh.exchange.gltf.export_glb(combined)
    with open(glb_path, "wb") as f:
        f.write(glb_bytes)
        
    print(f"Also copying OBJ to {os.path.join(BASE_DIR, 'banquet_hall_20x30m.obj')}...")
    combined.export(os.path.join(BASE_DIR, "banquet_hall_20x30m.obj"))
    
    # Update asset manifest
    try:
        from app import update_manifest
        update_manifest("Grand Banquet Hall 3D Diorama (High-Poly)", os.path.relpath(glb_path, BASE_DIR), os.path.relpath(obj_path, BASE_DIR))
    except Exception as e:
        print(f"Note on manifest: {e}")
        
    print("\n" + "="*75)
    print("✨ [SUCCESS] HIGH-FIDELITY ARCHITECTURAL 3D DIORAMA READY!")
    print("="*75)
    print(f"📁 Master OBJ:  {obj_path} ({os.path.getsize(obj_path)/(1024*1024):.2f} MB)")
    print(f"📁 Web GLB:     {glb_path} ({os.path.getsize(glb_path)/(1024*1024):.2f} MB)")
    print("="*75 + "\n")
    return obj_path, glb_path

if __name__ == "__main__":
    generate_grand_banquet_diorama()

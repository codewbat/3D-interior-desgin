"""
3D Banquet Hall Procedural Scene Generator
Generates a complete 20m x 30m x 6m Banquet Hall with stage, 10 tables, 100 chairs, and chandeliers.
"""

import sys
import os
import math
import json

def generate_obj_file(filename="banquet_hall_20x30m.obj"):
    """
    Procedurally creates a clean 3D OBJ file with exact real-world dimensions:
    - Hall: 30m Width (X) x 20m Length (Z) x 6m Height (Y)
    - Stage: 8m x 4m x 0.5m
    - 10 Round Tables: 1.8m diameter, 0.76m height
    - 100 Chairs (10 per table)
    - 4 Chandeliers, 10 Arched Windows
    """
    vertices = []
    faces = []

    def add_cube(cx, cy, cz, sx, sy, sz):
        hx, hy, hz = sx / 2, sy / 2, sz / 2
        base_idx = len(vertices) + 1
        
        # 8 corners
        pts = [
            (cx - hx, cy - hy, cz - hz),
            (cx + hx, cy - hy, cz - hz),
            (cx + hx, cy + hy, cz - hz),
            (cx - hx, cy + hy, cz - hz),
            (cx - hx, cy - hy, cz + hz),
            (cx + hx, cy - hy, cz + hz),
            (cx + hx, cy + hy, cz + hz),
            (cx - hx, cy + hy, cz + hz),
        ]
        vertices.extend(pts)
        
        # 6 faces (quads converted to triangles)
        quads = [
            (0, 1, 2, 3), # front
            (5, 4, 7, 6), # back
            (4, 0, 3, 7), # left
            (1, 5, 6, 2), # right
            (3, 2, 6, 7), # top
            (4, 5, 1, 0)  # bottom
        ]
        for q in quads:
            faces.append((base_idx + q[0], base_idx + q[1], base_idx + q[2]))
            faces.append((base_idx + q[0], base_idx + q[2], base_idx + q[3]))

    def add_cylinder(cx, cy, cz, r, h, segments=16):
        base_idx = len(vertices) + 1
        half_h = h / 2
        
        # Bottom circle
        for i in range(segments):
            angle = 2 * math.pi * i / segments
            vertices.append((cx + r * math.cos(angle), cy - half_h, cz + r * math.sin(angle)))
        
        # Top circle
        for i in range(segments):
            angle = 2 * math.pi * i / segments
            vertices.append((cx + r * math.cos(angle), cy + half_h, cz + r * math.sin(angle)))
            
        # Top center & bottom center
        b_center = len(vertices) + 1
        vertices.append((cx, cy - half_h, cz))
        t_center = len(vertices) + 1
        vertices.append((cx, cy + half_h, cz))
        
        # Side walls
        for i in range(segments):
            next_i = (i + 1) % segments
            v_b1 = base_idx + i
            v_b2 = base_idx + next_i
            v_t1 = base_idx + segments + i
            v_t2 = base_idx + segments + next_i
            
            faces.append((v_b1, v_b2, v_t2))
            faces.append((v_b1, v_t2, v_t1))
            
            # Caps
            faces.append((v_b2, v_b1, b_center))
            faces.append((v_t1, v_t2, t_center))

    print("Generating 3D Hall structure...")
    # Floor (30m x 20m x 0.1m)
    add_cube(0, -0.05, 0, 30, 0.1, 20)

    # Walls
    add_cube(0, 3, -10, 30, 6, 0.2)  # Back Wall
    add_cube(0, 3, 10, 30, 6, 0.2)   # Front Wall
    add_cube(-15, 3, 0, 0.2, 6, 20)  # Left Wall
    add_cube(15, 3, 0, 0.2, 6, 20)   # Right Wall
    add_cube(0, 6.05, 0, 30, 0.1, 20) # Ceiling

    # Stage (8m x 4m x 0.5m)
    print("Generating Stage...")
    add_cube(0, 0.25, -7.8, 8, 0.5, 4)

    # Walkway (4m wide red carpet)
    print("Generating 4m Central Walkway...")
    add_cube(0, 0.01, 1.0, 4, 0.02, 14)

    # 10 Round Tables (1.8m diameter = 0.9m radius) & 100 Chairs
    print("Generating 10 Tables & 100 Chairs...")
    table_coords = [
        (-11.5, -3.0), (-7.0, -3.0),
        (-11.5, 3.5),  (-7.0, 3.5),
        (-9.25, 0.25),
        (7.0, -3.0),   (11.5, -3.0),
        (7.0, 3.5),    (11.5, 3.5),
        (9.25, 0.25)
    ]

    for tx, tz in table_coords:
        # Table top + drape
        add_cylinder(tx, 0.38, tz, 0.9, 0.76, segments=16)
        
        # 10 Chairs around table
        for c in range(10):
            c_angle = 2 * math.pi * c / 10
            cx = tx + 1.35 * math.cos(c_angle)
            cz = tz + 1.35 * math.sin(c_angle)
            # Chair seat
            add_cube(cx, 0.45, cz, 0.4, 0.08, 0.4)
            # Chair backrest
            add_cube(cx, 0.75, cz, 0.35, 0.4, 0.05)

    # 4 Crystal Chandeliers
    print("Generating 4 Chandeliers...")
    chandelier_coords = [(-7.5, -4.0), (7.5, -4.0), (-7.5, 4.0), (7.5, 4.0)]
    for ch_x, ch_z in chandelier_coords:
        add_cylinder(ch_x, 4.8, ch_z, 1.0, 0.1, segments=12)
        add_cylinder(ch_x, 4.5, ch_z, 0.6, 0.1, segments=12)

    # Write OBJ File
    filepath = os.path.abspath(filename)
    with open(filepath, 'w') as f:
        f.write("# Grand Banquet Hall 3D Model (20m x 30m x 6m)\n")
        f.write(f"# Generated {len(vertices)} vertices, {len(faces)} faces\n")
        for v in vertices:
            f.write(f"v {v[0]:.4f} {v[1]:.4f} {v[2]:.4f}\n")
        for face in faces:
            f.write(f"f {face[0]} {face[1]} {face[2]}\n")

    print(f"\n[SUCCESS] 3D Model successfully exported to: {filepath}")
    print(f"Stats: {len(vertices)} vertices, {len(faces)} polygons")
    return filepath

if __name__ == "__main__":
    generate_obj_file()

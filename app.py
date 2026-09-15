"""
================================================================================
LOCAL AI TEXT-TO-3D MONOLITHIC MESH GENERATOR
================================================================================
Generates organic, continuous single monolithic 3D meshes (.glb & .obj)
directly on your local system using local Neural Diffusion & Implicit Surfaces.
100% Offline & Local Execution on your PC (No Google Colab or Cloud Quota required).
================================================================================
"""
import os
import sys
import time
import json
import argparse
import numpy as np

# Force unbuffered output and utf-8 handling on Windows
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(line_buffering=True, errors="replace")
    except Exception:
        pass

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "assets", "models")
MANIFEST_FILE = os.path.join(BASE_DIR, "asset_manifest.json")
os.makedirs(MODELS_DIR, exist_ok=True)

def update_manifest(model_name, glb_rel_path, obj_rel_path=None):
    """Register generated 3D model into the local web studio asset manifest."""
    manifest = {"models": [], "last_updated": time.strftime("%Y-%m-%d %H:%M:%S")}
    if os.path.exists(MANIFEST_FILE):
        try:
            with open(MANIFEST_FILE, "r", encoding="utf-8") as f:
                manifest = json.load(f)
        except Exception:
            pass
    
    # Avoid duplicate
    existing = [m for m in manifest.get("models", []) if m.get("name") == model_name]
    if not existing:
        manifest.setdefault("models", []).append({
            "name": model_name,
            "glb": glb_rel_path.replace("\\", "/"),
            "obj": obj_rel_path.replace("\\", "/") if obj_rel_path else None,
            "created_at": time.strftime("%Y-%m-%d %H:%M:%S")
        })
    with open(MANIFEST_FILE, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

def generate_local_3d_mesh(prompt_text, steps=32, guidance_scale=15.0, output_name=None):
    """
    Run local Neural Text-to-3D diffusion on CPU.
    Produces a continuous monolithic triangle mesh with vertex colors and exports .glb & .obj.
    """
    print("\n" + "="*70)
    print("[AI 3D STUDIO] LOCAL NEURAL TEXT-TO-3D GENERATOR")
    print("="*70)
    print(f"[PROMPT]  \"{prompt_text}\"")
    print(f"[DEVICE]  Local System (CPU PyTorch Diffusion Engine)")
    print(f"[STEPS]   {steps} Karras Diffusion Denoising Steps")
    print("="*70 + "\n")
    
    start_time = time.time()
    
    # Step 1: Load neural diffusion weights
    print("[1/4] [NEURAL ENGINE] Loading Text-to-3D diffusion weights...")
    import torch
    from shap_e.diffusion.sample import sample_latents
    from shap_e.diffusion.gaussian_diffusion import diffusion_from_config
    from shap_e.models.download import load_model, load_config
    from shap_e.util.notebooks import decode_latent_mesh
    import trimesh

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"      [OK] Compute device: {device}")
    
    xm = load_model("transmitter", device=device)
    model = load_model("text300M", device=device)
    diffusion = diffusion_from_config(load_config("diffusion"))
    print("      [OK] Diffusion network loaded into memory.")

    # Step 2: Sample 3D latents via diffusion
    print(f"\n[2/4] [DIFFUSION] Generating 3D neural latent volume from prompt...")
    latents = sample_latents(
        batch_size=1,
        model=model,
        diffusion=diffusion,
        guidance_scale=guidance_scale,
        model_kwargs=dict(texts=[prompt_text]),
        progress=True,
        clip_denoised=True,
        use_fp16=False,
        use_karras=True,
        karras_steps=steps,
        sigma_min=1e-3,
        sigma_max=160,
        s_churn=0,
    )
    print("      [OK] 3D Latent field sampled.")

    # Step 3: Decode continuous implicit surface to 3D Polygon Mesh (Marching Cubes)
    print("\n[3/4] [POLYGONIZATION] Decoding implicit fields into monolithic 3D mesh...")
    t_mesh = decode_latent_mesh(xm, latents[0]).tri_mesh()
    
    verts = t_mesh.verts
    faces = t_mesh.faces
    
    # Extract RGB colors if present
    vertex_colors = None
    if hasattr(t_mesh, "vertex_channels") and t_mesh.vertex_channels is not None:
        vc = t_mesh.vertex_channels
        if "R" in vc and "G" in vc and "B" in vc:
            r = np.clip(vc["R"] * 255, 0, 255).astype(np.uint8)
            g = np.clip(vc["G"] * 255, 0, 255).astype(np.uint8)
            b = np.clip(vc["B"] * 255, 0, 255).astype(np.uint8)
            vertex_colors = np.stack([r, g, b, np.full_like(r, 255)], axis=-1)

    print(f"      [OK] Continuous surface extracted: {len(verts)} vertices, {len(faces)} faces.")

    # Step 4: Export to standard formats (.glb & .obj)
    print("\n[4/4] [EXPORT] Packaging monolithic 3D asset (.glb & .obj)...")
    if not output_name:
        clean_prefix = "".join(c if c.isalnum() else "_" for c in prompt_text[:25]).strip("_").lower()
        timestamp = int(time.time())
        output_name = f"{clean_prefix}_{timestamp}"
    
    glb_path = os.path.join(MODELS_DIR, f"{output_name}.glb")
    obj_path = os.path.join(MODELS_DIR, f"{output_name}.obj")

    # Create Trimesh object
    mesh = trimesh.Trimesh(
        vertices=verts,
        faces=faces,
        vertex_colors=vertex_colors,
        process=True
    )
    
    # Export OBJ
    mesh.export(obj_path)
    
    # Export GLB (standard binary glTF)
    glb_data = trimesh.exchange.gltf.export_glb(mesh)
    with open(glb_path, "wb") as f:
        f.write(glb_data)
        
    rel_glb = os.path.relpath(glb_path, BASE_DIR)
    rel_obj = os.path.relpath(obj_path, BASE_DIR)
    update_manifest(prompt_text, rel_glb, rel_obj)
    
    elapsed = time.time() - start_time
    glb_size_kb = os.path.getsize(glb_path) / 1024
    
    print("\n" + "="*70)
    print("[SUCCESS] MONOLITHIC 3D MESH GENERATED LOCALLY ON YOUR SYSTEM!")
    print("="*70)
    print(f"[GLB MODEL]  {glb_path} ({glb_size_kb:.1f} KB)")
    print(f"[OBJ MODEL]  {obj_path}")
    print(f"[POLYGONS]   {len(faces):,} Triangles, {len(verts):,} Vertices")
    print(f"[TIME TAKEN] {elapsed:.1f} seconds")
    print(f"[STUDIO URL] http://localhost:8000 (Open in browser to view in 3D!)")
    print("="*70 + "\n")
    
    return glb_path

def main():
    parser = argparse.ArgumentParser(description="Local AI Text-to-3D Monolithic Model Generator")
    parser.add_argument("--text", "-t", type=str, required=True, help="Prompt describing the 3D model/diorama")
    parser.add_argument("--steps", "-s", type=int, default=32, help="Diffusion sampling steps (default: 32 for fast CPU, 64 for high detail)")
    parser.add_argument("--guidance", "-g", type=float, default=15.0, help="Classifier-free guidance scale (default: 15.0)")
    parser.add_argument("--output", "-o", type=str, default=None, help="Custom output filename prefix")
    
    args = parser.parse_args()
    generate_local_3d_mesh(
        prompt_text=args.text,
        steps=args.steps,
        guidance_scale=args.guidance,
        output_name=args.output
    )

if __name__ == "__main__":
    main()

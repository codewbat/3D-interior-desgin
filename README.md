# 🏛️ 3D Banquet Hall & TRELLIS AI Studio

A complete 3D visualization and generation suite tailored for the **20m × 30m × 6m Grand Banquet Hall** specifications.

---

## 📁 Project Structure

| File / Folder | Purpose |
|---|---|
| [`index.html`](file:///c:/3D_agent/index.html) | Interactive 3D Web Application with Three.js (Walkthrough, Lighting, Dimensions) |
| [`app.js`](file:///c:/3D_agent/app.js) | Procedural 3D engine (10 Tables, 100 Chairs, Stage, Chandeliers, GLB Exporter) |
| [`style.css`](file:///c:/3D_agent/style.css) | Luxury dark UI & glassmorphic control panel |
| [`generate_scene.py`](file:///c:/3D_agent/generate_scene.py) | Python script to procedurally build & export 3D Mesh (`banquet_hall_20x30m.obj`) |
| [`TRELLIS_Colab_Runner.ipynb`](file:///c:/3D_agent/TRELLIS_Colab_Runner.ipynb) | Ready-to-use Google Colab Notebook for Microsoft TRELLIS Text-to-3D generation |

---

## 🚀 How to Run

### 1. Interactive 3D Web Visualizer (Local)
Run a local web server:
```bash
python -m http.server 8000
```
Then open your browser at:
👉 **[http://localhost:8000](http://localhost:8000)**

#### Features:
- **Exact Scale:** 20m length × 30m width × 6m height with real-time floor grid.
- **Stage & Curtains:** 8m × 4m × 0.5m stage with velvet drape curtains and podium.
- **Walkway:** 4m wide central red carpet with gold trim.
- **10 Tables & 100 Chairs:** 1.8m round banquet tables surrounded by 10 chairs each with centerpieces.
- **Lighting & Ambience:** Real-time switches for Warm Gold, Royal Velvet, Daylight, and Midnight Gala themes.
- **1-Click GLB Export:** Export the entire 3D scene to `.glb` format for Blender, Unity, Unreal, or AR.

---

### 2. Standalone Python 3D Mesh Exporter
Generate the 3D model directly from Python:
```bash
python generate_scene.py
```
Outputs `banquet_hall_20x30m.obj` (compatible with all 3D software).

---

### 3. Running Microsoft TRELLIS (Text-to-3D on GPU)
Because TRELLIS requires an NVIDIA CUDA GPU with custom C++ rasterizers (`diffoctreerast`, `kaolin`, `nvdiffrast`), upload [`TRELLIS_Colab_Runner.ipynb`](file:///c:/3D_agent/TRELLIS_Colab_Runner.ipynb) to **[Google Colab](https://colab.research.google.com)**:
1. Upload `TRELLIS_Colab_Runner.ipynb`.
2. Select **Runtime → Change runtime type → T4 GPU** (or A100).
3. Run **Cell 1** & **Cell 2**.
4. Click **Runtime → Restart session**.
5. Run **Cell 3** & **Cell 4** to generate single 3D assets (e.g., luxury chairs, custom chandeliers).

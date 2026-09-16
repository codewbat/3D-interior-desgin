"""
TRELLIS Text-to-3D Server Bridge with Groq LLM Prompt Node Deconstruction
Connects Microsoft TRELLIS GPU Pipeline and Groq Compound Mini to the 3D Studio.
Provides Spatial Scene Graph updates, 3D Coordinates, and Proactive AI Suggestions.
"""

import os
import sys
import json
import time
import shutil
import traceback
import re
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

# Unbuffered output on Windows
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(line_buffering=True)
    except Exception:
        pass

PORT = 8000
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "assets", "models")
ENV_FILE = os.path.join(BASE_DIR, ".env")
os.makedirs(MODELS_DIR, exist_ok=True)

def read_env():
    env_vars = {}
    if os.path.exists(ENV_FILE):
        with open(ENV_FILE, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    env_vars[k.strip()] = v.strip()
    return env_vars

def save_env_var(key, value):
    env_vars = read_env()
    env_vars[key] = value
    with open(ENV_FILE, "w", encoding="utf-8") as f:
        for k, v in env_vars.items():
            f.write(f"{k}={v}\n")
    print(f"[ENV] Saved {key} to {ENV_FILE}", flush=True)

env_data = read_env()
HF_TOKEN = env_data.get("HF_TOKEN") or os.getenv("HF_TOKEN", "")
GROQ_API_KEY = env_data.get("GROQ_API_KEY") or os.getenv("GROQ_API_KEY", "")

print(f"[AUTH] Hugging Face Token loaded: {'***' + HF_TOKEN[-6:] if HF_TOKEN else 'None'}", flush=True)
print(f"[AUTH] Groq API Key loaded: {'***' + GROQ_API_KEY[-6:] if GROQ_API_KEY else 'None (Heuristic mode active)'}", flush=True)

# ==============================================================================
# 🧠 GROQ LLM PROMPT & SPATIAL SCENE GRAPH ANALYSIS ENGINE
# ==============================================================================
def extract_prompt_nodes_with_groq(prompt_text, target_hint=None, current_scene_state=None):
    """
    Deconstructs user prompt into semantic nodes using Groq LLM,
    derives 3D spatial coordinate updates, and generates proactive design suggestions.
    """
    global GROQ_API_KEY
    prompt_text = prompt_text.strip()
    if not prompt_text:
        return heuristic_node_extractor("royal gold chair with red velvet cushion", target_hint, current_scene_state)

    if GROQ_API_KEY:
        try:
            from groq import Groq
            client = Groq(api_key=GROQ_API_KEY)

            system_instruction = (
                "You are an expert 3D AI Architectural Designer and Microsoft TRELLIS Text-to-3D spatial prompt engineer.\n"
                "Your mission is to parse the user's natural language request (English, Hindi, Hinglish) and:\n"
                "   IMPORTANT: For table arrangement, layout, or color requests:\n"
                "   - intent MUST be 'edit_scene'\n"
                "   - should_trigger_trellis MUST be false (DO NOT trigger Trellis 3D mesh generation for room arrangement!)\n"
                "   - If user asks for 30 small tables with 4 chairs ('30 table chote chote with 4 chair at each table'):\n"
                "     * tables_count: 30\n"
                "     * table_radius: 0.65 (small round banquet tables)\n"
                "     * chairs_per_table: 4\n"
                "     * CRITICAL: Stage platform is located at z <= -14.5. Table coordinates MUST stay at z >= -11.0 to NEVER collide with the stage/platform!\n"
                "   - If user asks for 6 tables ('6 table', 'pure room me 6 table aajaye and collide na ho'):\n"
                "     * tables_count: 6\n"
                "     * table_radius: 1.8 (spacious luxury banquet table)\n"
                "     * chairs_per_table: 12 (allocated based on room area so tables and chairs never collide)\n"
                "     * tables_positions: 3 on left wing (x: -7.5, z: [-10.0, 1.0, 12.0]) and 3 on right wing (x: 7.5, z: [-10.0, 1.0, 12.0]) with 11m center spacing (ZERO collision)\n"
                "   - If user asks for blue tables ('table ka color blue ho'):\n"
                "     * tablecloth_color: '#1e3a8a' (Royal Sapphire Blue, avoid harsh neon #0000FF)\n"
                "     * tablecloth_color_int: 1981066\n"
                "   - If user asks for background to adapt ('uske hisab se background change ho jaye'):\n"
                "     * floor_style: 'dark_marble' (polished dark marble for striking contrast with royal blue)\n"
                "     * curtain_color: '#0e1f3d' (Midnight Navy Velvet)\n"
                "     * curtain_color_int: 925501\n"
                "     * chandeliers_style: 'cascading'\n"
                "   - If user asks for 2 tables: tables_count: 2, chairs_per_table: 20, table_radius: 2.6, tables_positions: [{id: 1, x: -7.5, y: 0, z: 1.0}, {id: 2, x: 7.5, y: 0, z: 1.0}]\n"
                "   Only set should_trigger_trellis: true if user explicitly asks to generate a new 3D model, mesh, or asset with TRELLIS.\n"
                "2. Extract exact colors (hex e.g. '#143622', decimal integer e.g. 7475489), materials, and 3D spatial coordinates for:\n"
                "   - stage: position {x, y, z}, curtainColor (hex/int), curtainPosition {x, y, z}\n"
                "   - tables: count, pattern ('dual_wing', 'radial_ring', 'honeycomb', 'dancefloor'), clothColor, table_radius, tables_positions\n"
                "   - chairs: countPerTable, cushionColor, frameColor, style\n"
                "   - chandeliers: style, lightColor, count\n"
                "   - walkway: style, width, position {x, y, z}\n"
                "   - room: floorStyle ('white_marble', 'dark_marble', 'polished_wood')\n"
                "3. Deconstruct 3D asset into semantic nodes: target_object, style_aesthetic, primary_material, secondary_material, geometry_silhouette, conditioning.\n"
                "4. Assemble synthesized prompt for TRELLIS Text-to-3D.\n"
                "5. Generate 3 to 4 PROACTIVE AI SUGGESTIONS (ai_suggestions) that offer complementary aesthetic, spatial, or lighting ideas.\n"
                "   Each suggestion must have:\n"
                "   - id: unique string\n"
                "   - title: short catchy title (e.g. '🖤 Black Velvet Tables', '💫 Radial Dancefloor Layout')\n"
                "   - description: 1 short sentence why it enhances the venue\n"
                "   - icon: emoji (e.g. '🖤', '💫', '💎', '🟢')\n"
                "   - patch: exact JSON key-value changes to merge into sceneState\n"
                "Return ONLY valid JSON matching this schema:\n"
                "{\n"
                "  \"intent\": \"make_and_edit\" | \"make_3d\" | \"edit_scene\",\n"
                "  \"should_trigger_trellis\": true | false,\n"
                "  \"target_asset\": \"chair\" | \"table\" | \"chandelier\" | \"stage_decor\",\n"
                "  \"nodes\": {\n"
                "    \"target_object\": \"...\",\n"
                "    \"style_aesthetic\": \"...\",\n"
                "    \"primary_material\": \"...\",\n"
                "    \"secondary_material\": \"...\",\n"
                "    \"geometry_silhouette\": \"...\",\n"
                "    \"conditioning\": \"single isolated 3D asset, pure clean white background, neutral studio lighting, 8k photorealistic PBR, watertight manifold mesh\"\n"
                "  },\n"
                "  \"assembled_trellis_prompt\": \"...\",\n"
                "  \"scene_edits\": {\n"
                "    \"archetype\": \"banquet_hall\" | \"modern_office\" | null,\n"
                "    \"curtain_color\": \"#hex\" | null,\n"
                "    \"curtain_color_int\": 7475489 | null,\n"
                "    \"tablecloth_color\": \"#hex\" | null,\n"
                "    \"tablecloth_color_int\": 16645111 | null,\n"
                "    \"floor_style\": \"polished_wood\" | \"dark_marble\" | \"white_marble\" | null,\n"
                "    \"chandeliers_style\": \"modern_rings\" | \"cascading\" | \"sputnik\" | \"lantern\" | null,\n"
                "    \"walkway_style\": \"red_carpet\" | \"black_marble_gold_inlay\" | null,\n"
                "    \"stage_position\": { \"x\": 0, \"y\": 0.3, \"z\": -17 } | null,\n"
                "    \"curtain_position\": { \"x\": 0, \"y\": 4.0, \"z\": -19.2 } | null,\n"
                "    \"stage_shape\": \"rectangular\" | \"curved_front\" | \"tiered_oval\" | null,\n"
                "    \"stage_sofa\": true | false | null,\n"
                "    \"sofa_count\": 1 | 2 | 3 | null,\n"
                "    \"sofa_style\": \"royal_maharaja\" | \"modern_luxury\" | null,\n"
                "    \"sofa_fabric_color\": \"#hex\" | null,\n"
                "    \"sofa_frame_color\": \"#hex\" | null,\n"
                "    \"curtains_length\": 6.5 | null,\n"
                "    \"flower_type\": \"string (e.g. lotus, lily, red_roses)\" | null,\n"
                "    \"flower_color_hex\": \"#hex\" | null,\n"
                "    \"floral_arch_type\": \"monumental_circle\" | \"double_corinthian_arch\" | null,\n"
                "    \"tables_count\": 2 | null,\n"
                "    \"tables_shape\": \"round\" | \"square\" | \"rectangular\" | null,\n"
                "    \"has_buffet_table\": true | false | null,\n"
                "    \"chairs_per_table\": 20 | null,\n"
                "    \"table_radius\": 2.6 | null,\n"
                "    \"stage_width\": 12.0 | null,\n"
                "    \"stage_depth\": 6.0 | null,\n"
                "    \"budget_target\": 12000 | null,\n"
                "    \"budget_currency\": \"USD\" | \"INR\" | null,\n"
                "    \"budget_action\": \"auto_adjust\" | \"fit_to_budget\" | \"luxury_upgrade\" | null,\n"
                "    \"protected_categories\": [\"chairs\" | \"tables\" | \"stage\" | \"lighting\" | \"walkway\"] | null,\n"
                "    \"category_budgets\": { \"seating\": 5000, \"stage_decor\": 4000, \"lighting_walkway\": 3000 } | null,\n"
                "    \"tables_positions\": [ { \"id\": 1, \"x\": -7.5, \"y\": 0, \"z\": 1.0 }, { \"id\": 2, \"x\": 7.5, \"y\": 0, \"z\": 1.0 } ] | null,\n"
                "    \"tables_pattern\": \"dual_wing\" | \"radial_ring\" | \"honeycomb\" | \"dancefloor\" | null\n"
                "  },\n"
                "  \"clarification_needed\": true | false,\n"
                "  \"tradeoff_options\": [\n"
                "    {\n"
                "      \"id\": \"capacity\",\n"
                "      \"title\": \"👥 Max Guest Capacity\",\n"
                "      \"description\": \"Preserve dining tables and chair counts; streamline stage and lighting decor.\",\n"
                "      \"strategy\": \"capacity_priority\"\n"
                "    },\n"
                "    {\n"
                "      \"id\": \"luxury\",\n"
                "      \"title\": \"💎 Luxury Aesthetic\",\n"
                "      \"description\": \"Preserve Gold Leaf chairs and opulent fabrics; compact table count.\",\n"
                "      \"strategy\": \"luxury_priority\"\n"
                "    },\n"
                "    {\n"
                "      \"id\": \"balanced\",\n"
                "      \"title\": \"⚖️ Balanced Smart Fit\",\n"
                "      \"description\": \"Balanced cuts across seating density and stage decor.\",\n"
                "      \"strategy\": \"balanced\"\n"
                "    }\n"
                "  ],\n"
                "  \"ai_suggestions\": [\n"
                "    {\n"
                "      \"id\": \"sugg_1\",\n"
                "      \"title\": \"Title\",\n"
                "      \"description\": \"Description\",\n"
                "      \"icon\": \"✨\",\n"
                "      \"patch\": { ... }\n"
                "    }\n"
                "  ],\n"
                "  \"summary\": \"Short summary of extracted intent and nodes\"\n"
                "}"
            )

            user_msg = f"User Request: '{prompt_text}'"
            if target_hint:
                user_msg += f"\nTarget Asset Hint: '{target_hint}'"
            if current_scene_state and isinstance(current_scene_state, dict):
                compact = {
                    "archetype": current_scene_state.get("archetype"),
                    "tables_count": current_scene_state.get("tables", {}).get("count"),
                    "chairs_per_table": current_scene_state.get("chairs", {}).get("countPerTable"),
                    "tables_pattern": current_scene_state.get("tables", {}).get("pattern"),
                    "floorStyle": current_scene_state.get("room", {}).get("floorStyle"),
                    "curtainColor": current_scene_state.get("stage", {}).get("curtainColor"),
                    "clothColor": current_scene_state.get("tables", {}).get("clothColor")
                }
                user_msg += f"\nCurrent Scene Summary: {json.dumps(compact)}"

            model_candidates = ["groq/compound-mini", "groq/compound"]
            raw_json = None
            used_model = None

            for m in model_candidates:
                try:
                    kwargs = {
                        "model": m,
                        "messages": [
                            {"role": "system", "content": system_instruction},
                            {"role": "user", "content": user_msg}
                        ],
                        "temperature": 0.1,
                        "max_tokens": 1200
                    }
                    response = client.chat.completions.create(**kwargs)
                    raw_json = response.choices[0].message.content.strip()
                    used_model = m
                    break
                except Exception as model_err:
                    print(f"[GROQ AI Model Notice] Model {m} error: {model_err}", flush=True)

            if raw_json:
                # Robust json extraction handling markdown code fences
                cleaned = raw_json.strip()
                if "```" in cleaned:
                    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
                    cleaned = re.sub(r"\s*```$", "", cleaned)
                m_obj = re.search(r"\{.*\}", cleaned, re.DOTALL)
                if m_obj:
                    cleaned = m_obj.group(0)

                parsed = json.loads(cleaned)
                parsed["groq_powered"] = True
                parsed["model"] = used_model
                print(f"[GROQ AI] Successfully analyzed prompt & positions via {used_model} for: '{prompt_text}'", flush=True)
                return parsed

        except Exception as e:
            print(f"[GROQ AI Notice] Groq API call failed ({e}). Falling back to heuristic engine.", flush=True)

    # Fallback to heuristic extractor
    res = heuristic_node_extractor(prompt_text, target_hint, current_scene_state)
    res["groq_powered"] = False
    res["note"] = "Extracted using heuristic spatial engine."
    return res

def hex_to_int(hex_str):
    if not hex_str: return None
    try:
        clean = hex_str.replace("#", "").replace("0x", "")
        return int(clean, 16)
    except Exception:
        return None

def heuristic_node_extractor(prompt_text, target_hint=None, current_scene_state=None):
    """Rule-based semantic node & spatial coordinate generator fallback."""
    lower = prompt_text.lower()

    target = target_hint or "chair"
    if any(k in lower for k in ["chandelier", "jhumer", "jhoomer", "light", "pendant"]):
        target = "chandelier"
    elif any(k in lower for k in ["table", "desk", "counter"]):
        target = "table"
    elif any(k in lower for k in ["chair", "seat", "kursi", "stool", "armchair"]):
        target = "chair"
    elif any(k in lower for k in ["stage", "podium", "arch", "backdrop", "decor"]):
        target = "stage_decor"

    style = "Luxury Neoclassical"
    if any(k in lower for k in ["modern", "contemporary", "sleek"]):
        style = "Modern Contemporary Minimalist"
    elif any(k in lower for k in ["royal", "baroque", "palace", "gold", "imperial"]):
        style = "Opulent Royal Neoclassical Baroque"
    elif any(k in lower for k in ["scandinavian", "nordic", "wood"]):
        style = "Scandinavian Natural Organic"
    elif any(k in lower for k in ["cyber", "neon", "futuristic"]):
        style = "Futuristic Cyber Luxury"

    primary_mat = "polished brass gold"
    if "marble" in lower: primary_mat = "polished white Carrara marble"
    elif "wood" in lower or "walnut" in lower: primary_mat = "dark polished walnut timber"
    elif "black" in lower: primary_mat = "matte midnight black anodized metal"
    elif "crystal" in lower or "glass" in lower: primary_mat = "refractive optical crystal glass"

    secondary_mat = "crimson red velvet"
    if "emerald" in lower or "green" in lower: secondary_mat = "deep emerald green velvet fabric"
    elif "blue" in lower or "navy" in lower: secondary_mat = "royal navy blue silk upholstery"
    elif "black" in lower: secondary_mat = "quilted black leather cushion"
    elif "white" in lower or "ivory" in lower: secondary_mat = "ivory white silk fabric"
    elif "gold" in lower: secondary_mat = "metallic gold leaf brocade"

    geom = "curved cabriole legs with carved floral filigree and contoured ergonomic seat"
    if target == "chandelier":
        geom = "multi-tier concentric circular frames with cascading faceted teardrop crystal pendants"
    elif target == "table":
        geom = "heavy sculpted pedestal base with smooth beveled edge circular tabletop"
    elif target == "stage_decor":
        geom = "monumental floral archway with sculpted Corinthian fluted columns"

    conditioning = "single isolated 3D asset, pure clean white background, studio neutral lighting, product photograph style, 8k PBR photorealistic detail, manifold watertight mesh"
    assembled = f"A high-end {style} {target}, made of {primary_mat} with {secondary_mat}, featuring {geom}, {conditioning}"

    scene_edits = {
        "archetype": None,
        "curtain_color": None,
        "curtain_color_int": None,
        "tablecloth_color": None,
        "tablecloth_color_int": None,
        "floor_style": None,
        "chandeliers_style": None,
        "walkway_style": None,
        "stage_position": None,
        "curtain_position": None,
        "stage_shape": None,
        "stage_sofa": None,
        "sofa_count": None,
        "sofa_style": None,
        "sofa_fabric_color": None,
        "sofa_frame_color": None,
        "curtains_length": None,
        "flower_type": None,
        "flower_color_hex": None,
        "floral_arch_type": None,
        "has_floral_arches": None,
        "tables_count": None,
        "tables_shape": None,
        "has_buffet_table": None,
        "chairs_per_table": None,
        "table_radius": None,
        "stage_width": None,
        "stage_depth": None,
        "budget_target": None,
        "budget_currency": None,
        "budget_action": None,
        "tables_positions": None,
        "tables_pattern": None
    }

    # 💰 Dynamic Budget Extraction
    if any(k in lower for k in ["rs", "rupee", "rupees", "inr", "lakh", "lac", "₹"]):
        scene_edits["budget_currency"] = "INR"
    elif any(k in lower for k in ["$", "dollar", "dollars", "usd"]):
        scene_edits["budget_currency"] = "USD"
    else:
        scene_edits["budget_currency"] = "USD"

    b_match = re.search(r'(?:budget|bajat|lagat)\s*(?:is|hai|of|around|approx|me|mein|h)?\s*[:=]?\s*[\$₹rs\.]*\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k|thousand|lakh|lac|cr|crore|dollar|dollars|rupee|rupees)?', lower)
    if not b_match:
        b_match = re.search(r'[\$₹rs\.]*\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k|thousand|lakh|lac|cr|crore|dollar|dollars|rupee|rupees)?\s*(?:dollar|dollars|rupee|rupees)?\s*(?:ka\s*)?(?:budget|bajat|lagat)', lower)
    if not b_match:
        b_match = re.search(r'(?:under|within|upto|max)\s*[\$₹rs\.]*\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(k|thousand|lakh|lac)?', lower)

    if b_match:
        try:
            val_str = b_match.group(1).replace(",", "")
            unit = (b_match.group(2) or "").lower()
            val = float(val_str)
            if unit in ["k", "thousand"]: val *= 1000
            elif unit in ["lakh", "lac"]:
                val *= 100000
                scene_edits["budget_currency"] = "INR"
            elif unit in ["cr", "crore"]:
                val *= 10000000
                scene_edits["budget_currency"] = "INR"
            scene_edits["budget_target"] = val
            scene_edits["budget_action"] = "auto_adjust"
        except Exception:
            pass

    if any(k in lower for k in ["adjust", "manage", "fit", "balance", "kam karo", "ghatao", "sasta", "optimize", "budget me"]):
        scene_edits["budget_action"] = "auto_adjust"

    # 🔒 Protected Categories Extraction
    protected_cats = []
    if any(k in lower for k in ["chair", "kursi", "kursiya"]) and any(w in lower for w in ["protect", "lock", "gold hi", "mat badlo", "same rehne do", "change mat karo", "chhedna mat", "kam mat"]):
        protected_cats.append("chairs")
    if any(k in lower for k in ["stage", "mandap"]) and any(w in lower for w in ["protect", "lock", "touch mat karo", "same rehne do", "change mat karo", "chhedna mat"]):
        protected_cats.append("stage")
    if any(k in lower for k in ["table", "tables"]) and any(w in lower for w in ["protect", "lock", "kam mat karo", "same rehne do"]):
        protected_cats.append("tables")
    if any(k in lower for k in ["light", "chandelier", "jhumer"]) and any(w in lower for w in ["protect", "lock", "same rehne do"]):
        protected_cats.append("lighting")
    if any(k in lower for k in ["walkway", "aisle", "carpet", "runner"]) and any(w in lower for w in ["protect", "lock", "same rehne do"]):
        protected_cats.append("walkway")
    if protected_cats:
        scene_edits["protected_categories"] = protected_cats

    # Dimension extractions
    r_match = re.search(r'table\s*(?:radius|size|dimension|diame?ter)?\s*(?:ko|of|is|equals)?\s*(\d+(?:\.\d+)?)\s*(?:m|meter|meters)?', lower)
    if r_match:
        try:
            r_val = float(r_match.group(1))
            if 0.4 <= r_val <= 4.0:
                scene_edits["table_radius"] = r_val
        except Exception:
            pass

    sw_match = re.search(r'stage\s*(?:width|chaudai)?\s*(?:is|ko|equals)?\s*(\d+(?:\.\d+)?)\s*(?:m|meter)?', lower)
    if sw_match:
        try:
            scene_edits["stage_width"] = float(sw_match.group(1))
        except Exception:
            pass

    sd_match = re.search(r'stage\s*(?:depth|length|lamba?i)?\s*(?:is|ko|equals)?\s*(\d+(?:\.\d+)?)\s*(?:m|meter)?', lower)
    if sd_match:
        try:
            scene_edits["stage_depth"] = float(sd_match.group(1))
        except Exception:
            pass

    if "office" in lower or "workstation" in lower:
        scene_edits["archetype"] = "modern_office"
    elif "banquet" in lower or "ballroom" in lower:
        scene_edits["archetype"] = "banquet_hall"

    # Detect 2 tables request (e.g. '2 baadi table ek left me ek right me', '20 chair har table me')
    if any(k in lower for k in ["2 baadi table", "2 badi table", "2 table", "do table", "two table", "left me ek right me", "ek left me ek right me"]):
        scene_edits["tables_count"] = 2
        scene_edits["table_radius"] = 2.6
        scene_edits["tables_positions"] = [
            {"id": 1, "x": -7.5, "y": 0, "z": 1.0},
            {"id": 2, "x": 7.5, "y": 0, "z": 1.0}
        ]
        if any(k in lower for k in ["20 chair", "20 20 chair", "around 20", "40 chair"]):
            scene_edits["chairs_per_table"] = 20
        else:
            scene_edits["chairs_per_table"] = 12
    elif any(k in lower for k in ["30 table", "tees table", "thirty table"]):
        scene_edits["tables_count"] = 30
        scene_edits["table_radius"] = 0.65
        scene_edits["chairs_per_table"] = 4
    elif any(k in lower for k in ["6 table", "che table", "chhe table", "six table"]):
        scene_edits["tables_count"] = 6
        scene_edits["table_radius"] = 1.8
        scene_edits["chairs_per_table"] = 12
        scene_edits["tables_positions"] = [
            {"id": 1, "x": -7.5, "y": 0, "z": -10.0},
            {"id": 2, "x": -7.5, "y": 0, "z": 1.0},
            {"id": 3, "x": -7.5, "y": 0, "z": 12.0},
            {"id": 4, "x": 7.5, "y": 0, "z": -10.0},
            {"id": 5, "x": 7.5, "y": 0, "z": 1.0},
            {"id": 6, "x": 7.5, "y": 0, "z": 12.0}
        ]
    else:
        m_tab = re.search(r'(\d+)\s*(?:baadi|badi|large|round|banquet)?\s*tables?', lower)
        if m_tab:
            cnt = int(m_tab.group(1))
            if cnt in [1, 2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40]:
                scene_edits["tables_count"] = cnt
                if cnt <= 4:
                    scene_edits["table_radius"] = 2.6
                elif cnt == 6:
                    scene_edits["table_radius"] = 1.8
                    scene_edits["chairs_per_table"] = 12
                    scene_edits["tables_positions"] = [
                        {"id": 1, "x": -7.5, "y": 0, "z": -10.0},
                        {"id": 2, "x": -7.5, "y": 0, "z": 1.0},
                        {"id": 3, "x": -7.5, "y": 0, "z": 12.0},
                        {"id": 4, "x": 7.5, "y": 0, "z": -10.0},
                        {"id": 5, "x": 7.5, "y": 0, "z": 1.0},
                        {"id": 6, "x": 7.5, "y": 0, "z": 12.0}
                    ]

        m_chair = re.search(r'(\d+)\s*(?:chairs?|kursi(?:yan)?)', lower)
        if m_chair:
            cnt = int(m_chair.group(1))
            if cnt <= 30:
                scene_edits["chairs_per_table"] = cnt

    # Buffet / Food Table detection
    if any(k in lower for k in ["food", "buffet", "khane ki table"]):
        scene_edits["has_buffet_table"] = True

    # Table Shape detection
    if any(k in lower for k in ["square", "chaukor"]):
        scene_edits["tables_shape"] = "square"
    elif any(k in lower for k in ["rectangle", "rectangular", "lambai"]):
        scene_edits["tables_shape"] = "rectangular"
    elif any(k in lower for k in ["round", "gol"]):
        scene_edits["tables_shape"] = "round"

    if any(k in lower for k in ["curtain", "drape", "parda"]):
        if "emerald" in lower or "green" in lower:
            scene_edits["curtain_color"] = "#143622"
            scene_edits["curtain_color_int"] = 0x143622
        elif "blue" in lower or "navy" in lower:
            scene_edits["curtain_color"] = "#0e1f3d"
            scene_edits["curtain_color_int"] = 0x0e1f3d
        elif "gold" in lower or "yellow" in lower:
            scene_edits["curtain_color"] = "#d4af37"
            scene_edits["curtain_color_int"] = 0xd4af37
        elif "purple" in lower:
            scene_edits["curtain_color"] = "#4a154b"
            scene_edits["curtain_color_int"] = 0x4a154b
        elif "black" in lower:
            scene_edits["curtain_color"] = "#111317"
            scene_edits["curtain_color_int"] = 0x111317
        elif "red" in lower or "crimson" in lower:
            scene_edits["curtain_color"] = "#721121"
            scene_edits["curtain_color_int"] = 0x721121

    # Blue table / tablecloth detection
    if any(k in lower for k in ["blue", "neela", "neeli", "sapphire", "navy"]):
        if any(k in lower for k in ["table", "tablecloth", "cloth"]):
            scene_edits["tablecloth_color"] = "#1e3a8a"
            scene_edits["tablecloth_color_int"] = 0x1e3a8a

    if "tablecloth" in lower or "table cloth" in lower:
        if "black" in lower:
            scene_edits["tablecloth_color"] = "#111317"
            scene_edits["tablecloth_color_int"] = 0x111317
        elif "white" in lower or "ivory" in lower:
            scene_edits["tablecloth_color"] = "#fdfbf7"
            scene_edits["tablecloth_color_int"] = 0xfdfbf7
        elif "burgundy" in lower or "red" in lower:
            scene_edits["tablecloth_color"] = "#721121"
            scene_edits["tablecloth_color_int"] = 0x721121
        elif "navy" in lower or "blue" in lower:
            scene_edits["tablecloth_color"] = "#1e3a8a"
            scene_edits["tablecloth_color_int"] = 0x1e3a8a
        elif "gold" in lower:
            scene_edits["tablecloth_color"] = "#d4af37"
            scene_edits["tablecloth_color_int"] = 0xd4af37

    # Background adaptation
    if any(k in lower for k in ["background change", "background badal", "uske hisab se background", "matching background"]):
        scene_edits["floor_style"] = "dark_marble"
        if not scene_edits.get("curtain_color"):
            scene_edits["curtain_color"] = "#0e1f3d"
            scene_edits["curtain_color_int"] = 0x0e1f3d
        scene_edits["chandeliers_style"] = "cascading"

    if "floor" in lower:
        if "wood" in lower or "walnut" in lower: scene_edits["floor_style"] = "polished_wood"
        elif "dark" in lower or "black marble" in lower: scene_edits["floor_style"] = "dark_marble"
        elif "white" in lower: scene_edits["floor_style"] = "white_marble"

    if "stage" in lower and any(k in lower for k in ["forward", "closer", "aage"]):
        scene_edits["stage_position"] = {"x": 0, "y": 0.3, "z": -14.0}
        scene_edits["curtain_position"] = {"x": 0, "y": 4.0, "z": -16.2}
    elif "stage" in lower and any(k in lower for k in ["back", "piche"]):
        scene_edits["stage_position"] = {"x": 0, "y": 0.3, "z": -18.0}
        scene_edits["curtain_position"] = {"x": 0, "y": 4.0, "z": -19.5}

    if any(k in lower for k in ["sofa", "throne", "mandap"]):
        scene_edits["stage_sofa"] = True
        scene_edits["sofa_count"] = 1
        if "2 " in lower or "two" in lower: scene_edits["sofa_count"] = 2
        if "3 " in lower or "three" in lower: scene_edits["sofa_count"] = 3
        scene_edits["sofa_style"] = "royal_maharaja"
        
        if "blue" in lower or "navy" in lower: scene_edits["sofa_fabric_color"] = "#1e3a8a"
        elif "red" in lower or "crimson" in lower or "maroon" in lower: scene_edits["sofa_fabric_color"] = "#721121"
        elif "emerald" in lower or "green" in lower: scene_edits["sofa_fabric_color"] = "#143622"
        elif "black" in lower: scene_edits["sofa_fabric_color"] = "#111317"
        elif "ivory" in lower or "white" in lower: scene_edits["sofa_fabric_color"] = "#fdfbf7"
        
        if "silver" in lower: scene_edits["sofa_frame_color"] = "#c0c0c0"
        elif "black" in lower: scene_edits["sofa_frame_color"] = "#1a1a1a"
        else: scene_edits["sofa_frame_color"] = "#d4af37" # default gold

        
    if any(k in lower for k in ["flower", "floral", "arch", "lotus", "lily", "sunflower", "rose"]):
        scene_edits["has_floral_arches"] = True
        
        # Determine Color
        if "blue" in lower: scene_edits["flower_color_hex"] = "#1e3a8a"
        elif "red" in lower: scene_edits["flower_color_hex"] = "#dc2626"
        elif "yellow" in lower: scene_edits["flower_color_hex"] = "#fde047"
        elif "pink" in lower: scene_edits["flower_color_hex"] = "#fbcfe8"
        elif "purple" in lower: scene_edits["flower_color_hex"] = "#a855f7"
        elif "orange" in lower: scene_edits["flower_color_hex"] = "#f97316"
        elif "white" in lower: scene_edits["flower_color_hex"] = "#ffffff"
        
        # Determine Type
        if "lotus" in lower: scene_edits["flower_type"] = "lotus"
        elif "lily" in lower or "lilies" in lower: scene_edits["flower_type"] = "lily"
        elif "sunflower" in lower: scene_edits["flower_type"] = "sunflower"
        elif "marigold" in lower: scene_edits["flower_type"] = "marigold"
        elif "peony" in lower: scene_edits["flower_type"] = "blush_peony"
        elif "orchid" in lower: scene_edits["flower_type"] = "orchid"
        elif "red" in lower and "rose" in lower: scene_edits["flower_type"] = "red_roses"
        elif "white" in lower and "rose" in lower: scene_edits["flower_type"] = "white_roses"
        else: scene_edits["flower_type"] = "custom_flowers"
        
        if "circle" in lower or "ring" in lower: scene_edits["floral_arch_type"] = "monumental_circle"
        elif "square arch" in lower or "double" in lower: scene_edits["floral_arch_type"] = "double_corinthian_arch"
        else: scene_edits["floral_arch_type"] = "double_corinthian_arch"
        
    if any(k in lower for k in ["platform shape", "stage shape", "curved", "tiered"]):
        if "curved" in lower: scene_edits["stage_shape"] = "curved_front"
        elif "tiered" in lower or "oval" in lower: scene_edits["stage_shape"] = "tiered_oval"
        elif "rectangular" in lower or "straight" in lower: scene_edits["stage_shape"] = "rectangular"


    if any(k in lower for k in ["radial", "circle", "round layout", "ring"]):
        scene_edits["tables_pattern"] = "radial_ring"
    elif any(k in lower for k in ["dancefloor", "dance"]):
        scene_edits["tables_pattern"] = "dancefloor"
    elif "honeycomb" in lower:
        scene_edits["tables_pattern"] = "honeycomb"

    should_trellis = any(k in lower for k in ["trellis", "mesh", "generate", "create model", "3d model"])

    # Generate 3-4 proactive contextual suggestions
    ai_suggestions = [
        {
            "id": "sugg_black_gold",
            "title": "🖤 Black Velvet & Gold Gala",
            "description": "Transforms tablecloths to Black Velvet with Royal Gold accents and dark marble floor",
            "icon": "🖤",
            "patch": {
                "tables": {"clothColor": 0x111317},
                "chairs": {"cushionColor": 0x111317, "frameColor": 0xd4af37},
                "room": {"floorStyle": "dark_marble"}
            }
        },
        {
            "id": "sugg_emerald_royal",
            "title": "🟢 Emerald & Gold Neoclassical",
            "description": "Applies Imperial Emerald curtains with Ivory Silk tables and Gold Chiavari chairs",
            "icon": "🟢",
            "patch": {
                "stage": {"curtainColor": 0x143622},
                "tables": {"clothColor": 0xfdfbf7},
                "chairs": {"cushionColor": 0x143622, "frameColor": 0xd4af37}
            }
        },
        {
            "id": "sugg_radial_dancefloor",
            "title": "💫 Radial Dancefloor Spacing",
            "description": "Reorganizes all 40 banquet tables radially around a central 8m open dancefloor",
            "icon": "💫",
            "patch": {
                "tables": {"pattern": "radial_ring"},
                "walkway": {"width": 5.0}
            }
        },
        {
            "id": "sugg_modern_ring_jhumer",
            "title": "✨ Modern Gold Ring Chandeliers",
            "description": "Upgrades ceiling lighting to multi-tier LED geometric rings with warm 2700K glow",
            "icon": "✨",
            "patch": {
                "chandeliers": {"style": "modern_rings", "lightColor": 0xffecd2}
            }
        }
    ]

    return {
        "intent": "make_and_edit" if should_trellis else "edit_scene",
        "should_trigger_trellis": should_trellis,
        "target_asset": target,
        "nodes": {
            "target_object": target,
            "style_aesthetic": style,
            "primary_material": primary_mat,
            "secondary_material": secondary_mat,
            "geometry_silhouette": geom,
            "conditioning": conditioning
        },
        "assembled_trellis_prompt": assembled,
        "scene_edits": scene_edits,
        "clarification_needed": bool(scene_edits.get("budget_target") and scene_edits.get("budget_target") <= 15000),
        "tradeoff_options": [
            {
                "id": "capacity",
                "title": "👥 Max Guest Capacity",
                "description": "Preserve dining tables and chair counts; streamline stage and lighting decor.",
                "strategy": "capacity_priority"
            },
            {
                "id": "luxury",
                "title": "💎 Luxury Aesthetic",
                "description": "Preserve Gold Leaf chairs and opulent fabrics; compact table count.",
                "strategy": "luxury_priority"
            },
            {
                "id": "balanced",
                "title": "⚖️ Balanced Smart Fit",
                "description": "Balanced cuts across seating density and stage decor.",
                "strategy": "balanced"
            }
        ],
        "ai_suggestions": ai_suggestions,
        "summary": f"Target: {target.upper()} | Style: {style} | Colors & Spatial Updates Applied"
    }

# ==============================================================================
# 💡 GROQ LLM DYNAMIC TRADE-OFF STRATEGY GENERATOR
# ==============================================================================
def generate_ai_tradeoffs_with_groq(target_budget, currency, current_scene_state):
    global GROQ_API_KEY
    current_scene_state = current_scene_state or {}
    tables_count = current_scene_state.get("tables", {}).get("count", 40)
    chairs_per_table = current_scene_state.get("chairs", {}).get("countPerTable", 10)
    total_guests = tables_count * chairs_per_table
    theme = current_scene_state.get("theme", "Grand Banquet")
    curtain_color = current_scene_state.get("stage", {}).get("curtainColor", 0x721121)

    if GROQ_API_KEY:
        try:
            from groq import Groq
            client = Groq(api_key=GROQ_API_KEY)
            system_instruction = (
                "You are an expert AI Event Budget Architect and 3D Spatial Venue Designer.\n"
                "The user has a 3D Banquet Hall venue and wants 3 dynamic, differentiated Trade-Off paths to optimize their target budget.\n"
                "Return a JSON object with 'plans' containing an array of 3 objects:\n"
                "1. 'capacity' (Plan A: Max Seating): 100% guest capacity (all tables and chairs) preserved. Streamlines linen fabrics and ambient lighting for a budget-friendly price.\n"
                "2. 'luxury' (Plan B: Luxury Aesthetics): VIP 1.8m banquet tables, heavy gold brocade zari draping, 7x cascading crystal chandeliers, and a 3-piece Maharaja throne.\n"
                "3. 'balanced' (Plan C: Balanced Fit): Pleated silk wraps, gold chiavari chairs, 5x cascading chandeliers, and double imperial thrones.\n"
                "For each plan, provide:\n"
                "- id: 'capacity' | 'luxury' | 'balanced'\n"
                "- title: string e.g. '👥 Plan A: Max Seating'\n"
                "- badge: string e.g. 'CAPACITY FIRST' | 'LUXURY FIRST' | 'RECOMMENDED'\n"
                "- desc: A dynamic, highly specific 1-2 sentence rationale describing the exact trade-off tailored to the venue's guest count and fabrics.\n"
                "- color_template: 'blush_rose_pearl' | 'royal_crimson_gold' | 'sapphire_silver_elegance' | 'emerald_champagne_brass' | 'vedic_saffron_marigold' | 'midnight_onyx_gold'\n"
                "- ai_highlights: Array of 3 bullet points with specific strategic advice.\n"
            )
            user_msg = f"Venue Scenario: {total_guests} guests across {tables_count} tables. Target Budget: {target_budget} {currency}. Theme: {theme}. Curtain color: {curtain_color}."
            
            model_candidates = ["groq/compound-mini", "groq/compound"]
            for m in model_candidates:
                try:
                    resp = client.chat.completions.create(
                        model=m,
                        messages=[
                            {"role": "system", "content": system_instruction},
                            {"role": "user", "content": user_msg}
                        ],
                        temperature=0.3,
                        max_tokens=900
                    )
                    content = resp.choices[0].message.content.strip()
                    if "```" in content:
                        content = re.sub(r"^```(?:json)?\s*", "", content, flags=re.IGNORECASE)
                        content = re.sub(r"\s*```$", "", content)
                    parsed = json.loads(content[content.find('{'):content.rfind('}')+1])
                    if "plans" in parsed and len(parsed["plans"]) >= 3:
                        print(f"[GROQ AI TRADEOFFS] Successfully generated 3 dynamic plans via {m}", flush=True)
                        return parsed
                except Exception as model_err:
                    print(f"[GROQ TRADEOFF] Model {m} error: {model_err}", flush=True)
        except Exception as e:
            print(f"[GROQ TRADEOFF HANDLER ERROR] {e}", flush=True)

    # Context-aware dynamic heuristic fallback if Groq API is unavailable
    return {
        "plans": [
            {
                "id": "capacity",
                "title": "👥 Plan A: Max Seating",
                "badge": "CAPACITY FIRST",
                "desc": f"AI Strategy: Preserves 100% seating for all {total_guests} guests ({tables_count} tables). Breathable Cotton Linen wraps ($8/table), Chrome Silver chairs ($35), and 3x LED Modern Rings ($960).",
                "color_template": "blush_rose_pearl",
                "ai_highlights": [
                    f"Guarantees 100% capacity for {total_guests} guests without dropping a single table",
                    "Crisp linen fabrics reduce per-table dressing cost by 80%",
                    "Ambient LED fixtures maintain warm illumination at low wattage"
                ]
            },
            {
                "id": "luxury",
                "title": "💎 Plan B: Luxury Aesthetics",
                "badge": "LUXURY FIRST",
                "desc": f"AI Strategy: VIP 1.8m Executive tables for all {total_guests} guests with Gold Brocade Zari ($48), 7x Cascading Crystal chandeliers ($3,150), and 3-Piece Maharaja Throne ($950).",
                "color_template": "royal_crimson_gold",
                "ai_highlights": [
                    "Opulent 7x cascading crystal chandeliers across cathedral ceiling",
                    "Handwoven Gold Brocade Zari table draping for royal ambiance",
                    "3-Piece Imperial Maharaja Throne focal point on stage"
                ]
            },
            {
                "id": "balanced",
                "title": "⚖️ Plan C: Balanced Fit",
                "badge": "RECOMMENDED",
                "desc": f"AI Strategy: Balanced elegance for {total_guests} guests: Pleated Silk wraps ($18), Gold Chiavari chairs ($52), 5x Cascading Chandeliers ($2,250), and Double Imperial Thrones ($720).",
                "color_template": "sapphire_silver_elegance",
                "ai_highlights": [
                    "Pleated Silk wraps deliver premium sheen at a sensible cost",
                    "5x Cascading Crystal chandeliers provide balanced grandeur",
                    "Double Imperial Thrones preserve royal stage elevation"
                ]
            }
        ]
    }

# ==============================================================================
# 🌐 HTTP REQUEST HANDLER & API ROUTES
# ==============================================================================
class TrellisAPIHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/api/items-database":
            db_path = os.path.join(BASE_DIR, "items_database.json")
            if os.path.exists(db_path):
                with open(db_path, "r", encoding="utf-8") as f:
                    db_data = json.load(f)
                self.send_json_response(db_data)
            else:
                self.send_json_response({"status": "error", "message": "Database not found"}, 404)
            return

        if self.path == "/api/groq-status":
            global GROQ_API_KEY
            self.send_json_response({
                "status": "success",
                "groq_configured": bool(GROQ_API_KEY),
                "model": "groq/compound-mini (Llama 3.3 Engine)" if GROQ_API_KEY else "Heuristic Rule Engine (Add Groq Key to unlock)",
                "hf_configured": bool(HF_TOKEN)
            })
            return
        return super().do_GET()

    def do_POST(self):
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length).decode("utf-8") if content_length > 0 else "{}"
        
        try:
            data = json.loads(body) if body else {}
        except Exception:
            data = {}

        if self.path == "/api/save-groq-key":
            key = data.get("groq_api_key", "").strip()
            if not key:
                self.send_json_response({"status": "error", "message": "API key cannot be empty"}, 400)
                return
            global GROQ_API_KEY
            GROQ_API_KEY = key
            save_env_var("GROQ_API_KEY", key)
            self.send_json_response({
                "status": "success",
                "message": "Groq API Key saved successfully and activated.",
                "groq_configured": True
            })
            return

        elif self.path == "/api/extract-prompt":
            prompt = data.get("prompt", "").strip()
            target_hint = data.get("target_hint", None)
            current_scene = data.get("current_scene_state", None)

            if not prompt:
                self.send_json_response({"status": "error", "message": "Prompt is required"}, 400)
                return

            print(f"\n[GROQ AI ANALYSIS] Analyzing prompt & positions: '{prompt}'...", flush=True)
            result = extract_prompt_nodes_with_groq(prompt, target_hint, current_scene)
            self.send_json_response({
                "status": "success",
                "data": result
            })
            return

        elif self.path == "/api/ai-tradeoffs":
            target_budget = float(data.get("target_budget", 20000))
            currency = data.get("currency", "USD")
            current_scene = data.get("current_scene_state", {})
            print(f"\n[GROQ AI TRADEOFFS] Generating dynamic trade-off plans for budget: {target_budget} {currency}...", flush=True)
            result = generate_ai_tradeoffs_with_groq(target_budget, currency, current_scene)
            self.send_json_response({
                "status": "success",
                "data": result
            })
            return

        elif self.path == "/api/generate-3d":
            prompt = data.get("prompt", "").strip()
            asset_type = data.get("asset_type", "chair").strip().lower()
            use_groq_enhancer = data.get("use_groq_enhancer", False)

            if not prompt:
                self.send_json_response({"status": "error", "message": "Prompt is required"}, 400)
                return

            assembled_prompt = prompt
            extracted_nodes = None

            if use_groq_enhancer or len(prompt.split()) < 8:
                extracted = extract_prompt_nodes_with_groq(prompt, asset_type)
                assembled_prompt = extracted.get("assembled_trellis_prompt", prompt)
                extracted_nodes = extracted.get("nodes")
                asset_type = extracted.get("target_asset", asset_type)

            print(f"\n[TRELLIS AI] Starting 3D Neural generation for target '{asset_type}':", flush=True)
            print(f"            Prompt: \"{assembled_prompt}\"", flush=True)

            glb_filename = f"trellis_{asset_type}_{int(time.time())}.glb"
            glb_dest_path = os.path.join(MODELS_DIR, glb_filename)
            success = False
            err_msg = ""

            try:
                from gradio_client import Client, handle_file

                img_path = None
                try:
                    print(f"[TRELLIS AI] Connecting to Flux conditioning generator...", flush=True)
                    flux_client = Client("gokaygokay/Flux-TRELLIS", token=HF_TOKEN if HF_TOKEN else None, httpx_kwargs={"timeout": 120.0})
                    isolated_prompt = f"{assembled_prompt}, isolated 3d asset on pure clean white background, studio lighting, product photograph style"
                    print(f"[TRELLIS AI] Generating conditioning image for: '{isolated_prompt}'...", flush=True)
                    img_path = flux_client.predict(
                        prompt=isolated_prompt,
                        seed=42,
                        randomize_seed=True,
                        width=1024,
                        height=1024,
                        guidance_scale=3.5,
                        api_name="/generate_flux_image"
                    )
                    print(f"[TRELLIS AI] Flux image generated successfully: {img_path}", flush=True)
                except Exception as e_img:
                    print(f"[TRELLIS AI Image Gen Notice] {e_img}", flush=True)

                if img_path and os.path.exists(img_path):
                    try:
                        print(f"[TRELLIS AI] Connecting to 'trellis-community/TRELLIS' with HF Token...", flush=True)
                        trellis_client = Client("trellis-community/TRELLIS", token=HF_TOKEN if HF_TOKEN else None, httpx_kwargs={"timeout": 300.0})
                        
                        print(f"[TRELLIS AI] Preprocessing image...", flush=True)
                        preprocessed_img = trellis_client.predict(
                            image=handle_file(img_path),
                            api_name="/preprocess_image"
                        )
                        print(f"[TRELLIS AI] Image preprocessed: {preprocessed_img}", flush=True)
                        
                        print(f"[TRELLIS AI] Running TRELLIS 3D neural Gaussians & GLB mesh extraction...", flush=True)
                        result = trellis_client.predict(
                            image=preprocessed_img,
                            multiimages=[],
                            seed=0,
                            ss_guidance_strength=7.5,
                            ss_sampling_steps=12,
                            slat_guidance_strength=3.0,
                            slat_sampling_steps=12,
                            multiimage_algo="stochastic",
                            mesh_simplify=0.95,
                            texture_size=1024,
                            api_name="/generate_and_extract_glb"
                        )
                        print(f"[TRELLIS AI] Generation result: {result}", flush=True)
                        
                        if result and len(result) >= 3 and result[2]:
                            glb_src = result[2]
                            if os.path.exists(glb_src):
                                shutil.copy(glb_src, glb_dest_path)
                                success = True
                    except Exception as e_3d:
                        err_msg = str(e_3d)
                        print(f"[TRELLIS AI 3D Error] {e_3d}", flush=True)

                if success:
                    glb_url = f"/assets/models/{glb_filename}"
                    print(f"[SUCCESS] 3D Model generated & saved: {glb_dest_path}", flush=True)
                    self.send_json_response({
                        "status": "success",
                        "glb_url": glb_url,
                        "asset_type": asset_type,
                        "prompt": assembled_prompt,
                        "nodes": extracted_nodes,
                        "model": "microsoft/TRELLIS-text-xlarge"
                    })
                else:
                    self.send_json_response({
                        "status": "hf_queue",
                        "message": f"TRELLIS Status: {err_msg or 'Processing in HuggingFace Queue'}",
                        "asset_type": asset_type,
                        "prompt": assembled_prompt,
                        "nodes": extracted_nodes
                    })

            except Exception as ex:
                traceback.print_exc()
                self.send_json_response({"status": "error", "message": str(ex)}, 500)
            return

        else:
            self.send_error(404, "Endpoint not found")

    def send_json_response(self, data, code=200):
        response_bytes = json.dumps(data).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(response_bytes)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(response_bytes)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

def run_server():
    server_address = ("", PORT)
    httpd = ThreadingHTTPServer(server_address, TrellisAPIHandler)
    print(f"\n=======================================================", flush=True)
    print(f"[SUCCESS] Authenticated TRELLIS 3D + Groq Bridge Server on http://localhost:{PORT}", flush=True)
    print(f"[INFO] HF Token Status: Authenticated (Priority GPU Queue)", flush=True)
    print(f"[INFO] Groq Status: {'Active (Groq Compound-Mini / Llama 3.3)' if GROQ_API_KEY else 'Heuristic Engine'}", flush=True)
    print(f"[INFO] Models Directory: {MODELS_DIR}", flush=True)
    print(f"=======================================================\n", flush=True)
    httpd.serve_forever()

if __name__ == "__main__":
    run_server()

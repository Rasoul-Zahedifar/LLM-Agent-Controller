import re
import ast
import numpy as np
from typing import Type, Dict, Union, List
from pydantic import BaseModel, Field
from langchain.tools import BaseTool
from langchain.agents import Tool
import config.variables as var
from langchain_openai import ChatOpenAI

llm = var.get_llm()

# ─────────────────────────────────────────────────────────────────────────────
# Planner Tool (UPDATED: LLM normalization for params + exact place/acker routing)
# - اگر کاربر P/K/num/den/A/B را آزاد نوشت، با LLM به فرم استاندارد درمی‌آریم.
# - اگر objective = place ⇒ دقیقاً control.place ؛ اگر acker ⇒ دقیقاً control.acker
# - سایر رفتارها بدون تغییر ناخواسته.
# ─────────────────────────────────────────────────────────────────────────────

# ====== Helpers to parse matrices/lists from free-form query ======

_BRACKET_BLOCK = r"\[\s*(?:\[.*?\]\s*(?:,\s*)?)+\s*\]"   # [[...],[...]]
_ROW_BLOCK = r"\[\s*[^]]*?\s*\]"                        # [...]
_NUM_LIST = r"\[\s*[^]]*?\s*\]"                         # [a,b,c]

# Liberal patterns for detection
TF_PAT = re.compile(
    r"(?:\bnum(?:erator)?\s*=\s*(?P<num>\[[^\]]+\]))[^=]+?(?:\bden(?:ominator)?\s*=\s*(?P<den>\[[^\]]+\]))",
    re.I | re.S
)

SS_PAT = re.compile(
    rf"\bA\s*=\s*(?P<A>{_BRACKET_BLOCK})"
    rf".*?\bB\s*=\s*(?P<B>{_BRACKET_BLOCK})"
    rf"(?:.*?\bC\s*=\s*(?P<C>{_BRACKET_BLOCK}))?"
    rf"(?:.*?\bD\s*=\s*(?P<D>{_BRACKET_BLOCK}))?",
    re.I | re.S
)

# Flexible poles pattern
POLES_PAT = re.compile(
    r"\b(?:P|poles?|desired\s+poles?)\s*(?:=|:|at|to)?\s*(?P<P>\[[^\]]+\])",
    re.I
)

K_PAT = re.compile(r"\bK\s*=\s*(?P<K>\[[^\]]+\])", re.I)

CTRL_KEYWORDS = ("controller", "ackerman", "acker", "place", "pole placement", "desired poles", "design")

def _safe_eval_list(txt: str):
    try:
        return ast.literal_eval(txt)
    except Exception:
        return ast.literal_eval(re.sub(r"\s+", " ", txt))

def _extract_params(query: str) -> Dict[str, object]:
    s = query.replace("،", ",")
    out: Dict[str, object] = {}

    m_tf = TF_PAT.search(s)
    if m_tf:
        out["num"] = _safe_eval_list(m_tf.group("num"))
        out["den"] = _safe_eval_list(m_tf.group("den"))

    m_ss = SS_PAT.search(s)
    if m_ss:
        out["A"] = _safe_eval_list(m_ss.group("A"))
        out["B"] = _safe_eval_list(m_ss.group("B"))
        if m_ss.group("C"): out["C"] = _safe_eval_list(m_ss.group("C"))
        if m_ss.group("D"): out["D"] = _safe_eval_list(m_ss.group("D"))

    m_p = POLES_PAT.search(s)
    if m_p:
        out["P"] = _safe_eval_list(m_p.group("P"))

    m_k = K_PAT.search(s)
    if m_k:
        out["K"] = _safe_eval_list(m_k.group("K"))

    # اگر هنوز P نیست ولی قصد place/acker هست و لیست بعد از at/to/=/: آمده
    if "P" not in out:
        if re.search(r"\b(place|acker|ackerman|pole\s*placement|desired\s+poles?)\b", s, re.I):
            m_any = re.search(r"(?:at|to|=|:)\s*(\[[^\]]+\])", s, re.I)
            if m_any:
                try:
                    out["P"] = _safe_eval_list(m_any.group(1))
                except Exception:
                    pass

    return out

def _detect_system_type(params: Dict[str, object]) -> str:
    if "A" in params and "B" in params: return "SS"
    if "num" in params and "den" in params: return "TF"
    return "UNKNOWN"

# ====== LLM normalizer (standardize free-form to canonical keys) ======

_ORDER_PROMPT_TMPL = """
You are given an input string that may describe a transfer function, a state-space representation, or a controller design.
Your task:
- If it is a transfer function, extract numerator and denominator coefficients.
- If it is a state-space model, extract the A, B, C, D matrices (include C and D only if provided).
- If it is a controller design, extract A and B and the desired closed-loop poles. If K is explicitly provided, include K. If controller design is given on a transfer function, return num, den and the poles.

Output rules (return ONLY one of these shapes; no explanations, no quotes):
- Transfer function → num=[..., ...], den=[..., ...]
- State-space → A=[...], B=[...], C=[...], D=[...]
- Controller design (SS) → A=[...], B=[...], P=[...]    (or poles=[...])
- Controller design (SS with gain) → A=[...], B=[...], K=[...]
- Controller design (TF) → num=[..., ...], den=[..., ...], P=[...]   (or poles=[...])

Use compact Python-like lists.
Here is the input string: {user_input}
"""

# very small, robust parser for "key=[...]" pairs from LLM's plain-text output
_PAIR_RE = re.compile(r"\b(A|B|C|D|num|den|P|poles|K)\s*=\s*(\[[^\]]+\])", re.I)

def _llm_normalize_params(query: str) -> Dict[str, object]:
    """
    Calls the LLM once to standardize whatever the user wrote into canonical keys.
    Returns a (possibly partial) dict among {A,B,C,D,num,den,P,K}.
    Never raises; returns {} on failure.
    """
    try:
        prompt = _ORDER_PROMPT_TMPL.format(user_input=query)
        raw = llm.invoke(prompt, temperature=0).content.strip()
        # Parse key=[...] pairs
        norm: Dict[str, object] = {}
        for key, val in _PAIR_RE.findall(raw):
            k = key.lower()
            if k == "poles":  # normalize to P
                k = "p"
            try:
                norm[k.upper() if k in ("a","b","c","d","k","p") else k] = _safe_eval_list(val)
            except Exception:
                # skip on parse failure of this pair
                pass
        # Normalize lowercase num/den to exact keys
        if "num" in norm: norm["num"] = norm["num"]
        if "den" in norm: norm["den"] = norm["den"]
        # Return with unified 'P' key if present
        if "p" in norm and "P" not in norm:
            norm["P"] = norm.pop("p")
        return norm
    except Exception:
        return {}

# ====== Objective classification (simple + LLM fallback) ======

OBJ_MAP = {
    "step response": "step_response",
    "impulse response": "impulse_response",
    "bode plot": "bode",
    "nyquist plot": "nyquist",
    "gain margin": "margin",
    "phase margin": "margin",
    "poles": "poles",
    "zeros": "zeros",
    "pole-zero map": "pzmap",
    "root locus": "root_locus",
    "dc gain": "dcgain",
    "damping ratio": "damp",
    "transfer function": "tf",
    "state space": "ss",
    "lqr": "lqr",
    "acker": "acker",
    "ackerman": "acker",
    "place": "place",
    "phase": "phase_plane_plot",
    "initial response": "initial_response",
    # convenience
    "controller": "acker",
    "pole placement": "place",
    "desired poles": "acker",
}

def _determine_objective(query: str) -> str:
    """
    EXACT routing:
      - If 'place' / 'pole placement' present → 'place'
      - Else if 'acker' / 'ackerman' present → 'acker'
      - Else fallback: OBJ_MAP scan, then LLM
    """
    ql = query.lower()

    # exact: place first
    if re.search(r"\b(place|pole\s*placement)\b", ql):
        return "place"
    # exact: acker
    if re.search(r"\b(acker|ackerman)\b", ql):
        return "acker"

    # fallback over map (unchanged)
    for k, v in OBJ_MAP.items():
        if k in ql:
            return v

    # LLM fallback (unchanged)
    prompt = """
Classify to ONE of:
["step response","impulse response","bode plot","nyquist plot","gain margin","phase margin","poles","zeros","pole-zero map","root locus","dc gain","damping ratio","transfer function","state space","lqr","acker","place","phase","initial response","controller"]
Return ONLY JSON: {"objective":"<one>"}
User: """ + query
    try:
        raw = llm.invoke(prompt, temperature=0).content.strip()
        import json
        obj = json.loads(raw).get("objective", "").lower()
        return OBJ_MAP.get(obj, "unknown")
    except Exception:
        return "unknown"

# ====== Planning rules ======

def _is_controller_design(obj: str, params: Dict[str, object]) -> bool:
    if obj in ("acker", "place", "lqr"):
        return True
    has_ctrl_word = any(k in var.quer.lower() for k in CTRL_KEYWORDS) if hasattr(var, "quer") else False
    return has_ctrl_word or ("P" in params) or ("K" in params)

def _merge_missing(dst: Dict[str, object], src: Dict[str, object]) -> Dict[str, object]:
    """Copy only missing keys from src into dst; return dst (same object)."""
    for k, v in src.items():
        if k not in dst and v is not None:
            dst[k] = v
    return dst

def _order_tools(system_type: str, objective: str, params: Dict[str, object]) -> List[str]:
    seq: List[str] = []
    sys_type = system_type

    # ── NEW: LLM normalization pass (non-destructive)
    # هرچه کم داریم (A,B,num,den,P,K) را از متن کاربر با LLM استخراج و اضافه می‌کنیم.
    try:
        q = getattr(var, "quer", "")
        if q:
            norm = _llm_normalize_params(q)
            if norm:
                _merge_missing(params, norm)
                # اگر هنوز نوع سیستم نامشخص و الان num/den یا A/B داریم، نوع را آپدیت کنیم:
                if sys_type == "UNKNOWN":
                    if "A" in params and "B" in params:
                        sys_type = "SS"
                    elif "num" in params and "den" in params:
                        sys_type = "TF"
    except Exception:
        pass

    # Controller design
    if _is_controller_design(objective, params):
        if "K" in params and sys_type == "SS":
            seq.append("control.ss")
        else:
            if objective == "lqr":
                if sys_type == "TF":
                    seq += ["control.tf", "control.tf2ss", "control.lqr"]
                elif sys_type == "SS":
                    seq += ["control.lqr"]
                else:
                    return ["Unable to determine system type for LQR."]
                return seq

            # اگر P بعد از نرمال‌سازی به دست آمده، مسیر دقیق place/acker را رعایت کن
            if "P" in params:
                if objective == "place":
                    if sys_type == "TF":
                        seq += ["control.tf", "control.tf2ss", "control.place"]
                    elif sys_type == "SS":
                        seq += ["control.place"]
                    else:
                        return ["Unable to determine system type for pole placement."]
                else:  # objective == acker (یا حالت کلی)
                    if sys_type == "TF":
                        seq += ["control.tf", "control.tf2ss", "control.acker"]
                    elif sys_type == "SS":
                        seq += ["control.acker"]
                    else:
                        return ["Unable to determine system type for pole placement."]
                return seq
            else:
                # هنوز P نداریم: اگر هدف place/acker است ولی P نیست،
                # مثل قبل رفتار می‌کنیم (acker as placeholder) تا downstream پیام خطا/درخواست P بدهد.
                if objective == "place":
                    if sys_type == "TF":
                        seq += ["control.tf", "control.tf2ss", "control.place"]
                    elif sys_type == "SS":
                        seq += ["control.place"]
                    else:
                        return ["Controller design requested but system type unknown."]
                    return seq
                else:
                    if sys_type == "TF":
                        seq += ["control.tf", "control.tf2ss", "control.acker"]
                    elif sys_type == "SS":
                        seq += ["control.acker"]
                    else:
                        return ["Controller design requested but system type unknown."]
                    return seq

    # Non-controller analysis
    if sys_type == "TF":
        seq.append("control.tf")
    elif sys_type == "SS":
        seq.append("control.ss")
    else:
        return ["Unable to determine system type -> LLM must determine the system type!!"]

    analysis_tools = {
        "step_response": "control.step_response",
        "impulse_response": "control.impulse_response",
        "bode": "control.bode",
        "nyquist": "control.nyquist",
        "margin": "control.margin",
        "poles": "control.poles",
        "zeros": "control.zeros",
        "pzmap": "control.pzmap",
        "root_locus": "control.root_locus",
        "dcgain": "control.dcgain",
        "damp": "control.damp",
        "tf": "control.ss2tf",
        "ss": "control.tf2ss",
        "lqr": "control.lqr",
        "acker": "control.acker",
        "place": "control.place",
        "phase_plane_plot": "control.phase_plane_plot",
        "initial_response": "control.initial_response",
    }

    if objective in ("bode", "nyquist", "root_locus", "margin", "dcgain"):
        if sys_type == "SS":
            seq.append("control.ss2tf")
        seq.append(analysis_tools[objective])
        return seq

    if objective == "tf" and sys_type == "SS":
        seq.append("control.ss2tf"); return seq
    if objective == "ss" and sys_type == "TF":
        seq.append("control.tf2ss"); return seq

    if objective in ("step_response", "impulse_response", "pzmap", "damp", "poles", "zeros", "initial_response"):
        seq.append(analysis_tools[objective]); return seq

    return seq

# ====== Pydantic input ======

class PlannerInput(BaseModel):
    query: str = Field(..., description="User query describing the control system task")

# ====== The Tool itself ======

class PlannerTool(BaseTool):
    name: str = "planner_tool"
    description: str = "Identifies system type (TF or SS), detects controller-design intent, and orders control tools dynamically (auto TF→SS for pole placement)."
    args_schema: Type[BaseModel] = PlannerInput

    var.fl = 0  # legacy flag

    def _parse_input(self, query: str) -> Dict[str, Union[str, Dict]]:
        params = _extract_params(query)
        sys_type = _detect_system_type(params)
        return {"type": sys_type, "params": params}

    def _determine_objective(self, query: str) -> str:
        return _determine_objective(query)

    def _order_tools(self, system_type: str, objective: str, params: Dict[str, object]) -> List[str]:
        return _order_tools(system_type, objective, params)

    def _run(self, query: str) -> str:
        # نگه‌داری متن اصلی برای مراحل بعد (LLM normalization و سایر بخش‌ها)
        var.quer = query

        # 1) parse
        parsed = self._parse_input(query)
        sys_type = parsed["type"]
        params = parsed["params"]

        # 2) objective
        objective = self._determine_objective(query)

        # 3) plan
        ordered_tools = self._order_tools(sys_type, objective, params)

        # 4) special case: if K provided with SS, set a hint for controller to close loop
        planning_note = ""
        if "K" in params and sys_type == "SS":
            planning_note = " | NOTE: K provided; downstream should use A_cl = A - B @ K before analysis."

        # 5) stash parsed for downstream (if your pipeline uses var.*)
        var.parsed_params = params
        var.parsed_system_type = sys_type
        var.parsed_objective = objective

        return f"System Type: {sys_type}, Objective: {objective}, Ordered Tools: {ordered_tools}{planning_note}"

# Expose to LangChain
planner_tool = Tool(
    name="planner_tool",
    description=(
        "Analyzes the user query to determine the system type (TF or SS), "
        "detects controller-design intent (ACKER/PLACE/LQR), and dynamically orders the control tools. "
        "If TF + poles are given, it automatically inserts TF→SS before pole placement."
    ),
    func=PlannerTool()._run,
)

planner_tools = [planner_tool]

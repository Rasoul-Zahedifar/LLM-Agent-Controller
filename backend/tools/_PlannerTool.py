#backend/tools/_PlannerTool.py
import re
import ast
from typing import Type, Dict, Union, List
from pydantic import BaseModel, Field
from langchain.tools import BaseTool
from langchain.agents import Tool
import config.variables as var
from langchain_openai import ChatOpenAI

llm = var.get_llm()

# ─────────────────────────────────────────────────────────────────────────────
# Helpers to parse matrices/lists from free-form query
# ─────────────────────────────────────────────────────────────────────────────
_BRACKET_BLOCK = r"\[\s*(?:\[.*?\]\s*(?:,\s*)?)+\s*\]"
_ROW_BLOCK = r"\[\s*[^]]*?\s*\]"
_NUM_LIST = r"\[\s*[^]]*?\]"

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

# Flexible K/P (accept [] () {} and '=' or ':')
POLES_PAT = re.compile(
    r"\b(?:P|poles?|desired\s+poles?)\s*(?:=|:|at|to)?\s*(?P<P>(\[[^\]]+\]|\([^\)]+\)|\{[^\}]+\}))",
    re.I
)
K_PAT = re.compile(
    r"\bK\s*(?:=|:)\s*(?P<K>(\[[^\]]+\]|\([^\)]+\)|\{[^\}]+\}))",
    re.I
)

# ω / w extractor (e.g., "at w=1", "omega: 2 rad/s", "w  10")
OMEGA_PAT = re.compile(
    r"\b(?:w|omega)\s*(?:=|:)?\s*([+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*(?:rad\s*/?\s*s)?",
    re.I
)

CTRL_KEYWORDS = ("controller", "ackerman", "acker", "place", "pole placement", "desired poles", "design")

# Persian digits/commas map
_PERSIAN_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٫٬", "0123456789..")

def _normalize_brackets_block(txt: str) -> str:
    """Normalize ()/{} to []"""
    return (
        txt.replace("{", "[").replace("}", "]")
           .replace("(", "[").replace(")", "]")
    )

def _normalize_column_vector_transpose(s: str) -> str:
    """Handle [1 0]^T → [[1],[0]]"""
    def colvec(m: re.Match) -> str:
        vec = m.group(1)
        parts = re.findall(r"[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?", vec, flags=re.I)
        return "[" + ",".join(f"[{x}]" for x in parts) + "]"
    return re.sub(r"\[([^\]]+)\]\s*\^\s*T\b", colvec, s, flags=re.I)

def _normalize_inside_brackets(txt: str) -> str:
    """
    Inside brackets:
      - Row delimiters: ; | or newline
      - If only space-separated numbers -> convert to comma-separated
      - Persian comma handled
    """
    def fix_block(m: re.Match) -> str:
        block = m.group(0)           # e.g. "[1 0 2; 3 4 5]"
        inner = block[1:-1]
        inner = inner.replace("،", ",")
        rows = re.split(r"[;\|\n]+", inner.strip())
        fixed_rows = []
        for r in rows:
            r = r.strip()
            if "," in r:
                parts = [p.strip() for p in r.split(",") if p.strip()]
            else:
                parts = re.findall(r"[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?", r, flags=re.I)
            fixed_rows.append(",".join(parts))
        if len(fixed_rows) == 1:
            return "[" + fixed_rows[0] + "]"
        else:
            return "[" + ",".join(f"[{row}]" for row in fixed_rows) + "]"
    return re.sub(r"\[[^\[\]]*\]", fix_block, txt)

def _pre_normalize_numeric_blocks(txt: str) -> str:
    """Pre-normalize digits, brackets, ^T, and spaces/rows inside []"""
    s = txt.translate(_PERSIAN_DIGITS)
    s = _normalize_brackets_block(s)
    s = _normalize_column_vector_transpose(s)
    s = _normalize_inside_brackets(s)
    return s

def _safe_eval_list(txt: str):
    """Robust literal eval for vectors/matrices with flexible delimiters."""
    s = _pre_normalize_numeric_blocks(txt)
    try:
        return ast.literal_eval(s)
    except Exception:
        s = re.sub(r"\s+", " ", s)
        return ast.literal_eval(s)

def _extract_params(query: str) -> Dict[str, object]:
    # Light pre-clean before regex
    s = query.translate(_PERSIAN_DIGITS)  # digits + Persian dot/comma
    s = s.replace("،", ",")
    s = _normalize_brackets_block(s)
    s = _normalize_column_vector_transpose(s)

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
    if m_p: out["P"] = _safe_eval_list(m_p.group("P"))
    m_k = K_PAT.search(s)
    if m_k: out["K"] = _safe_eval_list(m_k.group("K"))

    # omega (single-frequency)
    m_w = OMEGA_PAT.search(s)
    if m_w:
        try:
            out["omega"] = float(m_w.group(1))
        except Exception:
            pass

    if "P" not in out:
        if re.search(r"\b(place|acker|ackerman|pole\s*placement|desired\s+poles?)\b", s, re.I):
            m_any = re.search(r"(?:at|to|=|:)\s*(\[[^\]]+\]|\([^\)]+\)|\{[^\}]+\})", s, re.I)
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

# ─────────────────────────────────────────────────────────────────────────────
# LLM normalization to canonical keys
# ─────────────────────────────────────────────────────────────────────────────
_ORDER_PROMPT_TMPL = """
You are given an input string that may describe a transfer function (num/den), a state-space model (A,B,C,D),
controller gains K, or desired poles P.

Your job:
1) Parse any of these keys if present: num, den, A, B, C, D, K, P (also accept synonyms: poles, pole).
2) Treat any of the following as valid delimiters in the *input*: commas, spaces, tabs, newlines.
   - Inside vectors: numbers may be space-separated with no commas. Treat them as comma-separated.
   - Inside matrices: rows may be separated by ';' or '|' or newlines.
   - Parentheses '()' or braces '{}' should be treated as '[]'.
   - Accept scientific notation (e.g., 1e-3), unary signs, and decimal points.
3) Ignore any extra prose; only return normalized content.

OUTPUT RULES (very important):
- Return ONLY a single JSON object with any subset of these keys: ["num","den","A","B","C","D","K","P"].
- Vectors must be 1D lists: e.g., [1, 0.5, -2].
- Matrices must be 2D lists: e.g., [[1,0],[0,1]].
- If the input had spaces instead of commas, convert them to commas in the output.
- If the input used synonyms ("poles", "pole"), map to "P".
- No comments, no code fences, no extra text—just JSON.

Examples:
Input:  num = [1 0 3],  den=(1 2 1)
Output: {"num":[1,0,3],"den":[1,2,1]}

Input:  A=[1 0 1; 0 1 0; -2 0 1], B=(1 0 0)^T, C=[0 1 0], poles: {-1 -2 -3}
Output: {"A":[[1,0,1],[0,1,0],[-2,0,1]],"B":[[1],[0],[0]],"C":[0,1,0],"P":[-1,-2,-3]}

Here is the input string: {user_input}
"""

# Accept [] () {} and '=' or ':'
_PAIR_RE = re.compile(
    r"\b(A|B|C|D|num|den|P|poles|K)\s*(?:=|:)\s*(\[[^\]]+\]|\([^\)]+\)|\{[^\}]+\})",
    re.I
)

def _llm_normalize_params(query: str) -> Dict[str, object]:
    try:
        # pre-normalize before sending to LLM—helps it output clean JSON
        clean_in = _pre_normalize_numeric_blocks(query)
        prompt = _ORDER_PROMPT_TMPL.format(user_input=clean_in)
        raw = llm.invoke(prompt, temperature=0).content.strip()
        norm: Dict[str, object] = {}
        for key, val in _PAIR_RE.findall(raw):
            k = key.upper() if key.lower() in ("a","b","c","d","k","p") else key.lower()
            if k == "poles":
                k = "P"
            try:
                norm[k] = _safe_eval_list(val)
            except Exception:
                pass
        return norm
    except Exception:
        return {}

# ─────────────────────────────────────────────────────────────────────────────
# Objective detection
# ─────────────────────────────────────────────────────────────────────────────
OBJ_MAP = {
    "step response":"step_response", "impulse response":"impulse_response",
    "bode plot":"bode", "nyquist plot":"nyquist", "gain margin":"margin",
    "phase margin":"margin", "poles":"poles", "zeros":"zeros",
    "pole-zero map":"pzmap", "root locus":"root_locus", "dc gain":"dcgain",
    "damping ratio":"damp", "transfer function":"tf", "state space":"ss",
    "lqr":"lqr", "acker":"acker", "ackerman":"acker", "place":"place",
    "phase":"phase_plane_plot", "initial response":"initial_response",
    "controller":"acker", "pole placement":"place", "desired poles":"acker",
    # NEW frequency response aliases
    "frequency response":"frequency_response", "freq response":"frequency_response", "evalfr":"frequency_response"
}

def _determine_objective(query: str) -> str:
    ql = query.lower()
    # explicit detection for frequency response
    if re.search(r"\bfreq(uency)?\s*response\b", ql): return "frequency_response"
    if re.search(r"\b(place|pole\s*placement)\b", ql): return "place"
    if re.search(r"\b(acker|ackerman)\b", ql): return "acker"
    for k,v in OBJ_MAP.items():
        if k in ql: return v
    prompt = """Classify to ONE of:
["step response","impulse response","bode plot","nyquist plot","gain margin","phase margin","poles","zeros","pole-zero map","root locus","dc gain","damping ratio","transfer function","state space","lqr","acker","place","phase","initial response","controller","frequency response"]
Return ONLY JSON: {"objective":"<one>"} User: """ + query
    try:
        raw = llm.invoke(prompt, temperature=0).content.strip()
        import json
        obj = json.loads(raw).get("objective","").lower()
        return OBJ_MAP.get(obj,"unknown")
    except Exception: return "unknown"

# ─────────────────────────────────────────────────────────────────────────────
# Planning rules (GENERAL)
# ─────────────────────────────────────────────────────────────────────────────
def _is_controller_design(obj: str, params: Dict[str, object]) -> bool:
    if obj in ("acker","place","lqr"): return True
    has_ctrl_word = any(k in getattr(var, "quer","").lower() for k in CTRL_KEYWORDS)
    return has_ctrl_word or ("P" in params) or ("K" in params)

def _merge_missing(dst: Dict[str, object], src: Dict[str, object]) -> Dict[str, object]:
    for k,v in src.items():
        if k not in dst and v is not None: dst[k] = v
    return dst

def _order_tools(system_type: str, objective: str, params: Dict[str, object]) -> List[str]:
    """
    General planner:
    - Merge LLM-normalized params (if available)
    - Re-detect system type
    - Minimal conversions (TF<->SS) only when needed
    - Build a deduplicated, ordered tool pipeline for controller design + analysis
    """
    seq: List[str] = []
    sys_type = system_type or "UNKNOWN"

    # 0) Try to enrich params via LLM-normalization (non-fatal)
    try:
        q = getattr(var, "quer", "")
        if q:
            norm = _llm_normalize_params(q)
            if norm:
                _merge_missing(params, norm)
                if sys_type == "UNKNOWN":
                    if "A" in params and "B" in params:
                        sys_type = "SS"
                    elif "num" in params and "den" in params:
                        sys_type = "TF"
    except Exception:
        pass

    # --- helpers -------------------------------------------------------------
    def add(*tools: str) -> None:
        for t in tools:
            if t and t not in seq:
                seq.append(t)

    def requires_tf(obj: str) -> bool:
        return obj in ("bode", "nyquist", "root_locus", "margin", "dcgain", "frequency_response")

    def ensure_ss() -> str:
        nonlocal sys_type
        if sys_type == "SS":
            add("control.ss")
        elif sys_type == "TF":
            add("control.tf", "control.tf2ss")
        else:
            add("control.tf", "control.tf2ss")
        sys_type = "SS"
        return sys_type

    def ensure_tf() -> str:
        nonlocal sys_type
        if sys_type == "TF":
            add("control.tf")
        elif sys_type == "SS":
            add("control.ss2tf")
        else:
            add("control.tf")
        sys_type = "TF"
        return sys_type
    # ------------------------------------------------------------------------

    # 1) Controller-design pipeline first (keeps room for post-analysis)
    if _is_controller_design(objective, params):
        if "K" in params:
            # Applying a given K requires state-space
            ensure_ss()
            # Downstream should form A_cl = A - B @ K if needed
        elif objective == "lqr":
            if sys_type == "TF":
                add("control.tf", "control.tf2ss")
                sys_type = "SS"
            elif sys_type == "UNKNOWN":
                add("control.tf", "control.tf2ss")
                sys_type = "SS"
            else:
                add("control.ss")
            add("control.lqr")
        else:
            # Pole placement (acker/place)
            algo = "control.place" if objective == "place" else "control.acker"
            if sys_type == "TF":
                add("control.tf", "control.tf2ss")
                sys_type = "SS"
            elif sys_type == "UNKNOWN":
                add("control.tf", "control.tf2ss")
                sys_type = "SS"
            else:
                add("control.ss")
            add(algo)

    # 2) Ensure a base system is loaded if nothing added yet
    if not seq:
        if sys_type == "TF":
            add("control.tf")
        elif sys_type == "SS":
            add("control.ss")
        else:
            return ["Unable to determine system type -> LLM must determine system type!!"]

    # 3) Append action tools based on objective
    analysis_tools = {
        # System creation & conversion
        "tf":           "control.tf",        # transfer-function constructor
        "ss":           "control.ss",        # state-space constructor
        "tf2ss":        "control.tf2ss",     # convert tf -> ss
        "ss2tf":        "control.ss2tf",     # convert ss -> tf

        # Time-domain analysis
        "step_response":    "control.step_response",
        "impulse_response": "control.impulse_response",
        "initial_response": "control.initial_response",

        # Frequency-domain analysis
        "nyquist":           "control.nyquist",
        "margin":            "control.margin",
        "frequency_response":"control.frequency_response",
        "bode":              "control.bode",

        # Stability & poles/zeros
        "poles":       "control.poles",
        "zeros":       "control.zeros",
        "pzmap":       "control.pzmap",
        "damp":        "control.damp",
        "root_locus":  "control.root_locus",

        # Control design
        "lqr":         "control.lqr",
        "dlqr":        "control.dlqr",
        "acker":       "control.acker",
        "place":       "control.place",
        "place_varga": "control.place_varga",
        "lqe":         "control.lqe",
        "dlqe":        "control.dlqe",
        "h2syn":       "control.h2syn",
        "hinfsyn":     "control.hinfsyn",

        # Utilities
        "dcgain":      "control.dcgain",
        "evalfr":      "control.evalfr",
        "ctrb":        "control.ctrb",
        "obsv":        "control.obsv",
        "lyap":        "control.lyap",
        "dlyap":       "control.dlyap",
    }
    # Certain analyses prefer/require TF
    if requires_tf(objective) and sys_type == "SS":
        add("control.ss2tf")
        sys_type = "TF"

    # Append objective tool if known
    if objective in analysis_tools:
        add(analysis_tools[objective])

    return seq

# ─────────────────────────────────────────────────────────────────────────────
# Pydantic input
# ─────────────────────────────────────────────────────────────────────────────
class PlannerInput(BaseModel):
    query: str = Field(..., description="User query describing the control system task")

# ─────────────────────────────────────────────────────────────────────────────
# Planner Tool
# ─────────────────────────────────────────────────────────────────────────────
class PlannerTool(BaseTool):
    name: str = "planner_tool"
    description: str = ("Identifies system type (TF or SS), detects controller-design intent, "
                       "and orders control tools dynamically (auto TF→SS for pole placement).")
    args_schema: Type[BaseModel] = PlannerInput
    var.fl = 0

    def _parse_input(self, query: str) -> Dict[str, Union[str, Dict]]:
        params = _extract_params(query)
        sys_type = _detect_system_type(params)
        return {"type": sys_type, "params": params}

    def _determine_objective(self, query: str) -> str:
        return _determine_objective(query)

    def _order_tools(self, system_type: str, objective: str, params: Dict[str, object]) -> List[str]:
        return _order_tools(system_type, objective, params)

    def _run(self, query: str) -> str:
        var.quer = query
        parsed = self._parse_input(query)
        sys_type = parsed["type"]
        params = parsed["params"]
        objective = self._determine_objective(query)
        ordered_tools = self._order_tools(sys_type, objective, params)
        planning_note = " | NOTE: K provided; downstream should use A_cl = A - B @ K before analysis." if "K" in params and sys_type=="SS" else ""
        var.parsed_params = params
        var.parsed_system_type = sys_type
        var.parsed_objective = objective
        return f"System Type: {sys_type}, Objective: {objective}, Ordered Tools: {ordered_tools}{planning_note}"

planner_tool = Tool(
    name="planner_tool",
    description=("Analyzes the user query to determine system type (TF or SS), "
                 "detects controller-design intent (ACKER/PLACE/LQR), "
                 "and dynamically orders the control tools."),
    func=PlannerTool()._run,
)

planner_tools = [planner_tool]

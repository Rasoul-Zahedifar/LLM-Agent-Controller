#backend/parser/_ControllerParser.py
import re
import ast
import os
import sympy as sp
import numpy as np
import config.variables as var
import control  # used to identify control library functions

llm_order  = var.get_llm()
llm_parser = var.get_llm()
llm_ode    = var.get_llm()

# ─────────────────────────────────────────────────────────
# 1) Prompts
# ─────────────────────────────────────────────────────────
prompt_parser = """
Classify the input string into one of two categories. Respond with ONLY the digit 1 or 2 (no quotes, no extra text):
1 → If the input describes a transfer function, a state-space model, or a controller-design spec using 'num/den' or matrices 'A','B','C','D', and possibly 'P' (poles) or 'K'.
2 → If the input describes an ordinary differential equation (ODE) in mathematical form.
Answer format: 1   OR   2
Here is the input string: {input_text}
"""

prompt_order = """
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
Here is the input string: {input_text}
"""

prompt_ode = """
You will be given an input string representing an ordinary differential equation (ODE). Your task is to rewrite it in the standardized format expected by the parser, with these rules:
- Use prime marks (either ' or ") to denote derivatives.
- Each prime corresponds to one derivative with respect to t: y' , y'' , y''' , ...
- Always write variables explicitly as y and u (no extra notation).
- Keep the equation in the form: <expression in y and its derivatives> = <expression in u and its derivatives>.
- Do not add any explanation, only output the standardized equation.
Here is the input string: {input_text}
"""

# ─────────────────────────────────────────────────────────
# 2) Core
# ─────────────────────────────────────────────────────────

ALLOWED_KEYS = ("num","den","A","B","C","D","P","poles","K")

def _write_debug(path, content):
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(str(content))
    except Exception:
        pass

def _normalize_key_aliases(d: dict):
    # poles → P
    if "poles" in d and "P" not in d:
        d["P"] = d["poles"]
        del d["poles"]
    return d

def _balanced_block(s: str, start_idx: int) -> (str, int):
    open_to_close = {'[':']','{':'}','(':')'}
    stack = [s[start_idx]]
    k = start_idx + 1
    n = len(s)
    while k < n and stack:
        ch = s[k]
        if ch in open_to_close:
            stack.append(ch)
        elif ch in (']','}',')'):
            if open_to_close[stack[-1]] == ch:
                stack.pop()
        k += 1
    return s[start_idx:k], k

def parse_input_string(user_text: str) -> dict:
    """
    1) با LLM استانداردسازی می‌کند (num/den/A/B/C/D/P/K)
    2) خروجی را با regex ساده استخراج و literal_eval می‌کند.
    """
    llm_out = llm_order.invoke(prompt_order.format(input_text=user_text)).content
    _write_debug("Output_dir/parse_input.txt", llm_out)

    s = llm_out.replace("Action Input: ", "")
    s = re.sub(r"\s+(و|and)\s+", ", ", s)  # "and/و" → comma
    s = s.replace("،", ",").strip()

    results = {}
    key_pat = re.compile(r'\b(' + '|'.join(ALLOWED_KEYS) + r')\b\s*=\s*')
    i, n = 0, len(s)
    while i < n:
        m = key_pat.search(s, i)
        if not m:
            break
        key = m.group(1)
        j = m.end()

        # value: bracketed block OR until next comma
        if j < n and s[j] in '[{(':
            val_str, k = _balanced_block(s, j)
            i = k
        else:
            k = j
            while k < n and s[k] != ',':
                k += 1
            val_str = s[j:k].strip()
            i = k + 1 if k < n else k

        try:
            val = ast.literal_eval(val_str)
        except Exception:
            val = val_str

        if isinstance(val, tuple) and len(val) == 1:
            val = val[0]

        results[key] = val

    return _normalize_key_aliases(results)

def ode_string_to_transfer(user_text: str) -> dict:
    """
    ODE (prime-notation) → TF coefficients (num/den) در متغیر s.
    """
    ode_std = llm_ode.invoke(prompt_ode.format(input_text=user_text)).content
    t = sp.symbols('t', real=True)
    s = sp.symbols('s', complex=True)
    Y, U = sp.symbols('Y U')
    y = sp.Function('y')(t)
    u = sp.Function('u')(t)

    def _to_eq(txt):
        lhs_str, rhs_str = (txt.split('=', 1) + ['0'])[:2] if '=' in txt else (txt, '0')
        local_dict = {'t': t, 'y': sp.Function('y'), 'u': sp.Function('u'), 'Derivative': sp.Derivative}
        lhs = sp.sympify(lhs_str, locals=local_dict)
        rhs = sp.sympify(rhs_str, locals=local_dict)
        return sp.Eq(lhs, rhs)

    def _prime_to_diff(txt):
        txt = re.sub(r'\by\b(?!\()', 'y(t)', txt)
        txt = re.sub(r'\bu\b(?!\()', 'u(t)', txt)

        def repl(varname):
            def _r(m):
                marks = m.group(1)
                n = len(marks)
                return f"Derivative({varname}(t), (t, {n}))"
            return _r

        txt = re.sub(r"y\(t\)(['\"]+)", repl('y'), txt)
        txt = re.sub(r"u\(t\)(['\"]+)", repl('u'), txt)
        txt = re.sub(r"y\(t\)\^\((\d+)\)", r"Derivative(y(t), (t, \1))", txt)
        txt = re.sub(r"u\(t\)\^\((\d+)\)", r"Derivative(u(t), (t, \1))", txt)
        return txt

    parsed = _prime_to_diff(ode_std)
    eq = _to_eq(parsed)

    def _laplace_replace(expr):
        for der in sorted(expr.atoms(sp.Derivative), key=lambda d: len(d.variables), reverse=True):
            base = der.expr
            if base == y or base == u:
                n = len(der.variables)
                expr = expr.xreplace({der: (s**n) * (Y if base == y else U)})
        expr = expr.xreplace({y: Y, u: U})
        return expr

    lhs_s = _laplace_replace(eq.lhs)
    rhs_s = _laplace_replace(eq.rhs)
    tf_expr = sp.simplify(sp.solve(sp.Eq(lhs_s, rhs_s), Y)[0] / U)

    num, den = sp.fraction(sp.together(tf_expr))
    num_poly = sp.Poly(num, s)
    den_poly = sp.Poly(den, s)

    num_coeffs = [float(c) for c in num_poly.all_coeffs()]
    den_coeffs = [float(c) for c in den_poly.all_coeffs()]

    # sanity checks
    if not den_coeffs or not np.isfinite(den_coeffs[0]):
        raise ValueError("Ill-posed denominator in ODE→TF.")
    if any((not np.isfinite(x)) for x in num_coeffs + den_coeffs):
        raise ValueError("Non-finite coefficient in ODE→TF.")

    return {"num": num_coeffs, "den": den_coeffs}

def build_positional_args(args: dict):
    """
    تعیین ترتیب آرگومان‌ها برای ابزارها (سازگار با Planner جدید):
      TF: [num, den]
      SS: [A, B, C, D]
      SS + P: [A, B, P] (acker/place)
      TF + P: [num, den, P] (Planner: tf→ss سپس acker/place)
      SS + K: [A, B, K] (بستن حلقه downstream)
      AB-only: [A, B] (طراحی ولی P/K هنوز نیامده)
    """
    args = _normalize_key_aliases(dict(args))

    if "num" in args and "den" in args and "P" not in args and "K" not in args:
        return [args["num"], args["den"]]

    if all(k in args for k in ("A","B","C","D")) and "P" not in args and "K" not in args:
        return [args["A"], args["B"], args["C"], args["D"]]

    if all(k in args for k in ("A","B","P")) and "K" not in args:
        return [args["A"], args["B"], args["P"]]

    if all(k in args for k in ("num","den","P")) and "K" not in args:
        return [args["num"], args["den"], args["P"]]

    if all(k in args for k in ("A","B","K")):
        return [args["A"], args["B"], args["K"]]

    if all(k in args for k in ("A","B")) and "P" not in args and "K" not in args:
        return [args["A"], args["B"]]

    key_order = ["A","B","C","D","num","den","P","K"]
    return [args[k] for k in key_order if k in args]

# ─────────────────────────────────────────────────────────
# New: identify functions that expect a single system object
# ─────────────────────────────────────────────────────────
SINGLE_SYSTEM_OBJECT_FUNCS = {
    control.step_response,
    control.impulse_response,
    control.initial_response,
    control.forced_response,
    control.bode,
    control.nyquist,
    control.freqresp,
    control.poles,
    control.zeros,
    control.pzmap,
    control.damp,
    control.rlocus,
    control.dcgain,
    control.evalfr,
    control.ctrb,
    control.obsv,
    control.lyap,
    control.dlyap,
}

# Ensure compatibility across control versions (drop None or missing attrs)
SINGLE_SYSTEM_OBJECT_FUNCS = {f for f in SINGLE_SYSTEM_OBJECT_FUNCS if f is not None}

def parse_and_execute(tool, input_string: str):
    """
    Parses user input and executes the provided tool with proper positional args.

    Important rules:
    - Creator functions like control.tf(num, den) and control.ss(A,B,C,D) expect separate arguments.
    - Analysis functions (listed in SINGLE_SYSTEM_OBJECT_FUNCS) expect a single system object
      (TransferFunction or StateSpace). This parser will NOT implicitly convert [num,den] → tf(...) here.
      Instead:
        * If the analysis-tool is called and positional_args length == 1, pass that single arg.
        * Otherwise, expand args normally (so creators and design functions receive separate args).
    """
    parser_num = llm_parser.invoke(prompt_parser.format(input_text=input_string)).content

    if var.parser_flag == 0:
        var.parser_flag = 1
        while True:
            if "1" in parser_num:
                args = parse_input_string(input_string)
                break
            elif "2" in parser_num:
                args = ode_string_to_transfer(input_string)
                break
            else:
                parser_num = llm_parser.invoke(prompt_parser.format(input_text=input_string)).content

        _write_debug("Output_dir/llm_out.txt",
                     "\n".join([f"{k}: {v} (type: {type(v).__name__})" for k,v in args.items()]))

        positional_args = build_positional_args(args)
        print(f"Raw positional arguments (before wrap-check): {positional_args}")

        # If the target tool is an analysis function that expects a single system object,
        # only pass a single argument when we actually have exactly one positional arg.
        # This avoids packing `[num, den]` into a single argument for control.tf.
        if tool in SINGLE_SYSTEM_OBJECT_FUNCS and len(positional_args) == 1:
            print("Calling single-system-object function with one argument.")
            return tool(positional_args[0])
        else:
            # Default: expand args normally (creators like control.tf/ss, or design fns)
            print("Calling tool with expanded positional args.")
            return tool(*positional_args)
    else:
        positional_args = var.result_store[0]
        if isinstance(positional_args, (list, tuple)):
            # If tool expects a single-system object and we have exactly one arg, pass it
            if tool in SINGLE_SYSTEM_OBJECT_FUNCS and len(positional_args) == 1:
                return tool(positional_args[0])
            return tool(*positional_args)
        else:
            return tool(positional_args)

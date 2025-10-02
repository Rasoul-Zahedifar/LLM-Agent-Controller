import ast
import config.variables as var
import re
import os
import sympy as sp
import control as ctrl

llm_order = var.get_llm()
llm_parser = var.get_llm()
llm_ode = var.get_llm()

prompt_parser = """
Classify the input string into one of two categories. Respond with ONLY the digit 1 or 2 (no quotes, no extra text):
1 → If the input describes a transfer function, state-space model, or system using 'num' and 'den' or matrices 'A', 'B', 'C', 'D'.
2 → If the input describes an ordinary differential equation (ODE) in mathematical form.
Answer format: 1   OR   2
Here is the input string: {}
"""

prompt_order = """
You are given an input string that may describe a system as either a transfer function or a state-space representation.
Your task:
- If it is a transfer function, extract numerator and denominator coefficients.
- If it is a state-space model, extract the A, B, C, D matrices.
Output rules:
- Transfer function → num=[..., ...], den=[..., ...]
- State-space → A=[...], B=[...], C=[...], D=[...]
Important:
- Do NOT add quotes, explanations, or extra text.
- Return ONLY the standardized format exactly as shown above.
Here is the input string: {}
"""

prompt_ode = """
You will be given an input string representing an ordinary differential equation (ODE). Your task is to rewrite it in the **standardized format** expected by the parser, with these rules:
- Use prime marks (either ' or ") to denote derivatives.
- Each prime corresponds to one derivative with respect to t:
    y'   → first derivative of y(t)
    y''  → second derivative of y(t)
    y''' → third derivative of y(t), etc.
- Always write variables explicitly as y and u (no extra notation).
- Keep the equation in the form: <expression in y and its derivatives> = <expression in u and its derivatives>.
- Do not add any explanation, only output the standardized equation.
Here is the input string: {}
"""

def parse_and_execute(tool, input_string):
    """
    Parses input for a tool and executes it, focusing only on positional arguments.

    Args:
        tool (function or callable): The tool function to be executed.
        input_string (str): The input string to parse, formatted as "arg1=value1, arg2=value2".

    Returns:
        The result of the tool execution.
    """

    # def parse_input_string(input_string: str):
    #     input_string = input_string.replace("Action Input: ", "")

    #     # 🔧 نرمال‌سازی جداکننده‌ها
    #     input_string = re.sub(r"\s+(و|and)\s+", ", ", input_string)  # " و " یا " and " → ", "
    #     input_string = input_string.replace("،", ",")                # کامای فارسی → انگلیسی

    #     parsed_dict = {}
    #     stack = []
    #     current_key = None
    #     current_value = ""
    #     i = 0

    #     while i < len(input_string):
    #         char = input_string[i]

    #         if char in (":", "=") and not stack and current_key is None:
    #             current_key = current_value.strip()
    #             current_value = ""
    #         elif char == "," and not stack:
    #             if current_key is not None:
    #                 parsed_dict[current_key] = ast.literal_eval(current_value.strip())
    #                 current_key = None
    #             current_value = ""
    #         else:
    #             current_value += char
    #             if char in "[{(":
    #                 stack.append(char)
    #             elif char in "]})" and stack:
    #                 stack.pop()
    #         i += 1

    #     if current_key is not None and current_value.strip():
    #         parsed_dict[current_key] = ast.literal_eval(current_value.strip())

    #     return parsed_dict

    # def parse_input_string(input_string: str):
        
    #     input_string = llm_order.invoke(prompt_order.format(input_string)).content
    #     with open(f"Output_dir/parse_input.txt", "w") as llm_out:
    #         llm_out.write(str(input_string))
    #     input_string = input_string.replace("Action Input: ", "")
        
    #     # 🔧 Normalize separators
    #     input_string = re.sub(r"\s+(و|and)\s+", ", ", input_string)  # " و " or " and " → ", "
    #     input_string = input_string.replace("،", ",")               # Persian comma → English comma

    #     parsed_dict = {}
    #     stack = []
    #     current_key = None
    #     current_value = ""
    #     i = 0

    #     while i < len(input_string):
    #         char = input_string[i]

    #         if char in (":", "=") and not stack and current_key is None:
    #             # When we find a colon or equals sign, capture the key
    #             current_key = current_value.strip()
    #             current_value = ""
    #         elif char == "," and not stack:
    #             # On encountering a comma (outside nested structures), finalize the current entry
    #             if current_key is not None:
    #                 # try:
    #                 parsed_dict[current_key] = ast.literal_eval(current_value.strip())  # Evaluate to proper type (list, int, etc.)
    #                 # except (ValueError, SyntaxError) as e:
    #                 #     print(f"Error parsing value for key '{current_key}': {e}")
    #                 current_key = None
    #             current_value = ""
    #         else:
    #             # Add current character to the value being built
    #             current_value += char
    #             if char in "[{(":
    #                 # Handle opening of nested structures (lists, dictionaries, tuples)
    #                 stack.append(char)
    #             elif char in "]})" and stack:
    #                 # Handle closing of nested structures
    #                 stack.pop()
            
    #         i += 1

    #     # If the input ends without a comma and the key-value pair is still there, save it
    #     if current_key is not None and current_value.strip():
    #         try:
    #             parsed_dict[current_key] = ast.literal_eval(current_value.strip())
    #         except (ValueError, SyntaxError) as e:
    #             print(f"Error parsing value for key '{current_key}': {e}")

    #     return parsed_dict


    ALLOWED_KEYS = ("num","den","A","B","C","D")

    def parse_input_string(input_string: str):
        
        input_string = llm_order.invoke(prompt_order.format(input_string)).content
        with open(f"Output_dir/parse_input.txt", "w") as llm_out:
            llm_out.write(str(input_string))

        # Normalize a bit (optional)
        s = input_string.replace("Action Input: ", "")
        s = re.sub(r"\s+(و|and)\s+", ", ", s)  # "and"/"و" → comma
        s = s.replace("،", ",")                # Persian comma → English comma
        s = s.strip()

        results = {}
        # Only match allowed keys followed by '='
        key_pat = re.compile(r'\b(' + '|'.join(ALLOWED_KEYS) + r')\b\s*=\s*')

        i, n = 0, len(s)
        while i < n:
            m = key_pat.search(s, i)
            if not m:
                break
            key = m.group(1)
            j = m.end()  # start of value

            # Capture value: either a balanced bracketed block or until next comma
            if j < n and s[j] in '[{(':
                open_to_close = {'[':']','{':'}','(':')'}
                stack = [s[j]]
                k = j + 1
                while k < n and stack:
                    ch = s[k]
                    if ch in open_to_close:
                        stack.append(ch)
                    elif ch in (']','}',')'):
                        if open_to_close[stack[-1]] == ch:
                            stack.pop()
                    k += 1
                val_str = s[j:k]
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

            # Unwrap singleton tuples like ([...],) -> [...]
            if isinstance(val, tuple) and len(val) == 1:
                val = val[0]

            results[key] = val

        return results


    def ode_string_to_transfer(input_string):
        """
        Parse a user-given ODE (as a string) into the transfer function coefficients.
        Assumes zero initial conditions.
        Supports prime notation using either single (') or double (") quotes,
        including mixed sequences like y"'. The number of quote characters equals
        the derivative order.
        Returns:
            {"num": [..], "den": [..]} with coefficients in descending powers of s.
        """

        # --- Symbols & functions ---
        input_string = llm_ode.invoke(prompt_ode.format(input_string)).content
        t = sp.symbols('t', real=True)
        s = sp.symbols('s', complex=True)
        Y, U = sp.symbols('Y U')  # Laplace-domain symbols for y(t), u(t)
        y = sp.Function('y')(t)
        u = sp.Function('u')(t)

        def _to_eq(s_):
            """Turn a string into a SymPy Eq."""
            if '=' in s_:
                lhs_str, rhs_str = s_.split('=', 1)
            else:
                lhs_str, rhs_str = s_, '0'

            local_dict = {
                't': t,
                'y': sp.Function('y'),
                'u': sp.Function('u'),
                'Derivative': sp.Derivative
            }

            lhs = sp.sympify(lhs_str, locals=local_dict)
            rhs = sp.sympify(rhs_str, locals=local_dict)
            return sp.Eq(lhs, rhs)

        def _prime_to_diff(s_):
            """Convert prime notation like y'' or y"" or y"'
            into Derivative(...). Handles mixed ' and ".
            """
            # Ensure y(t) and u(t) presence for prime forms
            s_ = re.sub(r'\by\b(?!\()', 'y(t)', s_)
            s_ = re.sub(r'\bu\b(?!\()', 'u(t)', s_)

            def repl_var_primes(match, varname):
                marks = match.group(1)  # sequence of ' and/or "
                n = len(marks)
                return f"Derivative({varname}(t), (t, {n}))"

            # Any number and any mix of ' or " after y(t) / u(t)
            s_ = re.sub(r"y\(t\)(['\"]+)", lambda m: repl_var_primes(m, 'y'), s_)
            s_ = re.sub(r"u\(t\)(['\"]+)", lambda m: repl_var_primes(m, 'u'), s_)

            # Support explicit order notation y(t)^(n)
            s_ = re.sub(r"y\(t\)\^\((\d+)\)", r"Derivative(y(t), (t, \1))", s_)
            s_ = re.sub(r"u\(t\)\^\((\d+)\)", r"Derivative(u(t), (t, \1))", s_)

            return s_

        def _laplace_replace(expr):
            """Replace derivatives of y,u with s^n * Y,U."""
            for der in sorted(expr.atoms(sp.Derivative), key=lambda d: len(d.variables), reverse=True):
                base = der.expr
                if base == y or base == u:
                    n = len(der.variables)
                    repl = (s**n) * (Y if base == y else U)
                    expr = expr.xreplace({der: repl})
            expr = expr.xreplace({y: Y, u: U})
            return expr

        parsed = _prime_to_diff(input_string)
        eq = _to_eq(parsed)
        lhs_s = _laplace_replace(eq.lhs)
        rhs_s = _laplace_replace(eq.rhs)

        eq_s = sp.Eq(lhs_s, rhs_s)
        Y_expr = sp.solve(eq_s, Y)[0]
        tf_expr = sp.simplify(Y_expr / U)

        num, den = sp.fraction(sp.together(tf_expr))
        num_poly = sp.Poly(num, s)
        den_poly = sp.Poly(den, s)

        num_coeffs = [float(c) for c in num_poly.all_coeffs()]
        den_coeffs = [float(c) for c in den_poly.all_coeffs()]

        return {"num": num_coeffs, "den": den_coeffs}

    parser_num = llm_parser.invoke(prompt_parser.format(input_string)).content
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
                parser_num = llm_parser.invoke(prompt_parser.format(input_string)).content
        
        with open(f"Output_dir/llm_out.txt", "w") as llm_out:
            for key, value in args.items():
                llm_out.write(f"{key}: {value} (type: {type(value).__name__})"+"\n")

        # Directly pass the parsed arguments as positional arguments
        positional_args = list(args.values())

        # Debug: Print final arguments before execution
        print(f"Positional arguments: {positional_args}")

        # Call the tool with parsed positional arguments
        return tool(*positional_args)

    else:
        positional_args = var.result_store[0]
        return tool(var.result_store[0])
# import ast
# import config.variables as var

# # global input_parser, action_input_parser, action_parser
# # input_parser = " "
# # action_parser = " "

# # global result_store, result_store2, flag
# # result_store = []
# # result_store2 = []
# # flag = 0

# # global index_image
# # index_image = 1

# def parse_and_execute(tool, input_string):
#     """
#     Parses input for a tool and executes it, focusing only on positional arguments.

#     Args:
#         tool (function or callable): The tool function to be executed.
#         input_string (str): The input string to parse, formatted as "arg1=value1, arg2=value2".

#     Returns:
#         The result of the tool execution.
#     """

#     # global flag, result_store, input_parser, action_parser

#     # Debug: Print the tool being executed
#     print(f"\nExecuting tool: {tool.__name__ if hasattr(tool, '__name__') else str(tool)}")
#     print('The input string is: ', input_string)
#     print('The type of input string is: ', type(input_string))
#     literal_types = (int, float, str, bool, list, tuple, dict, set, type(None))

#     var.action_parser = f"Executing tool: {tool.__name__ if hasattr(tool, '__name__') else str(tool)}"
#     var.input_parser = f"The input string is: {input_string}"

#     def parse_input_string(input_string):
#         """
#         Parse input string formatted as "key=value" pairs into a dictionary.
#         """

#         input_string = input_string.replace("Action Input: ", "")

#     # Initialize variables
#         parsed_dict = {}
#         stack = []  # Stack to track nested structures
#         current_key = None
#         current_value = ""
#         i = 0

#         while i < len(input_string):
#             char = input_string[i]

#             if char == "=" and not stack:  # Start of a value (if not inside nested structures)
#                 current_key = current_value.strip()
#                 current_value = ""
#             elif char == "," and not stack:  # End of a key-value pair (if not inside nested structures)
#                 # Parse the current key-value pair
#                 parsed_dict[current_key] = ast.literal_eval(current_value.strip())
#                 current_key = None
#                 current_value = ""
#             else:
#                 current_value += char

#                 # Update the stack for nested structures
#                 if char in "[{(":
#                     stack.append(char)
#                 elif char in "]})":
#                     stack.pop()

#             i += 1

#         # Add the last key-value pair
#         if current_key:
#             parsed_dict[current_key] = ast.literal_eval(current_value.strip())
#         return parsed_dict

#     # import ast

#     # def parse_input_string(input_string, default_keys=("num", "den")):
#     #     """
#     #     Parses:
#     #     - Named key-value pairs: 'num = [1], den = [2]'
#     #     - Tuple-style: '([1], [2])'
#     #     - Bare values: '[1], [2]' (interpreted as tuple)
#     #     Returns a dictionary.
#     #     """
#     #     input_string = input_string.replace("Action Input: ", "").strip()

#     #     def is_key_value_format(s):
#     #         return "=" in s

#     #     def parse_as_tuple(s):
#     #         try:
#     #             # Add parentheses if not present
#     #             if not s.strip().startswith("("):
#     #                 s = f"({s})"
#     #             values = ast.literal_eval(s)
#     #             if not isinstance(values, tuple):
#     #                 raise ValueError("Expected tuple-style input.")
#     #             if len(values) > len(default_keys):
#     #                 raise ValueError("Too many values for default keys.")
#     #             return dict(zip(default_keys, values))
#     #         except Exception as e:
#     #             raise ValueError(f"Invalid tuple-style input: {e}")

#     #     # Try to detect format and parse accordingly
#     #     if not is_key_value_format(input_string):
#     #         return parse_as_tuple(input_string)

#     #     # Fallback to key-value parser
#     #     parsed_dict = {}
#     #     stack = []
#     #     current_key = None
#     #     current_value = ""
#     #     i = 0

#     #     while i < len(input_string):
#     #         char = input_string[i]

#     #         if char == "=" and not stack and current_key is None:
#     #             current_key = current_value.strip()
#     #             current_value = ""
#     #         elif char == "," and not stack and current_key is not None:
#     #             parsed_dict[current_key] = ast.literal_eval(current_value.strip())
#     #             current_key = None
#     #             current_value = ""
#     #         else:
#     #             current_value += char
#     #             if char in "[{(":
#     #                 stack.append(char)
#     #             elif char in "]})" and stack:
#     #                 stack.pop()

#     #         i += 1

#     #     if current_key and current_value.strip():
#     #         parsed_dict[current_key] = ast.literal_eval(current_value.strip())

#         # return parsed_dict

# # ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff
#     # import ast

#     # def parse_input_string(input_string, default_keys=("num", "den")):
#     #     """
#     #     Parses:
#     #     - Named key-value pairs: 'num = [1], den = [2]'
#     #     - Tuple-style: '([1], [2])'
#     #     - Bare values: '[1], [2]' (interpreted as tuple)
#     #     - State-space tuple: '([[0, 1], [-2, -3]], [[0], [1]], [[1, 0]], [[0]])' -> A, B, C, D
#     #     Returns a dictionary.
#     #     """
#     #     input_string = input_string.replace("Action Input: ", "").strip()

#     #     def is_key_value_format(s):
#     #         return "=" in s

#     #     def parse_as_tuple(s):
#     #         try:
#     #             if not s.strip().startswith("("):
#     #                 s = f"({s})"
#     #             values = ast.literal_eval(s)
#     #             if not isinstance(values, tuple):
#     #                 raise ValueError("Expected tuple-style input.")

#     #             # Detect 4-tuple for state-space (A, B, C, D)
#     #             if len(values) == 4:
#     #                 return dict(zip(("A", "B", "C", "D"), values))
#     #             elif len(values) == 2:
#     #                 return dict(zip(default_keys, values))
#     #             else:
#     #                 raise ValueError("Tuple input must have 2 or 4 elements.")
#     #         except Exception as e:
#     #             raise ValueError(f"Invalid tuple-style input: {e}")

#     #     if not is_key_value_format(input_string):
#     #         return parse_as_tuple(input_string)

#     #     # Fallback to key-value parser
#     #     parsed_dict = {}
#     #     stack = []
#     #     current_key = None
#     #     current_value = ""
#     #     i = 0

#     #     while i < len(input_string):
#     #         char = input_string[i]

#     #         if char == "=" and not stack and current_key is None:
#     #             current_key = current_value.strip()
#     #             current_value = ""
#     #         elif char == "," and not stack and current_key is not None:
#     #             parsed_dict[current_key] = ast.literal_eval(current_value.strip())
#     #             current_key = None
#     #             current_value = ""
#     #         else:
#     #             current_value += char
#     #             if char in "[{(":
#     #                 stack.append(char)
#     #             elif char in "]})" and stack:
#     #                 stack.pop()

#     #         i += 1

#     #     if current_key and current_value.strip():
#     #         parsed_dict[current_key] = ast.literal_eval(current_value.strip())

#     #     return parsed_dict



#     if var.flag == 0:
#       var.flag = 1
#       args = parse_input_string(input_string)

#       # Debug: Print parsed arguments and their types
#       print(f"Parsed arguments: {args}")
#       for key, value in args.items():
#           print(f"  {key}: {value} (type: {type(value).__name__})")

#       # Directly pass the parsed arguments as positional arguments
#       positional_args = list(args.values())

#       # Debug: Print final arguments before execution
#       print(f"Positional arguments: {positional_args}")

#       # Call the tool with parsed positional arguments
#       return tool(*positional_args)

#     else:
#       positional_args = var.result_store[0]
#       return tool(var.result_store[0])













import ast
import config.variables as var



def parse_and_execute(tool, input_string):
    """
    Parses input for a tool and executes it, focusing only on positional arguments.

    Args:
        tool (function or callable): The tool function to be executed.
        input_string (str): The input string to parse, formatted as "arg1=value1, arg2=value2".

    Returns:
        The result of the tool execution.
    """

    global flag, result_store, input_parser, action_parser

    # Debug: Print the tool being executed
    print(f"\nExecuting tool: {tool.__name__ if hasattr(tool, '__name__') else str(tool)}")
    print('The input string is: ', input_string)
    print('The type of input string is: ', type(input_string))
    literal_types = (int, float, str, bool, list, tuple, dict, set, type(None))

    action_parser = f"Executing tool: {tool.__name__ if hasattr(tool, '__name__') else str(tool)}"
    input_parser = f"The input string is: {input_string}"

    # def parse_input_string(input_string):
    #     """
    #     Parse input string formatted as "key=value" pairs into a dictionary.
    #     """

    #     input_string = input_string.replace("Action Input: ", "")

    # # Initialize variables
    #     parsed_dict = {}
    #     stack = []  # Stack to track nested structures
    #     current_key = None
    #     current_value = ""
    #     i = 0

    #     while i < len(input_string):
    #         char = input_string[i]

    #         if char in (":", "=") and not stack:  # Start of a value (if not inside nested structures)
    #             current_key = current_value.strip()
    #             current_value = ""
    #         elif char == "," and not stack:  # End of a key-value pair (if not inside nested structures)
    #             # Parse the current key-value pair
    #             parsed_dict[current_key] = ast.literal_eval(current_value.strip())
    #             current_key = None
    #             current_value = ""
    #         else:
    #             current_value += char

    #             # Update the stack for nested structures
    #             if char in "[{(":
    #                 stack.append(char)
    #             elif char in "]})":
    #                 stack.pop()

    #         i += 1

        # # Add the last key-value pair
        # if current_key:
        #     parsed_dict[current_key] = ast.literal_eval(current_value.strip())
        # return parsed_dict


    # import ast

    # def parse_input_string(input_string: str):
    #     """
    #     Parse input string formatted as "key=value" pairs into a dictionary.
    #     Supports nested lists/dicts with commas inside.
    #     """
    #     input_string = input_string.replace("Action Input: ", "")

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
    #             # فقط وقتی که خارج از لیست/دیکشنری باشیم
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

    #     # آخرین جفت key=value
    #     if current_key is not None and current_value.strip():
    #         parsed_dict[current_key] = ast.literal_eval(current_value.strip())

    #     return parsed_dict





















    # import re
    # import ast
    # from typing import Any, Dict, List, Tuple, Optional

    # _NUM_PATTERN = r'[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?'  # 12, .5, 1e-3, -2.0

    # def _normalize_separators(s: str) -> str:
    #     s = s.replace("Action Input: ", "")
    #     # unify connectors to comma (outside brackets we’ll split top-level)
    #     s = re.sub(r'\b(?:and|AND|And|و)\b', ',', s)
    #     s = s.replace('،', ',')
    #     # unify whitespace
    #     s = re.sub(r'\s+', ' ', s)
    #     return s.strip()

    # def _normalize_list_inside_brackets(text: str) -> str:
    #     """
    #     For any [ ... ] region, if items are space-separated (or mixed), normalize to comma-separated.
    #     Works for vectors and matrices (nested lists).
    #     """
    #     def repl(m: re.Match) -> str:
    #         inner = m.group(1)

    #         # first normalize inner nested [ ... ] recursively
    #         inner_norm = inner
    #         # normalize commas spacing
    #         inner_norm = re.sub(r'\s*,\s*', ',', inner_norm.strip())
    #         # replace multiple spaces with single
    #         inner_norm = re.sub(r'\s+', ' ', inner_norm)

    #         # If we detect sublists: split by '][' boundaries safely by inserting a comma if missing
    #         inner_norm = re.sub(r'\]\s*\[', '],[', inner_norm)

    #         # If still no commas between numbers in a flat segment, add them
    #         def fix_segment(seg: str) -> str:
    #             # if it already contains commas or brackets, return
    #             if ',' in seg or '[' in seg or ']' in seg:
    #                 return seg
    #             tokens = seg.strip().split()
    #             if tokens and all(re.fullmatch(_NUM_PATTERN, t) for t in tokens):
    #                 return ','.join(tokens)
    #             return seg

    #         # apply fix to top-level number runs between sublists
    #         parts = re.split(r'(\[[^\[\]]*\])', inner_norm)  # split keep nested simple sublists
    #         parts = [fix_segment(p) for p in parts]
    #         inner_norm = ''.join(parts)

    #         # As a second pass, for simple flat lists like "1 2 3"
    #         if '[' not in inner_norm and ']' not in inner_norm and ',' not in inner_norm:
    #             toks = inner_norm.split()
    #             if toks and all(re.fullmatch(_NUM_PATTERN, t) for t in toks):
    #                 inner_norm = ','.join(toks)

    #         return '[' + inner_norm + ']'

    #     # normalize all bracketed sections (outermost to inner)
    #     # This simple regex targets non-greedy bracket content; good for our inputs.
    #     prev = None
    #     cur = text
    #     # iterate until stable (handles nested brackets progressively)
    #     for _ in range(8):
    #         prev = cur
    #         cur = re.sub(r'\[\s*(.*?)\s*\]', repl, cur)
    #         if cur == prev:
    #             break
    #     return cur

    # def _inject_commas_between_pairs(s: str) -> str:
    #     """
    #     Insert commas between top-level key=value pairs if missing.
    #     E.g., "] B=" or "] den=" or "1 den=" → insert ", ".
    #     Only at top level (not inside brackets).
    #     """
    #     out = []
    #     stack: List[str] = []
    #     for ch in s:
    #         if ch in '[{(':
    #             stack.append(ch)
    #         elif ch in ']})':
    #             if stack:
    #                 stack.pop()
    #         out.append(ch)
    #     s2 = ''.join(out)
    #     s2 = re.sub(
    #         rf'(\]|\)|(?<![\w.]){_NUM_PATTERN})(\s+)(?=([A-Za-z_]\w*)\s*(=|:))',
    #         r'\1, ',
    #         s2
    #     )
    #     return s2

    # def _top_level_split_by_commas(s: str) -> List[str]:
    #     parts, buf, stack = [], [], []
    #     for ch in s:
    #         if ch in '[{(':
    #             stack.append(ch)
    #             buf.append(ch)
    #         elif ch in ']})':
    #             if stack: stack.pop()
    #             buf.append(ch)
    #         elif ch == ',' and not stack:
    #             seg = ''.join(buf).strip()
    #             if seg: parts.append(seg)
    #             buf = []
    #         else:
    #             buf.append(ch)
    #     tail = ''.join(buf).strip()
    #     if tail: parts.append(tail)
    #     return parts

    # def _parse_key_value(item: str) -> Optional[Tuple[str, str]]:
    #     """
    #     Parse "A=[[...]]", "den=[...]", or "C : [[...]]" → (key, value_str).
    #     If no explicit =/: exists, return None (it might be a free-text phrase).
    #     """
    #     stack = []
    #     for i, ch in enumerate(item):
    #         if ch in '[{(':
    #             stack.append(ch)
    #         elif ch in ']})':
    #             if stack: stack.pop()
    #         elif ch in '=:':
    #             if not stack:
    #                 key = item[:i].strip()
    #                 val = item[i+1:].strip()
    #                 if key:
    #                     return key, val
    #     # fallback: "A [[...]]" (space-separated)
    #     m = re.match(r'^([A-Za-z_]\w*)\s+(.+)$', item.strip())
    #     if m:
    #         return m.group(1), m.group(2).strip()
    #     return None

    # def _literal_eval_safely(val_str: str) -> Any:
    #     txt = val_str.strip()
    #     if txt.startswith('[') and txt.endswith(']'):
    #         txt = _normalize_list_inside_brackets(txt)
    #     try:
    #         return ast.literal_eval(txt)
    #     except Exception:
    #         # Try space/ comma split numeric vector inside [...]
    #         if txt.startswith('[') and txt.endswith(']'):
    #             inner = txt[1:-1].strip()
    #             tokens = re.split(r'[,\s]+', inner) if inner else []
    #             if tokens and all(re.fullmatch(_NUM_PATTERN, t) for t in tokens):
    #                 return [float(t) for t in tokens]
    #         return txt  # leave as raw string if not safely literal

    # def _coerce_numeric_list(x: Any) -> List[float]:
    #     if isinstance(x, tuple): x = list(x)
    #     if not isinstance(x, list): raise TypeError("expected a list")
    #     out = []
    #     for i, v in enumerate(x):
    #         if isinstance(v, (int, float)):
    #             out.append(float(v))
    #         elif isinstance(v, str) and re.fullmatch(_NUM_PATTERN, v.strip()):
    #             out.append(float(v))
    #         else:
    #             raise TypeError(f"list[{i}] must be a number, got {v!r}")
    #     if not out: raise ValueError("list cannot be empty")
    #     return out

    # def _coerce_matrix(x: Any) -> List[List[float]]:
    #     # Accept list of lists, tuples, or a flat list treated as 1-row
    #     if isinstance(x, tuple): x = list(x)
    #     if isinstance(x, list) and x and all(isinstance(r, (list, tuple)) for r in x):
    #         rows = []
    #         for r in x:
    #             if isinstance(r, tuple): r = list(r)
    #             rows.append(_coerce_numeric_list(r))
    #         return rows
    #     if isinstance(x, list) and (not x or all(isinstance(v, (int, float, str)) for v in x)):
    #         # treat as 1-row vector
    #         return [_coerce_numeric_list(x)]
    #     raise TypeError("expected a matrix (list of lists)")

    # # -------- Intent detection --------

    # _INTENTS = [
    #     # (intent, regex pattern)
    #     ("place_poles",
    #     re.compile(r'\b(place|assign|place\s+the\s+pol(?:e|es))\b', re.I)),
    #     ("create_state_space",
    #     re.compile(r'\b(create|build|make)\b.*\b(state[-\s]?space|ss)\b', re.I)),
    #     ("plot_nyquist",
    #     re.compile(r'\b(nyquist)\b', re.I)),
    #     ("plot_bode",
    #     re.compile(r'\b(bode)\b', re.I)),
    #     ("plot_step",
    #     re.compile(r'\b(step\s*response|plot\s*step)\b', re.I)),
    #     ("transfer_function",
    #     re.compile(r'\b(transfer\s*function|tf)\b', re.I)),
    # ]

    # def _detect_intent(text: str) -> str:
    #     for name, rx in _INTENTS:
    #         if rx.search(text):
    #             return name
    #     # fallback heuristics
    #     if re.search(r'\bpole[s]?\b', text, re.I):
    #         return "place_poles"
    #     return "unknown"

    # def _extract_poles(text: str) -> Optional[List[float]]:
    #     # capture "... at [ ... ]" or "at poles [ ... ]"
    #     m = re.search(r'\bat\s*(?:poles?)?\s*(\[[^\]]*\])', text, re.I)
    #     if not m: return None
    #     val = _literal_eval_safely(m.group(1))
    #     try:
    #         return _coerce_numeric_list(val)
    #     except Exception:
    #         return None

    # def _extract_method(text: str) -> Optional[str]:
    #     # "... using the place function" or "... using place" or "... via acker"
    #     m = re.search(r'\busing\s+(?:the\s+)?([A-Za-z_]\w*)(?:\s+function)?', text, re.I)
    #     if m:
    #         return m.group(1).lower()
    #     return None

    # def _collect_kv_args(text: str) -> Dict[str, Any]:
    #     """
    #     Collect A,B,C,D,num,den,K,poles,... appearing as key/value anywhere.
    #     """
    #     s = _normalize_separators(text)
    #     s = _inject_commas_between_pairs(s)
    #     # split top-level
    #     items = _top_level_split_by_commas(s)

    #     out: Dict[str, Any] = {}
    #     for it in items:
    #         # only consider likely key-value chunks (heuristic)
    #         if re.search(r'[=:]\s*[\[\(]', it) or re.search(r'\b[A-Za-z_]\w*\s+\[', it):
    #             kv = _parse_key_value(it)
    #             if not kv: continue
    #             key, val = kv
    #             key_l = key.strip().lower()
    #             value = _literal_eval_safely(val)
    #             out[key_l] = value
    #     return out

    # def parse_control_command(text: str) -> Dict[str, Any]:
    #     """
    #     Main entry: returns {'intent': str, 'args': {...}}
    #     Args may include: A,B,C,D (matrices), num, den (lists), poles (list), method (str).
    #     """
    #     if not isinstance(text, str):
    #         raise TypeError("text must be a string")

    #     intent = _detect_intent(text)
    #     method = _extract_method(text)
    #     poles = _extract_poles(text)
    #     kv = _collect_kv_args(text)

    #     # Post-process known keys
    #     args: Dict[str, Any] = {}

    #     for mat_key in ('a', 'b', 'c', 'd'):
    #         if mat_key in kv:
    #             args[mat_key.upper()] = _coerce_matrix(kv[mat_key])

    #     for vec_key in ('num', 'den', 'p', 'poles'):
    #         if vec_key in kv:
    #             try:
    #                 args[vec_key if vec_key in ('num','den') else 'poles'] = _coerce_numeric_list(kv[vec_key])
    #             except Exception as e:
    #                 raise

    #     if poles is not None:
    #         args['poles'] = poles

    #     if method:
    #         args['method'] = method

    #     # minimal validation by intent
    #     if intent == 'place_poles':
    #         if 'A' not in args or 'B' not in args or 'poles' not in args:
    #             # try to be forgiving: sometimes keys are lowercase in kv but not caught
    #             for k in ('a','b'):
    #                 if k in kv and k.upper() not in args:
    #                     args[k.upper()] = _coerce_matrix(kv[k])
    #             if 'p' in kv and 'poles' not in args:
    #                 args['poles'] = _coerce_numeric_list(kv['p'])

    #     if intent == 'create_state_space':
    #         # A,B are required; C,D optional (default sizes up to caller)
    #         pass

    #     if intent in ('plot_nyquist','transfer_function'):
    #         # prefer num/den if present
    #         pass

    #     return {'intent': intent, 'args': args}






















    import ast
    import re

    def parse_input_string(input_string: str):
        input_string = input_string.replace("Action Input: ", "")

        # 🔧 نرمال‌سازی جداکننده‌ها
        input_string = re.sub(r"\s+(و|and)\s+", ", ", input_string)  # " و " یا " and " → ", "
        input_string = input_string.replace("،", ",")                # کامای فارسی → انگلیسی

        parsed_dict = {}
        stack = []
        current_key = None
        current_value = ""
        i = 0

        while i < len(input_string):
            char = input_string[i]

            if char in (":", "=") and not stack and current_key is None:
                current_key = current_value.strip()
                current_value = ""
            elif char == "," and not stack:
                if current_key is not None:
                    parsed_dict[current_key] = ast.literal_eval(current_value.strip())
                    current_key = None
                current_value = ""
            else:
                current_value += char
                if char in "[{(":
                    stack.append(char)
                elif char in "]})" and stack:
                    stack.pop()
            i += 1

        if current_key is not None and current_value.strip():
            parsed_dict[current_key] = ast.literal_eval(current_value.strip())

        return parsed_dict


    if var.flag == 0:
      var.flag = 1
      args = parse_input_string(input_string)

      # Debug: Print parsed arguments and their types
      print(f"Parsed arguments: {args}")
      for key, value in args.items():
          print(f"  {key}: {value} (type: {type(value).__name__})")

      # Directly pass the parsed arguments as positional arguments
      positional_args = list(args.values())

      # Debug: Print final arguments before execution
      print(f"Positional arguments: {positional_args}")

      # Call the tool with parsed positional arguments
      return tool(*positional_args)

    else:
      positional_args = var.result_store[0]
      return tool(var.result_store[0])






# import ast
# import config.variables as var

# def parse_and_execute(tool, input_string):
#     """
#     Parses input for a tool and executes it, focusing only on positional arguments.

#     Args:
#         tool (function or callable): The tool function to be executed.
#         input_string (str): The input string to parse, formatted as "arg1=value1, arg2=value2".

#     Returns:
#         The result of the tool execution.
#     """
#     global flag, result_store, input_parser, action_parser

#     # Debug: Print the tool being executed
#     print(f"\nExecuting tool: {tool.__name__ if hasattr(tool, '__name__') else str(tool)}")
#     print('The input string is: ', input_string)
#     print('The type of input string is: ', type(input_string))

#     action_parser = f"Executing tool: {tool.__name__ if hasattr(tool, '__name__') else str(tool)}"
#     input_parser = f"The input string is: {input_string}"

#     def parse_input_string(input_string):
#         """
#         Parse input string formatted as "key=value" pairs into a dictionary.
#         Handles nested structures and any special characters appropriately.
#         """
#         # Clean up the string and remove any action input references
#         input_string = input_string.replace("Action Input: ", "")

#         # Initialize variables
#         parsed_dict = {}
#         stack = []  # Stack to track nested structures
#         current_key = None
#         current_value = ""
#         i = 0

#         while i < len(input_string):
#             char = input_string[i]

#             if char == "=" and not stack:  # Start of a value (if not inside nested structures)
#                 current_key = current_value.strip()
#                 current_value = ""
#             elif char == "," and not stack:  # End of a key-value pair (if not inside nested structures)
#                 # Parse the current key-value pair
#                 parsed_dict[current_key] = ast.literal_eval(current_value.strip())
#                 current_key = None
#                 current_value = ""
#             else:
#                 current_value += char

#                 # Update the stack for nested structures
#                 if char in "[{(":
#                     stack.append(char)
#                 elif char in "]})":
#                     stack.pop()

#             i += 1

#         # Add the last key-value pair
#         if current_key:
#             parsed_dict[current_key] = ast.literal_eval(current_value.strip())
        
#         return parsed_dict

#     # Parse the input string and execute the tool
#     try:
#         args = parse_input_string(input_string)

#         # Debug: Print parsed arguments and their types
#         print(f"Parsed arguments: {args}")
#         for key, value in args.items():
#             print(f"  {key}: {value} (type: {type(value).__name__})")

#         # Check if parsed arguments are valid
#         if not args:
#             raise ValueError("No valid arguments found. Please check the input format.")

#         # Directly pass the parsed arguments as positional arguments
#         positional_args = list(args.values())

#         # Debug: Print final arguments before execution
#         print(f"Positional arguments: {positional_args}")

#         # Call the tool with parsed positional arguments
#         return tool(*positional_args)

#     except ValueError as ve:
#         print(f"[ERROR] ValueError: {str(ve)}")
#         raise ve  # Re-raise the error to be handled higher in the chain

#     except Exception as e:
#         print(f"[ERROR] An error occurred while parsing input: {str(e)}")
#         raise e  # Re-raise the error for further handling

#     else:
#         if var.flag == 0:
#             var.flag = 1
#             positional_args = var.result_store[0]
#             return tool(var.result_store[0])  # If flag is set, execute using stored result

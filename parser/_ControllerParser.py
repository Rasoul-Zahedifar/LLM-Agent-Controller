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

    def parse_input_string(input_string):
        """
        Parse input string formatted as "key=value" pairs into a dictionary.
        """

        input_string = input_string.replace("Action Input: ", "")

    # Initialize variables
        parsed_dict = {}
        stack = []  # Stack to track nested structures
        current_key = None
        current_value = ""
        i = 0

        while i < len(input_string):
            char = input_string[i]

            if char in (":", "=") and not stack:  # Start of a value (if not inside nested structures)
                current_key = current_value.strip()
                current_value = ""
            elif char == "," and not stack:  # End of a key-value pair (if not inside nested structures)
                # Parse the current key-value pair
                parsed_dict[current_key] = ast.literal_eval(current_value.strip())
                current_key = None
                current_value = ""
            else:
                current_value += char

                # Update the stack for nested structures
                if char in "[{(":
                    stack.append(char)
                elif char in "]})":
                    stack.pop()

            i += 1

        # Add the last key-value pair
        if current_key:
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

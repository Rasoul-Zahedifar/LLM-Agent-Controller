# backend/common/utils/print_history.py

"""
Beautiful and easy-to-follow print formatter for LLM chat history.
Shows what LLM says, which tools are called, inputs/outputs, token usage, etc.

Usage:
    Clean formatted output is ENABLED BY DEFAULT.
    
    To disable it, set the environment variable:
        export PRINT_MESSAGE_HISTORY=0
    
    The clean output will automatically show:
    - Message history when graph is invoked (input/output messages)
    - Agent execution details (tool calls, inputs, outputs) when agents run
    - Token usage information when available
    
    You can also manually call:
        print_message_history(messages, title="My Conversation")
        print_agent_result(result, agent_name="MyAgent")
        print_conversation_summary(messages, total_tokens=1234)
"""

from typing import Any, Dict, List, Optional
import json


def _truncate(text: str, max_length: int = 200) -> str:
    """Truncate long text with ellipsis."""
    if len(text) <= max_length:
        return text
    return text[:max_length] + f"... (truncated, {len(text)} chars total)"


def _format_content(content: Any) -> str:
    """Format content for display."""
    if isinstance(content, (dict, list)):
        try:
            formatted = json.dumps(content, indent=2, ensure_ascii=False)
            return formatted
        except Exception:
            return str(content)
    return str(content)


def print_message_history(messages: List[Any], title: str = "Message History"):
    """
    Print message history in a clean, easy-to-follow format with categorization.
    
    Args:
        messages: List of message objects (can be LangChain messages or dicts)
        title: Title for the history section
    """
    print("\n" + "=" * 80)
    print(f"📋 {title}")
    print("=" * 80 + "\n")
    
    # Categorize messages
    user_messages = []
    assistant_messages = []
    tool_messages = []
    
    for msg in messages:
        msg_type = None
        if hasattr(msg, '__class__'):
            msg_type = msg.__class__.__name__
        elif isinstance(msg, dict):
            msg_type = msg.get('type', msg.get('role', 'Unknown'))
        
        if "Human" in str(msg_type) or msg_type == "user":
            user_messages.append(msg)
        elif "Tool" in str(msg_type) or (isinstance(msg, dict) and msg.get('role') == 'tool'):
            tool_messages.append(msg)
        else:
            assistant_messages.append(msg)
    
    # Print USER messages
    if user_messages:
        print("┌─ 👤 USER MESSAGES ────────────────────────────────────────────────────────┐")
        for i, msg in enumerate(user_messages, 1):
            content = None
            if hasattr(msg, 'content'):
                content = msg.content
            elif isinstance(msg, dict):
                content = msg.get('content', msg.get('text', ''))
            
            # Handle list content
            if isinstance(content, list):
                for part in content:
                    if isinstance(part, dict) and part.get('type') == 'text':
                        content = part.get('text', '')
                    elif isinstance(part, str):
                        content = part
                        break
            
            content_str = str(content) if content else ""
            # Print full content
            lines = content_str.split('\n')
            if lines:
                for line in lines:
                    print(f"│ [{i}] {line}")
            else:
                print(f"│ [{i}]")
        print("└──────────────────────────────────────────────────────────────────────────┘\n")
    
    # Print ASSISTANT messages with metadata
    if assistant_messages:
        print("┌─ 🤖 ASSISTANT MESSAGES ──────────────────────────────────────────────────┐")
        for i, msg in enumerate(assistant_messages, 1):
            content = None
            name = None
            tool_calls = None
            token_usage = None
            
            if hasattr(msg, 'content'):
                content = msg.content
                if hasattr(msg, 'name'):
                    name = msg.name
                if hasattr(msg, 'tool_calls') and msg.tool_calls:
                    tool_calls = msg.tool_calls
                if hasattr(msg, 'response_metadata') and msg.response_metadata:
                    usage_info = msg.response_metadata.get('token_usage') or msg.response_metadata.get('usage_metadata', {})
                    if usage_info:
                        token_usage = {
                            'input': usage_info.get('prompt_tokens', usage_info.get('input_tokens', 0)),
                            'output': usage_info.get('completion_tokens', usage_info.get('output_tokens', 0)),
                            'total': usage_info.get('total_tokens', 0)
                        }
            elif isinstance(msg, dict):
                content = msg.get('content', msg.get('text', ''))
                name = msg.get('name')
            
            # Format agent name
            agent_label = f" ({name})" if name else ""
            print(f"│ [{i}] Agent{agent_label}")
            
            # Handle list content
            if isinstance(content, list):
                text_parts = []
                for part in content:
                    if isinstance(part, dict):
                        if part.get('type') == 'text':
                            text_parts.append(part.get('text', ''))
                    elif isinstance(part, str):
                        text_parts.append(part)
                content = ' '.join(text_parts) if text_parts else str(content)
            
            content_str = str(content) if content else ""
            lines = content_str.split('\n')
            if lines:
                for line in lines:
                    print(f"│      {line}")
            else:
                print("│      (empty)")
            
            # Show tool calls if any
            if tool_calls:
                print(f"│      🔧 Tool Calls: {len(tool_calls)}")
                for tc in tool_calls:
                    tool_name = tc.get('name', 'unknown') if isinstance(tc, dict) else getattr(tc, 'name', 'unknown')
                    tool_input = tc.get('args', {}) if isinstance(tc, dict) else getattr(tc, 'args', {})
                    print(f"│         • {tool_name}")
                    if tool_input:
                        input_str = json.dumps(tool_input, indent=2) if isinstance(tool_input, dict) else str(tool_input)
                        for input_line in input_str.split('\n'):
                            print(f"│           {input_line}")
            
            # Show token usage
            if token_usage and token_usage['total'] > 0:
                print(f"│      📊 Tokens: {token_usage['total']:,} "
                      f"(in: {token_usage['input']:,}, out: {token_usage['output']:,})")
            
            print("│")
        print("└──────────────────────────────────────────────────────────────────────────┘\n")
    
    # Print TOOL messages
    if tool_messages:
        print("┌─ 🔧 TOOL MESSAGES ───────────────────────────────────────────────────────┐")
        for i, msg in enumerate(tool_messages, 1):
            content = None
            tool_name = None
            
            if hasattr(msg, 'content'):
                content = msg.content
                if hasattr(msg, 'name'):
                    tool_name = msg.name
            elif isinstance(msg, dict):
                content = msg.get('content', msg.get('text', ''))
                tool_name = msg.get('name')
            
            tool_label = f" {tool_name}" if tool_name else ""
            content_str = str(content) if content else ""
            print(f"│ [{i}] Tool{tool_label}")
            lines = content_str.split('\n')
            if lines:
                for line in lines:
                    print(f"│      {line}")
            else:
                print("│      (empty)")
        print("└──────────────────────────────────────────────────────────────────────────┘\n")
    
    print("=" * 80 + "\n")


def print_agent_result(result: Dict[str, Any], agent_name: str = "Agent"):
    """
    Print agent execution result in a clean, categorized format.
    Shows thoughts, tool calls, tool inputs/outputs, and final response.
    
    Args:
        result: Agent result dict with 'intermediate_steps' and 'output'
        agent_name: Name of the agent
    """
    print("\n" + "=" * 80)
    print(f"🤖 {agent_name.upper()} EXECUTION")
    print("=" * 80 + "\n")
    
    # Print intermediate steps (tool calls) in categorized format
    if 'intermediate_steps' in result and result['intermediate_steps']:
        num_steps = len(result['intermediate_steps'])
        print(f"┌─ 🔧 TOOL EXECUTIONS ({num_steps} total) ────────────────────────────────────┐")
        
        for i, step in enumerate(result['intermediate_steps'], 1):
            agent_action = step[0]
            observation = step[1]
            
            # Extract thought/reasoning
            thought = None
            log_text = None
            if hasattr(agent_action, 'log') and agent_action.log:
                log_text = agent_action.log.strip()
                thought_lines = log_text.split('\n')
                thought_parts = []
                for line in thought_lines:
                    if line.strip().startswith('Action:'):
                        break
                    if line.strip():
                        thought_parts.append(line.strip())
                if thought_parts:
                    thought = '\n'.join(thought_parts)
            
            # Extract tool call info
            tool_name = None
            tool_input = None
            if hasattr(agent_action, 'tool'):
                tool_name = agent_action.tool
                tool_input = agent_action.tool_input
            
            # Print step header
            print(f"│ Step {i}: {tool_name if tool_name else 'Action'}")
            print("│" + "-" * 78 + "│")
            
            # Print thought if available
            if thought:
                print("│ 💭 Reasoning:")
                thought_lines = thought.split('\n')
                for line in thought_lines:
                    print(f"│    {line}")
            
            # Print tool input
            if tool_input:
                print("│ 📥 Input:")
                input_str = _format_content(tool_input)
                input_lines = input_str.split('\n')
                for line in input_lines:
                    print(f"│    {line}")
            
            # Print tool output
            print("│ 📤 Output:")
            result_str = str(observation)
            result_lines = result_str.split('\n')
            for line in result_lines:
                print(f"│    {line}")
            
            print("│")
        
        print("└──────────────────────────────────────────────────────────────────────────┘\n")
    
    # Print final output in a box
    if 'output' in result:
        print("┌─ 📝 FINAL RESPONSE ───────────────────────────────────────────────────────┐")
        output_str = str(result['output'])
        lines = output_str.split('\n')
        if lines:
            for line in lines:
                print(f"│ {line}")
        else:
            print("│ (empty)")
        print("└──────────────────────────────────────────────────────────────────────────┘\n")
    
    # Print token usage in a box
    token_info = None
    if 'token_usage' in result:
        token_info = result['token_usage']
    elif 'input' in result and isinstance(result['input'], dict):
        # Try to extract from input if available
        input_data = result['input']
        if 'token_usage' in input_data:
            token_info = input_data['token_usage']
    
    if token_info:
        print("┌─ 📊 TOKEN USAGE ──────────────────────────────────────────────────────────┐")
        input_tokens = token_info.get('prompt_tokens', token_info.get('input_tokens', 0))
        output_tokens = token_info.get('completion_tokens', token_info.get('output_tokens', 0))
        total_tokens = token_info.get('total_tokens', input_tokens + output_tokens)
        
        print(f"│ Input Tokens:  {input_tokens:>10,}")
        print(f"│ Output Tokens: {output_tokens:>10,}")
        print(f"│ Total Tokens:  {total_tokens:>10,}")
        print("└──────────────────────────────────────────────────────────────────────────┘\n")
    
    print("=" * 80 + "\n")


def print_conversation_summary(messages: List[Any], 
                               total_tokens: Optional[int] = None,
                               session_id: Optional[str] = None):
    """
    Print a clean summary of the conversation.
    
    Args:
        messages: List of messages
        total_tokens: Total tokens used (if available)
        session_id: Session ID (if available)
    """
    user_count = sum(1 for m in messages 
                     if hasattr(m, '__class__') and 'Human' in m.__class__.__name__ 
                     or (isinstance(m, dict) and m.get('role') == 'user'))
    
    assistant_count = len(messages) - user_count
    
    print("\n" + "=" * 80)
    print("📊 CONVERSATION SUMMARY")
    print("=" * 80 + "\n")
    
    if session_id:
        print(f"Session ID: {session_id}")
    
    msg_count = len(messages)
    print(f"Total Messages: {msg_count}")
    print(f"  👤 User: {user_count}")
    print(f"  🤖 Assistant: {assistant_count}")
    
    if total_tokens:
        tokens_str = f"{total_tokens:,}"
        print(f"\nTotal Tokens: {tokens_str}")
    
    print("=" * 80 + "\n")


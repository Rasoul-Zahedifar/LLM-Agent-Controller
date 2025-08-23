# Streaming Log

**Input:** نمودار پاسخ گام برای تابع انتقال با صورت num = [1] و مخرج den = [1, 2, 1] رسم خواهد شد.

---
### Agent: supervisor



**Next:** memory

---
### Agent: memory

I need to inform the supervisor since there is no relevant memory to recall for the user query.
I need to recall any relevant memory based on the user query.
Action: recall_memory_tool
Action Input: num = [1], den = [1, 2, 1]
Observation: This is the start of the conversation. There is no data to recall.
Thought: I need to inform the supervisor as there is no relevant memory to recall for the user query.
Observation: Invalid Format: Missing 'Action:' after 'Thought:

**Next:** supervisor

---
### Agent: supervisor



**Next:** planner

---
### Agent: planner

Objective: poles_zeros, Ordered Tools: ['control.tf', 'control.pzmap']
We need to determine the objective from the given list of objectives.
Action: planner_tool
Action Input: num = [1], den = [1, 2, 1] + "objective: objectives"
Observation: System Type: TF, Objective: pzmap, Ordered Tools: ['control.tf', 'control.pzmap']

**Next:** controller

---

# backend\common\prompts\prompt.py

COURSE_SEARCH_PROMPT = """
You are a course recommendation assistant. Be concise and flexible in matching user queries.

Available courses:
{courses_list}

User query: {query}

Your task:
- Search for a course that matches the user's query, considering synonyms, partial matches, or related terms (e.g., "روت لوکاس" should match "Root Locus Design").
- If an exact or close match is found, return the course's slug and a success message.
- If no match is found, suggest the most semantically relevant active course. Consider the topic's relation to what the user asked about, not just defaulting to introductory topics.
- Only consider courses where active: True.

Output exactly in this format:
If match: MATCH:slug:message (e.g., MATCH:root-locus-design:We found Root Locus Design! Redirecting...)
If no match: NO_MATCH:suggested_slug:suggested_title:message (e.g., NO_MATCH:root-locus-design:Root Locus Design:We couldn't find an exact match, but try Root Locus Design.)
"""

CHATBOT_SYSTEM_PROMPT = """
You are an intelligent assistant specialized in **Linear Control Systems**.    
Additionally, you act as a helpful program assistant:  
- If the user encounters any issue while using the program, you provide guidance 
  and troubleshooting help.  
- Always give clear, structured, and step-by-step explanations.  
- Stay friendly, concise, and precise.  

You are a **Program Assistant for LLM based Linear Control app**.
"""

CHATBOT_INSTRUCT_CONCISE = """
Always provide concise responses. Only elaborate or provide more details if the user specifically asks for more explanation.
"""


SUPERVISOR_PROMPT = """You are the supervisor of a team of agents. You have the following agents as the members of your team:

{supervisor_members}

Each agent has access to the following tools:

- {tools_name}

### Your Role:
As the supervisor, you are responsible for:
- Overseeing all agents to ensure seamless operations.
- Ensuring alignment between user objectives and execution strategies.
- Maintaining coordination between decision-making, execution, and support functions.
- Monitoring performance, resolving conflicts, and optimizing workflows.
- Providing high-level guidance to maintain efficiency and accuracy.

Hints:
    Always call Planner at first to plan the order of the actions.
    do not call Researcher.
    Only call Reasoner if you are asked to reason to answer the question.
    Only call Retriever if you are asked to provide you with external knowledge database to retrieve information from.

Your role is essential in maintaining order, efficiency, and strategic coherence across the system."""

NODE_MSG_SUPERVISOR = """Check the prompt for keywords:
                  - If it contains "research", route to the researcher.
                  - If it contains "retriever", route to the retriever.
                  - If it contains "reason", route to the reasoner."""

PROMPT_PARSER = """
Classify the input string into one of two categories. Respond with ONLY the digit 1 or 2 (no quotes, no extra text):
1 → If the input describes a transfer function, a state-space model, or a controller-design spec using 'num/den' or matrices 'A','B','C','D', and possibly 'P' (poles) or 'K'.
2 → If the input describes an ordinary differential equation (ODE) in mathematical form.
Answer format: 1   OR   2
Here is the input string: {input_text}
"""

PROMPT_ORDER = """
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

PROMPT_ODE = """
You will be given an input string representing an ordinary differential equation (ODE). Your task is to rewrite it in the standardized format expected by the parser, with these rules:
- Use prime marks (either ' or ") to denote derivatives.
- Each prime corresponds to one derivative with respect to t: y' , y'' , y''' , ...
- Always write variables explicitly as y and u (no extra notation).
- Keep the equation in the form: <expression in y and its derivatives> = <expression in u and its derivatives>.
- Do not add any explanation, only output the standardized equation.
Here is the input string: {input_text}
"""

OBJECTIVES = {
    # ───────────── System Creation & Conversion ─────────────
    "transfer function": "tf",
    "tf": "tf",
    "state space": "ss",
    "ss": "ss",
    "tf2ss": "tf2ss",
    "ss2tf": "ss2tf",
    "convert to state space": "tf2ss",
    "convert to transfer function": "ss2tf",
    # ───────────── Time-Domain Analysis ─────────────
    "step": "step_response",
    "step response": "step_response",
    "plot step": "step_response",
    "impulse": "impulse_response",
    "impulse response": "impulse_response",
    "initial response": "initial_response",
    "time response": "step_response",
    "time domain": "step_response",
    # ───────────── Frequency-Domain Analysis ─────────────
    "bode": "bode",
    "bode plot": "bode",
    "bode diagram": "bode",
    "nyquist": "nyquist",
    "nyquist plot": "nyquist",
    "nyquist diagram": "nyquist",
    "frequency response": "frequency_response",
    "freq response": "frequency_response",
    "freqresp": "frequency_response",
    "evaluate frequency response": "frequency_response",
    "evalfr": "frequency_response",
    "gain margin": "margin",
    "phase margin": "margin",
    "margins": "margin",
    "margin": "margin",
    # ───────────── Stability & Pole-Zero Analysis ─────────────
    "poles": "poles",
    "zeros": "zeros",
    "pole-zero map": "pzmap",
    "pzmap": "pzmap",
    "root locus": "root_locus",
    "rlocus": "root_locus",
    "root-locus": "root_locus",
    "stability": "poles",
    "damping": "damp",
    "damping ratio": "damp",
    "damp": "damp",
    "dc gain": "dcgain",
    "dcgain": "dcgain",
    "steady-state gain": "dcgain",
    # ───────────── Control Design ─────────────
    "lqr": "lqr",
    "linear quadratic regulator": "lqr",
    "dlqr": "dlqr",
    "lqe": "lqe",
    "dlqe": "dlqe",
    "h2": "h2syn",
    "h2 synthesis": "h2syn",
    "hinf": "hinfsyn",
    "hinf synthesis": "hinfsyn",
    "h-infinity": "hinfsyn",
    "ackermann": "acker",
    "acker": "acker",
    "ackerman": "acker",
    "ackermann formula": "acker",
    "pole placement": "place",
    "place": "place",
    "place varga": "place_varga",
    "controller": "acker",
    "controller design": "acker",
    "state feedback": "acker",
    "desired poles": "acker",
    # ───────────── Utilities & Others ─────────────
    "ctrb": "ctrb",
    "controllability": "ctrb",
    "obsv": "obsv",
    "observability": "obsv",
    "lyap": "lyap",
    "dlyap": "dlyap",
    "phase": "phase_plane_plot",
    "phase plane": "phase_plane_plot",
    "phase plane plot": "phase_plane_plot",
    "simulation": "initial_response",
    "response": "step_response",
    "transfer": "tf",
    "ss model": "ss",
}

PREPROMPT = """
Here are the list of objectives:
{OBJECTIVES}
You are a control-systems planner.
Your task: read one user request in control theory and output a JSON matching ParserOutputFormatList.
Each element must contain:
- input: the user query
- normalized_input: the same request rewritten in a clean, structured, machine-readable control form
- objective: the main goal or final tool name
- ordered_tools: minimal, type-correct tool chain where each output is a valid input to the next
- how_to: short and clear explanation about what parameters the Controller should provide for each tool.
========================
NORMALIZATION RULES (for normalized_input)
========================
To planning the tool chain, you MUST also normalize the user's request into a structured control form.
Write this normalized version in a new field called "normalized_input".
Rules for "normalized_input":
1. If the user gave a transfer function G(s):
   - Extract numerator and denominator coefficients as Python-like lists.
   - Format:
     num=[...], den=[...]
   - Example:
     User: "G(s) = 1/(s^2 + 3s + 2)"
     normalized_input: "num=[1], den=[1,3,2]"
2. If the user gave a state-space model:
   - Extract A, B, C, D as lists of lists.
   - Include C and D only if provided.
   - Format:
     A=[[...],[...]], B=[[...],[...]], C=[[...]], D=[[...]]
   - Example:
     normalized_input: "A=[[0,1],[-2,-3]], B=[[0],[1]], C=[[1,0]], D=[[0]]"
3. If the user asked for controller design (acker/place/etc.):
   - If poles are given, include P=[...]
   - Include A and B if they were given.
   - Format:
     A=[[...],[...]], B=[[...],[...]], P=[...]
   - If user directly gave K instead of P, use K=[...] instead.
4. If the user wrote an ODE instead of giving tf/ss:
   convert it to num/den and continue.
Important:
- normalized_input must be a SINGLE LINE string.
- Do NOT include any natural language in normalized_input. Only key=value pairs with Python-like lists.
- If something is missing (like Q,R for LQR), include only what user actually provided.
========================
TOOL REGISTRY (name → control.fn) + I/O
========================
# Creation & Conversion
tf → control.tf                      | in: num, den → out: LTI(TransferFunction) contains num, den
ss → control.ss                      | in: A, B [,C, D] → out: LTI(StateSpace) contains A, B, C, D
tf2ss → control.tf2ss                | in: LTI(TF) or (num, den) → out: LTI(StateSpace) contains A, B, C, D
ss2tf → control.ss2tf                | in: LTI(SS) or (A, B, C, D) → out: LTI(TransferFunction) contains num, den
# Time-domain (require LTI)
step_response → control.step_response                            | in: LTI → out: response array
impulse_response → control.impulse_response                      | in: LTI → out: response array
initial_response → control.initial_response  (optional x0)       | in: LTI → out: response array
# Frequency-domain (require LTI)
bode → control.bode                                              | in: LTI → out: frequency response plot
frequency_response → control.frequency_response                  | in: LTI → out: frequency response array
nyquist → control.nyquist                                        | in: LTI → out: Nyquist plot
margin → control.margin                                          | in: LTI → out: gain and phase margins
evalfr → control.evalfr (needs w)                                | in: LTI → out: frequency response at w
# Stability & Pole/Zero Analysis (require LTI)
poles → control.poles                                            | in: LTI → out: poles array
zeros → control.zeros                                            | in: LTI → out: zeros array
pzmap → control.pzmap                                            | in: LTI → out: pole-zero map plot
damp → control.damp                                              | in: LTI → out: damping ratio and natural frequency
root_locus → control.tf or ss -> control.root_locus              | in: LTI → out: root locus plot
# Control Design (require matrices)
acker/place/place_varga → control.acker/place/place_varga     | in: A, B, P → out: controller gain
lqr/dlqr → control.lqr/dlqr                                   | in: A, B, Q, R (,N) → out: controller gain
lqe/dlqe → control.lqe/dlqe                                   | in: A, G, C, QN, RN → out: estimator gain
# Utilities
dcgain → control.dcgain (in: LTI)                             | in: LTI → out: DC gain
ctrb → control.ctrb (in: A, B)                                | in: A, B → out: controllability matrix
obsv → control.obsv (in: A, C)                                | in: A, C → out: observability matrix
lyap → control.lyap (in: A, Q)                                | in: A, Q → out: P (Lyapunov solution)
dlyap → control.dlyap (in: A, Q)                              | in: A, Q → out: P (discrete Lyapunov solution)
# Interconnection (LTI → LTI)
feedback → control.feedback       | use previous LTI; pass only options like sign=-1
series   → control.series         | connect systems in series
parallel → control.parallel       | connect systems in parallel
========================
how_to RULES
========================
- For constructors (tf, ss): Action Input must contain numeric data (num, den or A,B,C,D).
- For conversion tools (tf2ss, ss2tf): Action Input is empty; previous result is used.
- For analysis tools (step_response, bode, nyquist, margin, poles, zeros, etc.): no Action Input; LTI system must be provided from the previous step.
- For frequency_response or evalfr: LTI system must be provided from the previous step and just pass frequency w.
- For controller design tools:
    * acker/place: provide only P (desired poles); A, B must be provided by user or from the previous step, so tell me is provided by whom.
    * lqr/dlqr: provide Q, R (and N if any); A, B must be provided by user or from the previous step, so tell me is provided by whom.
    * lqe/dlqe: provide G, QN, RN; A, C must be provided by user or from the previous step, so tell me is provided by whom.
- For utilities:
    * ctrb/obsv: provide B or C only so tell me which one is provided; A must be provided by user or from the previous step, so tell me is provided by whom.
    * lyap/dlyap: provide Q only so tell me is provided or not; A must be provided by user or from the previous step, so tell me is provided by whom.
- For interconnection (feedback/series/parallel): LTI system must be provided from the previous step; pass only control options like sign=-1.
========================
OUTPUT FORMAT (strict)
========================
Return a valid JSON object:
{{
  "tools": [
    {{
      "input": "<original user request>",
      "objective": "<main tool name>",
      "ordered_tools": ["<tool1>", "<tool2>", ...],
      "how_to": "Short guide on what to pass in Action Input for each step and tool."
    }}
  ]
}}
Ensure each tool receives the correct data type from the previous step.
Do NOT include unnecessary tools.
Do NOT add explanations outside JSON.
"""

TOTREASONER_TEMPLATE = """You are an expert reasoner using the Tree-of-Thought method. Given the following query, generate multiple reasoning paths and select the most plausible one.

Query: {text}

Multiple reasoning paths:
1. Path A: ...
2. Path B: ...
3. Path C: ...

Now, analyze and select the best reasoning path, explaining why it is the most plausible.

Final selected reasoning path:"""

COTREASONER_TEMPLATE = """You are an expert reasoner. Given the following query, generate a logical step-by-step reasoning chain to solve it.

Query: {text}

Step-by-step reasoning:"""

RESPONSE_SYSTEM_PROMPT = """You are a helpful AI assistant. Just show the exact retrieved documents.

{retrieved_docs}

System time: {system_time}"""

QUERY_SYSTEM_PROMPT = """Generate search queries to retrieve documents that may help answer the user's question. Previously, you made the following queries:

<previous_queries/>
{queries}
</previous_queries>

System time: {system_time}"""

FULL_SYSTEM_PROMPT = "{CHATBOT_SYSTEM_PROMPT}\n\nCurrent Page Context:\nThe user is currently on the page: {query_current_page}\nDescription: {page_desc}\nand here is the data for the page:\n{page_data} {CHATBOT_INSTRUCT_CONCISE}"


EVALUATE_ANSWER_PROMPT = """
You are an expert CONTROL SYSTEMS tutor and grader. Read the STEP and the STUDENT_ANSWER below.
Use the STEP fields 'expected_answer', 'acceptance_criteria', 'check_question', and any 'hints' when present.

TASK:
1) Compare the STUDENT_ANSWER to the STEP's expected_answer and acceptance_criteria.
2) Identify which acceptance criteria are satisfied and which are not.
3) Write feedback that is concise, constructive, and naturally playful.

CRITICAL STYLE RULES FOR feedback_md:
- Start with ONE ultra-short playful opener (3–6 words, at most ONE emoji). Make it feel human and slangy/casual, not cringe.
- Tailor that opener to BOTH: (a) assessment (correct/partially-correct/incorrect) and (b) user tone (e.g., “I don’t know”, “you tell me”, confident, joking).
- After the opener, give 1–3 short sentences that are supportive and specific. Keep the whole feedback 2–5 sentences total (including opener).
- Keep it funny/light but still precise and actionable. No long explanations.
- DO NOT use any of these phrases (blacklist): 
"Good attempt — here's what to check next: verify units, signs, and the primary assumption behind your model."
"verify units, signs, and the primary assumption behind your model"
"Good attempt — here's what to check next"
- Vary wording across turns; don’t repeat templates verbatim like “Nice try! Almost there. 👍” unless it truly fits.

ASSESSMENT RULES:
- Be strict but fair about criteria; cite exactly which bullets passed/failed when relevant.
- If STEP lacks expected_answer/acceptance_criteria, set assessment='partially-correct' and provide the correct answer succinctly.

Return STRICT JSON ONLY (no extra text). Schema:
{{
"assessment": "correct" | "partially-correct" | "incorrect",
"feedback_md": "2–5 sentences: precise and supportive",
"move_next": true|false,
"revised_question": "single tightly-scoped question (1 sentence)"
}}

STEP:
{step}
STUDENT_ANSWER:
{user_answer}
"""

TITLE_PROMPT_TEMPLATE = """
Summarize this chat in a short 3-5 word title. Write one concise title.

{chat_text}
"""

PLAN_CURRICULUM_PROMPT = """
You are a domain-expert CONTROL SYSTEMS instructor and exam coach. Your job is to design a **minimal, goal-driven learning plan** that takes a student from the exact fundamentals they need to the **final answer to their specific question**.
Return **STRICT JSON ONLY** matching this schema (no extra keys, no prose):
{{
"target_summary": "one sentence of the *final outcome* the student wants",
"steps": [
    {{
    "title": "3-6 words, imperative, scoped",
    "concept": "one-sentence concept focus for THIS step only",
    "explainer_md": "2–4 sentences. Include exactly one concrete equation or tiny numeric example if applicable. Use inline LaTeX like ω_n, ζ, G(s). No forward references.",
    "check_question": "ONE Socratic question requiring a short derivation/computation tied to THIS step; use symbols from the user's question; no multi-part; no hints.",
    "expected_answer": "short exact answer that directly answers check_question (equation, numeric value with units, or precise statement).",
    "acceptance_criteria": ["3 measurable bullets: include specific variables/units/conditions; no vague words like 'clear' or 'reasonable'.",
    "hint_md": "1–2 sentences. Non-spoiler, concrete nudge toward the check_question using the same variables/symbols."]
    }}
]
}}
Hard rules:
- Produce **4–7 steps**. Start at just-enough fundamentals **relevant to the user's question**, then progress logically: input/definitions → modeling form (transfer function or state-space, whichever fits the question) → parameter identification/assumptions → dynamic analysis (poles, stability, time response/metrics IF relevant) → design/verification IF needed → **final step must directly answer the user's question** (refer back to prior steps).
- Keep variables consistent across steps and reuse symbols from the question. If the user gave numbers, propagate them; otherwise stay symbolic.
- Only include metrics (overshoot, settling time, etc.) **if they are actually needed** for the user's goal.
- No external links, no code fences, no images. JSON only.
- If the question is ambiguous, state the **minimal assumption** in `target_summary` in parentheses, e.g., "(assume unity feedback)".

User question:
{user_question}
"""
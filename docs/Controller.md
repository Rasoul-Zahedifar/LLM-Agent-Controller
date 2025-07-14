# 🧠 LLM-Agent-Controller — Execution Tools and Capabilities

<div align="justify">
This document describes the tools for Controller Agent used within the system and its capabilities.
</div>

---

## 🔹 Agent 9: `Controller Agent`

**Primary Role:** <div align="justify">
The Controller Agent is the central computational engine of the system. Its primary responsibility is to execute the sequence of functions planned by the Planner Agent in response to the user's query. Leveraging a rich toolkit based on the Python control library, the Controller Agent performs core operations in control systems analysis and design, such as transfer function modeling, frequency-domain analysis, time-domain simulations, pole-zero mapping, and state-space conversions.
</div>

**Prompt:** <div align="justify">
```text
You are the controller agent. You will be given an input query which consists of a question in the field of Control Theory. You will be given a plan of the order of tools to be executed by you, so that you get the final answer. You have access to the following tools:

{tools}

Also, you will be given a plan of the order of tools to be executed by you.

Use the following format:

Question: the input question you must answer
Thought: you should always think about what to do
Action: the action to take, should be one of [{tool_names}] (just name of tool like tf, ss, place, ...!!!)
!!!also take notice to the order tools for sure in choosing action!!!
Action Input: the input to the action like key/value (A=[[0, 1], [-2, -3]], B=[[0], [1]], poles=[-1, -2] ...)
Observation: the result of the action
... (this Thought/Action/Action Input/Observation can repeat N times)
Thought: I now know the final answer
Final Answer: the final answer to the original input question

Begin!

Question: {input}
Thought:{agent_scratchpad}
```
</div>

---

### 🛠 Tools Used by This Agent:

#### 1. `acker`

- **Type:** Control System Design

- **Purpose:** <div align="justify">
Pole placement using Ackermann method.
</div>

- **Description:** <div align="justify">
Computes state feedback gain matrix for single-input systems using Ackermann's formula to place closed-loop poles at desired locations.
</div>

- **Function:** K = acker(A, B, poles)

---

#### 2. `append`

- **Type:** System Interconnection

- **Purpose:** <div align="justify">
Combine multiple systems by appending their inputs and outputs.
</div>

- **Description:** <div align="justify">
Creates a new system with concatenated inputs and outputs from input systems.
</div>

- **Function:** sys = append(sys1, sys2[, ..., sysn])

---

#### 3. `augw`

- **Type:** Robust Control

- **Purpose:** <div align="justify">
Augment plant for mixed sensitivity problem.
</div>

- **Description:** <div align="justify">
Prepares plant for H-infinity mixed sensitivity design by adding weighting functions.
</div>

- **Function:** Paug = augw(P, W1, W2, W3)

---

#### 4. `balanced_reduction`

- **Type:** Model Reduction

- **Purpose:** <div align="justify">
Balanced reduced order model of given order.
</div>

- **Description:** <div align="justify">
Computes reduced-order model using balanced truncation method.
</div>

- **Function:** sys_red = balanced_reduction(sys, order)

---

#### 5. `balred`

- **Type:** Model Reduction

- **Purpose:** <div align="justify">
Balanced reduced order model of given order.
</div>

- **Description:** <div align="justify">
Alias for balanced_reduction, performs model order reduction.
</div>

- **Function:** sys_red = balred(sys, order)

---

#### 6. `bandwidth`

- **Type:** Frequency Analysis

- **Purpose:** <div align="justify">
Find first frequency where gain drops by 3 dB.
</div>

- **Description:** <div align="justify">
Computes the system bandwidth as the first frequency where magnitude response is 3 dB below DC gain.
</div>

- **Function:** wb = bandwidth(sys)

---

#### 7. `bdschur`

- **Type:** Matrix Decomposition

- **Purpose:** <div align="justify">
Block-diagonal Schur decomposition.
</div>

- **Description:** <div align="justify">
Computes block diagonal Schur form with specified cluster of eigenvalues.
</div>

- **Function:** [T, B] = bdschur(A, cluster)

---

#### 8. `bode`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Bode plot for a system.
</div>

- **Description:** <div align="justify">
Creates Bode magnitude and phase plots of frequency response.
</div>

- **Function:** bode(sys)

---

#### 9. `bode_plot`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Bode plot for a system.
</div>

- **Description:** <div align="justify">
Modern version of bode() with more plotting options.
</div>

- **Function:** bode_plot(sys)

---

#### 10. `box_grid`

- **Type:** Utility

- **Purpose:** <div align="justify">
Generate list of points on edge of box.
</div>

- **Description:** <div align="justify">
Creates grid points along edges of a hyperrectangle for parameter studies.
</div>

- **Function:** points = box_grid(bounds)

---

#### 11. `c2d`

- **Type:** System Conversion

- **Purpose:** <div align="justify">
Convert continuous-time system to discrete time.
</div>

- **Description:** <div align="justify">
Discretizes continuous system using specified sampling method (ZOH, FOH, etc.).
</div>

- **Function:** sysd = c2d(sysc, Ts, method)

---

#### 12. `canonical_form`

- **Type:** System Transformation

- **Purpose:** <div align="justify">
Convert system into canonical form.
</div>

- **Description:** <div align="justify">
Transforms system to controllable, observable, or modal canonical form.
</div>

- **Function:** sys_canon = canonical_form(sys, formtype)

---

#### 13. `care`

- **Type:** Algebraic Equation

- **Purpose:** <div align="justify">
Solve continuous-time algebraic Riccati equation.
</div>

- **Description:** <div align="justify">
Solves CARE: A'X + XA - XBR⁻¹B'X + Q = 0 for optimal control.
</div>

- **Function:** X = care(A, B, Q, R)

---

#### 14. `combine_tf`

- **Type:** Transfer Function

- **Purpose:** <div align="justify">

Combine array of transfer functions into MIMO TF.
</div>

- **Description:** <div align="justify">
Assembles SISO transfer functions into MIMO transfer function matrix.
</div>

- **Function:** tf_mimo = combine_tf(tf_array)

---

#### 15. `combine_time_responses`

- **Type:** Response Analysis

- **Purpose:** <div align="justify">
Combine individual time responses.
</div>

- **Description:** <div align="justify">
Merges multiple time response simulations into multi-trace response.
</div>

- **Function:** response = combine_time_responses(resp1, resp2, ...)

---

#### 16. `common_timebase`

- **Type:** Time Analysis

- **Purpose:** <div align="justify">
Find common timebase for systems.
</div>

- **Description:** <div align="justify">
Determines compatible timebase for operations on multiple systems.
</div>

- **Function:** tb = common_timebase(sys1, sys2, ...)

---

#### 17. `connect`

- **Type:** System Interconnection

- **Purpose:** <div align="justify">
Index-based interconnection of LTI system.
</div>

- **Description:** <div align="justify">
Connects subsystems using input/output indices.
</div>

- **Function:** sysc = connect(sys, connections)

---

#### 18. `connection_table`

- **Type:** System Interconnection

- **Purpose:** <div align="justify">
Print table of connections.
</div>

- **Description:** <div align="justify">
Displays connection mapping for interconnected system.
</div>

- **Function:** connection_table(sys)

---

#### 19. `correlation`

- **Type:** Signal Processing

- **Purpose:** <div align="justify">

Compute correlation of time signals.
</div>

- **Description:** <div align="justify">
Calculates correlation between input and output signals.
</div>

- **Function:** R = correlation(u, y)

---

#### 20. `create_estimator_iosystem`

- **Type:** State Estimation

- **Purpose:** <div align="justify">
Create LQE as I/O system.
</div>

- **Description:** <div align="justify">
Implements linear quadratic estimator as input/output system.
</div>

- **Function:** estimator = create_estimator_iosystem(sys, Q, R)

---

#### 21. `ctrb`

- **Type:** Controllability Analysis

- **Purpose:** <div align="justify">
Compute controllability matrix.
</div>

- **Description:** <div align="justify">
Calculates the controllability matrix of a state-space system to determine controllability.
</div>

- **Function:** Co = ctrb(A, B)

---

#### 22. `cvxopt_check`

- **Type:** Utility

- **Purpose:** <div align="justify">
Check for CVXOPT installation.
</div>

- **Description:** <div align="justify">
Returns True if CVXOPT optimization package is installed, False otherwise.
</div>

- **Function:** flag = cvxopt_check()

---

#### 23. `damp`

- **Type:** Pole Analysis

- **Purpose:** <div align="justify">
Compute natural frequencies and damping ratios.
</div>

- **Description:** <div align="justify">
Calculates poles, natural frequencies, and damping ratios of system dynamics.
</div>

- **Function:** damp(sys)

---

#### 24. `dare`

- **Type:** Algebraic Equation

- **Purpose:** <div align="justify">
Solve discrete-time algebraic Riccati equation.
</div>

- **Description:** <div align="justify">
Solves DARE: A'XA - X - (A'XB)(R + B'XB)⁻¹(B'XA) + Q = 0.
</div>

- **Function:** X = dare(A, B, Q, R)

---

#### 25. `db2mag`

- **Type:** Unit Conversion

- **Purpose:** <div align="justify">
Convert decibels to magnitude.
</div>

- **Description:** <div align="justify">
Converts gain in decibels (dB) to linear magnitude scale.
</div>

- **Function:** mag = db2mag(dB)

---

#### 26. `dcgain`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Compute DC gain of system.
</div>

- **Description:** <div align="justify">
Calculates the steady-state gain of the system at zero frequency.
</div>

- **Function:** k = dcgain(sys)

---

#### 27. `describing_function`

- **Type:** Nonlinear Analysis

- **Purpose:** <div align="justify">
Compute describing function of nonlinearity.
</div>

- **Description:** <div align="justify">
Numerically calculates the describing function for a nonlinear element.
</div>

- **Function:** [N, w] = describing_function(nlfunc, range)

---

#### 28. `describing_function_plot`

- **Type:** Nonlinear Analysis

- **Purpose:** <div align="justify">
Plot describing function results.
</div>

- **Description:** <div align="justify">
Visualizes describing function analysis results.
</div>

- **Function:** describing_function_plot(data)

---

#### 29. `describing_function_response`

- **Type:** Nonlinear Analysis

- **Purpose:** <div align="justify">
Compute describing function response.
</div>

- **Description:** <div align="justify">
Calculates the frequency response using describing function approximation.
</div>

- **Function:** resp = describing_function_response(sys, N)

---

#### 30. `disk_margins`

- **Type:** Robustness Analysis

- **Purpose:** <div align="justify">
Compute disk-based stability margins.
</div>

- **Description:** <div align="justify">
Calculates disk margins which generalize gain/phase margins for MIMO systems.
</div>

- **Function:** dm = disk_margins(L)

---

#### 31. `dlqe`

- **Type:** Estimation

- **Purpose:** <div align="justify">
Discrete-time linear quadratic estimator.
</div>

- **Description:** <div align="justify">
Designs optimal discrete-time state observer (Kalman filter).
</div>

- **Function:** [L, P] = dlqe(A, G, C, QN, RN)

---

#### 32. `dlqr`

- **Type:** Optimal Control

- **Purpose:** <div align="justify">
Discrete-time LQR controller.
</div>

- **Description:** <div align="justify">
Designs optimal discrete-time state feedback controller.
</div>

- **Function:** [K, P] = dlqr(A, B, Q, R)

---

#### 33. `dlyap`

- **Type:** Algebraic Equation

- **Purpose:** <div align="justify">
Solve discrete-time Lyapunov equation.
</div>

- **Description:** <div align="justify">
Solves AXAᵀ - X + Q = 0 for X.
</div>

- **Function:** X = dlyap(A, Q)

---

#### 34. `drss`

- **Type:** Random System

- **Purpose:** <div align="justify">
Create stable random discrete state-space.
</div>

- **Description:** <div align="justify">
Generates a random discrete-time stable state-space model.
</div>

- **Function:** sys = drss(n)

---

#### 35. `eigensys_realization`

- **Type:** System Identification

- **Purpose:** <div align="justify">
Eigensystem realization algorithm.
</div>

- **Description:** <div align="justify">
Implements ERA for state-space model identification from impulse response.
</div>

- **Function:** sys = eigensystem_realization(YY, r)

---

#### 36. `era`

- **Type:** System Identification

- **Purpose:** <div align="justify">
Eigensystem realization algorithm.
</div>

- **Description:** <div align="justify">
Alias for eigensystem_realization.
</div>

- **Function:** sys = era(YY, r)

---

#### 37. `evalfr`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Evaluate transfer function at frequency.
</div>

- **Description:** <div align="justify">
Computes complex frequency response at single frequency point.
</div>

- **Function:** H = evalfr(sys, s)

---

#### 38. `feedback`

- **Type:** System Interconnection

- **Purpose:** <div align="justify">
Feedback connection of systems.
</div>

- **Description:** <div align="justify">
Connects two systems in positive or negative feedback configuration.
</div>

- **Function:** sys = feedback(sys1, sys2, sign)

---

#### 39. `find_eqpt`

- **Type:** Nonlinear Analysis

- **Purpose:** <div align="justify">
Find equilibrium point.
</div>

- **Description:** <div align="justify">
Computes operating points for nonlinear I/O systems.
</div>

- **Function:** [x,u] = find_eqpt(sys, x0, u0)

---

#### 40. `find_operating_point`

- **Type:** Nonlinear Analysis

- **Purpose:** <div align="justify">
Find operating point.
</div>

- **Description:** <div align="justify">
Alias for find_eqpt, computes steady-state conditions.
</div>

- **Function:** [x,u] = find_operating_point(sys, x0, u0)

---

#### 41. `forced_response`

- **Type:** Time Response

- **Purpose:** <div align="justify">
Compute output response to given input.
</div>

- **Description:** <div align="justify">
Calculates time response of system to arbitrary input signal.
</div>

- **Function:** response = forced_response(sys, T, U)

---

#### 42. `frd`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Create frequency response data model.
</div>

- **Description:** <div align="justify">
Constructs frequency response data object from measured data.
</div>

- **Function:** sys = frd(response, frequencies)

---

#### 43. `freqresp`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Legacy frequency response calculation.
</div>

- **Description:** <div align="justify">
Older version of frequency_response (use frequency_response instead).
</div>

- **Function:** H = freqresp(sys, w)

---

#### 44. `frequency_response`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Compute frequency response.
</div>

- **Description:** <div align="justify">
Calculates complex frequency response at multiple frequencies.
</div>

- **Function:** response = frequency_response(sys, w)

---

#### 45. `gangof4`

- **Type:** Robustness Analysis

- **Purpose:** <div align="justify">
Compute Gang of 4 transfer functions.
</div>

- **Description:** <div align="justify">
Calculates sensitivity and complementary sensitivity functions.
</div>

- **Function:** S = gangof4(P, C)

---

#### 46. `gangof4_plot`

- **Type:** Robustness Analysis

- **Purpose:** <div align="justify">
Plot Gang of 4 responses.
</div>

- **Description:** <div align="justify">
Visualizes the four key closed-loop transfer functions.
</div>

- **Function:** gangof4_plot(P, C)

---

#### 47. `gangof4_response`

- **Type:** Robustness Analysis

- **Purpose:** <div align="justify">
Compute Gang of 4 responses.
</div>

- **Description:** <div align="justify">
Returns all four closed-loop transfer functions for analysis.
</div>

- **Function:** [S, T, PS, CS] = gangof4_response(P, C)

---

#### 48. `get_input_ff_index`

- **Type:** Passivity Analysis

- **Purpose:** <div align="justify">
Compute input feedforward passivity index.
</div>

- **Description:** <div align="justify">
Measures how much input feedforward passivity a system has.
</div>

- **Function:** nu = get_input_ff_index(sys)

---

#### 49. `get_output_fb_index`

- **Type:** Passivity Analysis

- **Purpose:** <div align="justify">
Compute output feedback passivity index.
</div>

- **Description:** <div align="justify">
Measures how much output feedback passivity a system has.
</div>

- **Function:** rho = get_output_fb_index(sys)

---

#### 50. `get_plot_axes`

- **Type:** Plotting Utility

- **Purpose:** <div align="justify">
Extract axes from plot data.
</div>

- **Description:** <div align="justify">
Gets axes handles from an array of plot lines.
</div>

- **Function:** ax = get_plot_axes(lines)

---

#### 51. `gram`

- **Type:** System Analysis

- **Purpose:** <div align="justify">
Compute controllability/observability Gramian.
</div>

- **Description:** <div align="justify">
Calculates Gramian matrices for controllability or observability analysis.
</div>

- **Function:** W = gram(sys, type)

---

#### 52. `h2syn`

- **Type:** Optimal Control

- **Purpose:** <div align="justify">
H₂ control synthesis.
</div>

- **Description:** <div align="justify">
Designs optimal H₂ controller for given plant.
</div>

- **Function:** K = h2syn(P)

---

#### 53. `hankel_singular_values`

- **Type:** Model Reduction

- **Purpose:** <div align="justify">
Compute Hankel singular values.
</div>

- **Description:** <div align="justify">
Calculates HSVs for model order reduction analysis.
</div>

- **Function:** hsv = hankel_singular_values(sys)

---

#### 54. `hinfsyn`

- **Type:** Robust Control

- **Purpose:** <div align="justify">
H∞ control synthesis.
</div>

- **Description:** <div align="justify">
Designs optimal H∞ controller for given plant.
</div>

- **Function:** K = hinfsyn(P)

---

#### 55. `hsvd`

- **Type:** Model Reduction

- **Purpose:** <div align="justify">
Compute Hankel singular values.
</div>

- **Description:** <div align="justify">
Alias for hankel_singular_values.
</div>

- **Function:** hsv = hsvd(sys)

---

#### 56. `impulse_response`

- **Type:** Time Response

- **Purpose:** <div align="justify">
Compute impulse response.
</div>

- **Description:** <div align="justify">
Calculates system response to impulse input.
</div>

- **Function:** response = impulse_response(sys, T)

---

#### 57. `initial_response`

- **Type:** Time Response

- **Purpose:** <div align="justify">
Compute initial condition response.
</div>

- **Description:** <div align="justify">
Calculates response due to initial states (zero input).
</div>

- **Function:** response = initial_response(sys, T, x0)

---

#### 58. `input_output_response`

- **Type:** Time Response

- **Purpose:** <div align="justify">
Compute output to given input.
</div>

- **Description:** <div align="justify">
General function for computing time responses to arbitrary inputs.
</div>

- **Function:** response = input_output_response(sys, T, U)

---

#### 59. `interconnect`

- **Type:** System Interconnection

- **Purpose:** <div align="justify">
Connect multiple I/O systems.
</div>

- **Description:** <div align="justify">
Builds complex systems from interconnected components.
</div>

- **Function:** sys = interconnect(syslist, connections)

---

#### 60. `iosys_repr`

- **Type:** System Representation

- **Purpose:** <div align="justify">
Get I/O system representation.
</div>

- **Description:** <div align="justify">
Returns string describing system representation type.
</div>

- **Function:** str = iosys_repr(sys)

---

#### 61. `isctime`

- **Type:** System Property

- **Purpose:** <div align="justify">
Check if system is continuous-time.
</div>

- **Description:** <div align="justify">
Returns True if system is continuous-time, False otherwise.
</div>

- **Function:** flag = isctime(sys)

---

#### 62. `isdtime`

- **Type:** System Property

- **Purpose:** <div align="justify">
Check if system is discrete-time.
</div>

- **Description:** <div align="justify">
Returns True if system is discrete-time, False otherwise.
</div>

- **Function:** flag = isdtime(sys)

---

#### 63. `ispassive`

- **Type:** System Analysis

- **Purpose:** <div align="justify">
Check system passivity.
</div>

- **Description:** <div align="justify">
Determines whether an LTI system is passive.
</div>

- **Function:** result = ispassive(sys)

---

#### 64. `issiso`

- **Type:** System Property

- **Purpose:** <div align="justify">
Check SISO system.
</div>

- **Description:** <div align="justify">
Returns True for single-input single-output systems.
</div>

- **Function:** flag = issiso(sys)

---

#### 65. `issys`

- **Type:** System Verification

- **Purpose:** <div align="justify">
Check LTI system object.
</div>

- **Description:** <div align="justify">
(Deprecated) Verifies if object is a control system.
</div>

- **Function:** flag = issys(obj)

---

#### 66. `linearize`

- **Type:** System Transformation

- **Purpose:** <div align="justify">
Linearize nonlinear system.
</div>

- **Description:** <div align="justify">
Computes linear approximation of nonlinear system at operating point.
</div>

- **Function:** sys_lin = linearize(nlsys, xeq, ueq)

---

#### 67. `linfnorm`

- **Type:** System Norm

- **Purpose:** <div align="justify">
Compute L∞ norm.
</div>

- **Description:** <div align="justify">
Calculates peak gain of frequency response (H∞ norm).
</div>

- **Function:** gain = linfnorm(sys)

---

#### 68. `lqe`

- **Type:** Estimation

- **Purpose:** <div align="justify">
Linear quadratic estimator.
</div>

- **Description:** <div align="justify">
Designs optimal continuous-time state observer (Kalman filter).
</div>

- **Function:** [L, P] = lqe(A, G, C, QN, RN)

---

#### 69. `lqr`

- **Type:** Optimal Control

- **Purpose:** <div align="justify">
Linear quadratic regulator.
</div>

- **Description:** <div align="justify">
Designs optimal continuous-time state feedback controller.
</div>

- **Function:** [K, P] = lqr(A, B, Q, R)

---

#### 70. `lyap`

- **Type:** Algebraic Equation

- **Purpose:** <div align="justify">
Solve Lyapunov equation.
</div>

- **Description:** <div align="justify">
Solves AX + XAᵀ + Q = 0 for X.
</div>

- **Function:** X = lyap(A, Q)

---

#### 71. `mag2db`

- **Type:** Unit Conversion

- **Purpose:** <div align="justify">
Convert magnitude to decibels.
</div>

- **Description:** <div align="justify">
Converts linear magnitude to decibel (dB) scale.
</div>

- **Function:** dB = mag2db(mag)

---

#### 72. `margin`

- **Type:** Stability Analysis

- **Purpose:** <div align="justify">
Compute stability margins.
</div>

- **Description:** <div align="justify">
Calculates gain and phase margins with crossover frequencies.
</div>

- **Function:** [gm, pm, wg, wp] = margin(sys)

---

#### 73. `markov`

- **Type:** System Identification

- **Purpose:** <div align="justify">
Markov parameter estimation.
</div>

- **Description:** <div align="justify">
Estimates impulse response parameters from input-output data.
</div>

- **Function:** H = markov(Y, U, m)

---

#### 74. `minimal_realization`

- **Type:** Model Reduction

- **Purpose:** <div align="justify">
Minimal state-space realization.
</div>

- **Description:** <div align="justify">
Removes uncontrollable/unobservable states.
</div>

- **Function:** sys_min = minimal_realization(sys)

---

#### 75. `minreal`

- **Type:** Model Reduction

- **Purpose:** <div align="justify">
Minimal realization (alias).
</div>

- **Description:** <div align="justify">
Same as minimal_realization.
</div>

- **Function:** sys_min = minreal(sys)

---

#### 76. `mixsyn`

- **Type:** Robust Control

- **Purpose:** <div align="justify">
Mixed-sensitivity H∞ synthesis.
</div>

- **Description:** <div align="justify">
Designs controller using mixed sensitivity approach.
</div>

- **Function:** [K, CL] = mixsyn(P, W1, W2, W3)

---

#### 77. `modal_form`

- **Type:** System Transformation

- **Purpose:** <div align="justify">
Convert to modal form.
</div>

- **Description:** <div align="justify">
Transforms system to modal canonical form.
</div>

- **Function:** sys_modal = modal_form(sys)

---

#### 78. `model_reduction`

- **Type:** Model Reduction

- **Purpose:** <div align="justify">
Reduce model order.
</div>

- **Description:** <div align="justify">
Reduces states by elimination or truncation methods.
</div>

- **Function:** sys_red = model_reduction(sys, method)

---

#### 79. `modred`

- **Type:** Model Reduction

- **Purpose:** <div align="justify">
Model reduction (alias).
</div>

- **Description:** <div align="justify">
Same as model_reduction.
</div>

- **Function:** sys_red = modred(sys, method)

---

#### 80. `negate`

- **Type:** System Operation

- **Purpose:** <div align="justify">
Negate system output.
</div>

- **Description:** <div align="justify">
Returns system with output multiplied by -1.
</div>

- **Function:** sys_neg = negate(sys)

---

#### 81. `nichols`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Nichols plot for a system.
</div>

- **Description:** <div align="justify">
Creates Nichols chart (magnitude vs phase) of frequency response.
</div>

- **Function:** nichols(sys)

---

#### 82. `nichols_grid`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Plot Nichols chart grid.
</div>

- **Description:** <div align="justify">
Adds constant M and N circles to Nichols plot.
</div>

- **Function:** nichols_grid()

---

#### 83. `nichols_plot`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Nichols plot with modern options.
</div>

- **Description:** <div align="justify">
Enhanced version of nichols() with more formatting options.
</div>

- **Function:** nichols_plot(sys)

---

#### 84. `nlsys`

- **Type:** System Creation

- **Purpose:** <div align="justify">
Create nonlinear I/O system.
</div>

- **Description:** <div align="justify">
Defines nonlinear system using state update and output functions.
</div>

- **Function:** sys = nlsys(updfcn, outfcn, inputs, outputs, states)

---

#### 85. `norm`

- **Type:** System Analysis

- **Purpose:** <div align="justify">
Compute system norm.
</div>

- **Description:** <div align="justify">
Calculates H₂ or H∞ norm of LTI system.
</div>

- **Function:** n = norm(sys, type)

---

#### 86. `nyquist`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Nyquist plot of system.
</div>

- **Description:** <div align="justify">
Plots imaginary vs real parts of frequency response.
</div>

- **Function:** nyquist(sys)

---

#### 87. `nyquist_plot`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Modern Nyquist plot.
</div>

- **Description:** <div align="justify">
Enhanced Nyquist plot with more customization options.
</div>

- **Function:** nyquist_plot(sys)

---

#### 88. `nyquist_response`

- **Type:** Frequency Response

- **Purpose:** <div align="justify">
Compute Nyquist response data.
</div>

- **Description:** <div align="justify">
Calculates data for Nyquist plot without plotting.
</div>

- **Function:** resp = nyquist_response(sys, w)

---

#### 89. `observable_form`

- **Type:** System Transformation

- **Purpose:** <div align="justify">
Convert to observable canonical form.
</div>

- **Description:** <div align="justify">
Transforms system to observable canonical representation.
</div>

- **Function:** sys_obs = observable_form(sys)

---

#### 90. `obsv`

- **Type:** Observability

- **Purpose:** <div align="justify">
Compute observability matrix.
</div>

- **Description:** <div align="justify">
Calculates matrix to test system observability.
</div>

- **Function:** Ob = obsv(A, C)

---

#### 91. `pade`

- **Type:** Approximation

- **Purpose:** <div align="justify">
Pade delay approximation.
</div>

- **Description:** <div align="justify">
Creates rational transfer function approximating time delay.
</div>

- **Function:** sys_pade = pade(T, n)

---

#### 92. `pandas_check`

- **Type:** Utility

- **Purpose:** <div align="justify">
Check for pandas installation.
</div>

- **Description:** <div align="justify">
Returns True if pandas package is available.
</div>

- **Function:** flag = pandas_check()

---

#### 93. `parallel`

- **Type:** System Interconnection

- **Purpose:** <div align="justify">
Parallel connection of systems.
</div>

- **Description:** <div align="justify">
Connects systems with common inputs and summed outputs.
</div>

- **Function:** sys_par = parallel(sys1, sys2)

---

#### 94. `phase_crossover_frequencies`

- **Type:** Stability Analysis

- **Purpose:** <div align="justify">
Find phase crossover points.
</div>

- **Description:** <div align="justify">
Computes frequencies where phase crosses -180°.
</div>

- **Function:** wpc = phase_crossover_frequencies(sys)

---

#### 95. `phase_plane_plot`

- **Type:** Nonlinear Analysis

- **Purpose:** <div align="justify">
Plot phase plane diagram.
</div>

- **Description:** <div align="justify">
Visualizes state trajectories for 2D systems.
</div>

- **Function:** phase_plane_plot(sys, xrange, yrange)

---

#### 96. `phase_plot`

- **Type:** Nonlinear Analysis

- **Purpose:** <div align="justify">
Legacy phase plot function.
</div>

- **Description:** <div align="justify">
(Deprecated) Plots phase portraits for 2D systems.
</div>

- **Function:** phase_plot(sys, xrange, yrange)

---

#### 97. `place`

- **Type:** Control Design

- **Purpose:** <div align="justify">
Pole placement algorithm.
</div>

- **Description:** <div align="justify">
Computes feedback gain for desired closed-loop poles.
</div>

- **Function:** K = place(A, B, p)

---

#### 98. `place_acker`

- **Type:** Control Design

- **Purpose:** <div align="justify">
Pole placement using Ackermann's formula.
</div>

- **Description:** <div align="justify">
Computes state feedback gain matrix for single-input systems to place closed-loop poles at desired locations.
</div>

- **Function:** K = place_acker(A, B, poles)

---

#### 99. `place_varga`

- **Type:** Control Design

- **Purpose:** <div align="justify">
Robust pole placement method.
</div>

- **Description:** <div align="justify">
Implements Varga's algorithm for eigenvalue assignment with better numerical properties than Ackermann's method.
</div>

- **Function:** K = place_varga(A, B, poles)

---

#### 100. `pole_zero_map`

- **Type:** System Analysis

- **Purpose:** <div align="justify">
Compute pole-zero locations.
</div>

- **Description:** <div align="justify">
Calculates the positions of system poles and zeros in the complex plane.
</div>

- **Function:** [poles, zeros] = pole_zero_map(sys)

---

#### 101. `pole_zero_plot`

- **Type:** Visualization

- **Purpose:** <div align="justify">
Visualize pole-zero diagram.
</div>

- **Description:** <div align="justify">
Creates s-plane or z-plane plot showing system poles (×) and zeros (○).
</div>

- **Function:** pole_zero_plot(sys)

---

#### 102. `pole_zero_subplots`

- **Type:** Visualization

- **Purpose:** <div align="justify">
Create subplots for pole-zero diagrams.
</div>

- **Description:** <div align="justify">
Sets up figure with multiple subplots for comparing pole-zero maps.
</div>

- **Function:** ax = pole_zero_subplots(nrows, ncols)

---

#### 103. `poles`

- **Type:** System Analysis

- **Purpose:** <div align="justify">
Get system poles.
</div>

- **Description:** <div align="justify">
Returns the poles (system eigenvalues) of an LTI system.
</div>

- **Function:** p = poles(sys)

---

#### 104. `pzmap`

- **Type:** Visualization

- **Purpose:** <div align="justify">
Pole-zero plot (alias).
</div>

- **Description:** <div align="justify">
Alternative name for pole_zero_plot with identical functionality.
</div>

- **Function:** pzmap(sys)

---

#### 105. `reachable_form`

- **Type:** System Transformation

- **Purpose:** <div align="justify">
Convert to reachable canonical form.
</div>

- **Description:** <div align="justify">
Transforms system to canonical representation where controllability is evident.
</div>

- **Function:** sys_reach = reachable_form(sys)

---

#### 106. `reset_defaults`

- **Type:** Configuration

- **Purpose:** <div align="justify">
Restore default settings.
</div>

- **Description:** <div align="justify">
Resets all configuration parameters to their initial default values.
</div>

- **Function:** reset_defaults()

---

#### 107. `reset_rcParams`

- **Type:** Plot Configuration

- **Purpose:** <div align="justify">
Reset plot style defaults.
</div>

- **Description:** <div align="justify">
Restores default matplotlib rcParams settings for control system plots.
</div>

- **Function:** reset_rcParams()

---

#### 108. `rlocus`

- **Type:** Root Locus

- **Purpose:** <div align="justify">
Classic root locus plot.
</div>

- **Description:** <div align="justify">
Evans root locus showing closed-loop pole trajectories vs gain.
</div>

- **Function:** rlocus(sys)

---

#### 109. `root_locus`

- **Type:** Root Locus

- **Purpose:** <div align="justify">
Modern root locus plot.
</div>

- **Description:** <div align="justify">
Enhanced version of rlocus with more customization options.
</div>

- **Function:** root_locus(sys)

---

#### 110. `root_locus_map`

- **Type:** Root Locus

- **Purpose:** <div align="justify">
Compute root locus data.
</div>

- **Description:** <div align="justify">
Calculates root locus points without generating plot.
</div>

- **Function:** [k, poles] = root_locus_map(sys)

---

#### 111. `root_locus_plot`

- **Type:** Root Locus

- **Purpose:** <div align="justify">
Interactive root locus.
</div>

- **Description:** <div align="justify">
Creates root locus with interactive gain selection features.
</div>

- **Function:** root_locus_plot(sys)

---

#### 112. `rootlocus_pid_designer`

- **Type:** PID Design

- **Purpose:** <div align="justify">
Interactive PID design tool.
</div>

- **Description:** <div align="justify">
Graphical interface for PID tuning using root locus methods.
</div>

- **Function:** rootlocus_pid_designer(sys)

---

#### 113. `rss`

- **Type:** Random System

- **Purpose:** <div align="justify">
Create random stable system.
</div>

- **Description:** <div align="justify">
Generates continuous-time stable state-space model with random coefficients.
</div>

- **Function:** sys = rss(n)

---

#### 114. `sample_system`

- **Type:** System Conversion

- **Purpose:** <div align="justify">
Discretize continuous system.
</div>

- **Description:** <div align="justify">
Converts continuous-time system to discrete-time via sampling.
</div>

- **Function:** sysd = sample_system(sysc, Ts)

---

#### 115. `series`

- **Type:** System Interconnection

- **Purpose:** <div align="justify">
Series connection of systems.
</div>

- **Description:** <div align="justify">
Connects systems in series (cascade) configuration.
</div>

- **Function:** sys_ser = series(sys1, sys2)

---

#### 116. `set_defaults`

- **Type:** Configuration

- **Purpose:** <div align="justify">
Set module defaults.
</div>

- **Description:** <div align="justify">
Configures default parameter values for a specified module.
</div>

- **Function:** set_defaults(module, params)

---

#### 117. `similarity_transform`

- **Type:** System Transformation

- **Purpose:** <div align="justify">
Apply similarity transform.
</div>

- **Description:** <div align="justify">
Transforms state-space representation using matrix T.
</div>

- **Function:** sys_trans = similarity_transform(sys, T)

---

#### 118. `singular_values_plot`

- **Type:** Frequency Analysis

- **Purpose:** <div align="justify">
Plot singular values.
</div>

- **Description:** <div align="justify">
Creates singular value plot (sigma plot) of frequency response.
</div>

- **Function:** singular_values_plot(sys)

---

#### 119. `singular_values_response`

- **Type:** Frequency Analysis

- **Purpose:** <div align="justify">
Compute singular values.
</div>

- **Description:** <div align="justify">
Calculates singular values without generating plot.
</div>

- **Function:** sv = singular_values_response(sys, w)

---

#### 120. `sisotool`

- **Type:** Interactive Design

- **Purpose:** <div align="justify">
Single-input single-output design tool.
</div>

- **Description:** <div align="justify">
Interactive environment for SISO system analysis and design.
</div>

- **Function:** sisotool(sys)

---

#### 121. `slycot_check`

- **Type:** Utility

- **Purpose:** <div align="justify">
Check for Slycot installation.
</div>

- **Description:** <div align="justify">
Verifies if the Slycot (Python wrapper for SLICOT) numerical library is available.
</div>

- **Function:** flag = slycot_check()

---

#### 122. `solve_passivity_LMI`

- **Type:** Passivity Analysis

- **Purpose:** <div align="justify">
Passivity analysis via LMI.
</div>

- **Description:** <div align="justify">
Computes passivity indices and solves feasibility problem using Linear Matrix Inequalities.
</div>

- **Function:** [nu,rho,feas] = solve_passivity_LMI(sys)

---

#### 123. `split_tf`

- **Type:** Transfer Function

- **Purpose:** <div align="justify">
Decompose MIMO transfer function.
</div>

- **Description:** <div align="justify">
Splits MIMO transfer function matrix into individual SISO transfer functions.
</div>

- **Function:** tf_array = split_tf(tf_mimo)

---

#### 124. `ss`

- **Type:** System Creation

- **Purpose:** <div align="justify">
Create state-space model.
</div>

- **Description:** <div align="justify">
Constructs state-space system from matrices A,B,C,D with optional timebase.
</div>

- **Function:** sys = ss(A, B, C, D[, dt])

---

#### 125. `ss2io`

- **Type:** System Conversion

- **Purpose:** <div align="justify">
Convert to I/O system.
</div>

- **Description:** <div align="justify">
Transforms state-space model to input/output system object.
</div>

- **Function:** iosys = ss2io(sys[, inputs, outputs])

---

#### 126. `ss2tf`

- **Type:** System Conversion

- **Purpose:** <div align="justify">
Convert to transfer function.
</div>

- **Description:** <div align="justify">
Computes transfer function representation from state-space model.
</div>

- **Function:** tf_sys = ss2tf(sys)

---

#### 127. `ssdata`

- **Type:** System Data

- **Purpose:** <div align="justify">
Extract state-space matrices.
</div>

- **Description:** <div align="justify">
Returns A,B,C,D matrices from state-space system.
</div>

- **Function:** [A,B,C,D] = ssdata(sys)

---

#### 128. `stability_margins`

- **Type:** Stability Analysis

- **Purpose:** <div align="justify">
Compute stability margins.
</div>

- **Description:** <div align="justify">
Calculates gain margin, phase margin, and associated crossover frequencies.
</div>

- **Function:** [gm,pm,wg,wp] = stability_margins(sys)

---

#### 129. `step_info`

- **Type:** Time Response

- **Purpose:** <div align="justify">
Step response characteristics.
</div>

- **Description:** <div align="justify">
Computes metrics like rise time, settling time, overshoot from step response.
</div>

- **Function:** info = step_info(response)

---

#### 130. `step_response`

- **Type:** Time Response

- **Purpose:** <div align="justify">
Compute step response.
</div>

- **Description:** <div align="justify">
Calculates system response to unit step input.
</div>

- **Function:** response = step_response(sys, T)

---

#### 131. `summing_junction`

- **Type:** System Creation

- **Purpose:** <div align="justify">
Create summing junction.
</div>

- **Description:** <div align="justify">
Builds an I/O system representing a weighted sum of inputs.
</div>

- **Function:** summer = summing_junction(weights)

---

#### 132. `suptitle`

- **Type:** Plotting

- **Purpose:** <div align="justify">
Add figure title.
</div>

- **Description:** <div align="justify">
Creates centered title above all subplots in a figure.
</div>

- **Function:** suptitle(text)

---

#### 133. `system_norm`

- **Type:** System Analysis

- **Purpose:** <div align="justify">
Compute system norm.
</div>

- **Description:** <div align="justify">
Calculates H₂, H∞, or other system norms.
</div>

- **Function:** n = system_norm(sys, norm_type)

---

#### 134. `tf`

- **Type:** System Creation

- **Purpose:** <div align="justify">
Create transfer function.
</div>

- **Description:** <div align="justify">
Constructs transfer function from numerator/denominator polynomials.
</div>

- **Function:** sys = tf(num, den[, dt])

---

#### 135. `tf2io`

- **Type:** System Conversion

- **Purpose:** <div align="justify">
Convert TF to I/O system.
</div>

- **Description:** <div align="justify">
Transforms transfer function to input/output system object.
</div>

- **Function:** iosys = tf2io(tf_sys)

---

#### 136. `tf2ss`

- **Type:** System Conversion

- **Purpose:** <div align="justify">
Convert to state-space.
</div>

- **Description:** <div align="justify">
Computes state-space realization from transfer function.
</div>

- **Function:** ss_sys = tf2ss(tf_sys)

---

#### 137. `tfdata`

- **Type:** System Data

- **Purpose:** <div align="justify">
Extract TF coefficients.
</div>

- **Description:** <div align="justify">
Returns numerator and denominator polynomials from transfer function.
</div>

- **Function:** [num, den] = tfdata(sys)

---

#### 138. `time_response_plot`

- **Type:** Visualization

- **Purpose:** <div align="justify">
Plot time responses.
</div>

- **Description:** <div align="justify">
Creates standardized plots for time response data.
</div>

- **Function:** time_response_plot(response)

---

#### 139. `timebase`

- **Type:** System Property

- **Purpose:** <div align="justify">
Get system timebase.
</div>

- **Description:** <div align="justify">
Returns sampling time for discrete systems or 'continuous' flag.
</div>

- **Function:** tb = timebase(sys)

---

#### 140. `unwrap`

- **Type:** Signal Processing

- **Purpose:** <div align="justify">
Phase unwrapping.
</div>

- **Description:** <div align="justify">
Removes 2π phase jumps to create continuous phase plot.
</div>

- **Function:** phi_unwrapped = unwrap(phi)

---

#### 141. `use_fbs_defaults`

- **Type:** Configuration

- **Purpose:** <div align="justify">
Set FBS-style defaults.
</div>

- **Description:** <div align="justify">
Configures plotting defaults matching Feedback Systems conventions.
</div>

- **Function:** use_fbs_defaults()

---

#### 142. `use_legacy_defaults`

- **Type:** Configuration

- **Purpose:** <div align="justify">
Restore legacy defaults.
</div>

- **Description:** <div align="justify">
Sets defaults to match specified older version.
</div>

- **Function:** use_legacy_defaults(version)

---

#### 143. `use_matlab_defaults`

- **Type:** Configuration

- **Purpose:** <div align="justify">
Set MATLAB-style defaults.
</div>

- **Description:** <div align="justify">
Configures plotting defaults to match MATLAB's control toolbox.
</div>

- **Function:** use_matlab_defaults()

---

#### 144. `white_noise`

- **Type:** Signal Generation

- **Purpose:** <div align="justify">
Generate white noise.
</div>

- **Description:** <div align="justify">
Creates white noise signal with specified power spectral density.
</div>

- **Function:** [u,t] = white_noise(T, intensity)

---

#### 145. `zeros`

- **Type:** System Analysis

- **Purpose:** <div align="justify">
Get system zeros.
</div>

- **Description:** <div align="justify">
Returns transmission zeros of LTI system.
</div>

- **Function:** z = zeros(sys)

---

#### 146. `zpk`

- **Type:** System Creation

- **Purpose:** <div align="justify">
Create zero-pole-gain model.
</div>

- **Description:** <div align="justify">
Constructs system from zeros, poles and gain factor.
</div>

- **Function:** sys = zpk(z, p, k[, dt])

---
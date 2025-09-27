# Step Response

## Introduction  
The **step response** is the output of a system when the input is a unit step signal.  

- A **unit step input** is defined as:  

\[
u(t) =
\begin{cases}
0, & t < 0 \\
1, & t \geq 0
\end{cases}
\]

- The step response shows how a system’s output changes over time when the input suddenly jumps from zero to one, often modeled as a Heaviside step function. It is widely used in control engineering because it represents real situations like turning on a motor or applying a sudden force. By studying the step response, either in open-loop or closed-loop, we can evaluate key properties such as stability, speed, overshoot, settling time, and steady-state accuracy, which are essential for understanding and designing control systems.


---

## 1. First-Order Systems  
Standard transfer function of a first-order system:  

\[
G(s) = \frac{K}{\tau s + 1}
\]

where:  
- \(K\) = system gain  
- \(\tau\) = time constant  

- Step response:  

\[
y(t) = K \left(1 - e^{-\tfrac{t}{\tau}}\right), \quad t \geq 0
\]

- Key idea:  
  - The **time constant \(\tau\)** defines how fast the system reacts.  
  - At \(t = \tau\), the response reaches about **63% of the final value**.  
  - As \(t \to \infty\), \(y(t) \to K\). 
  
<p align="center">
  <img src="pic3.jpg" alt="first-order system plot" width="500"/>
</p>


---

## 2. Second-Order Systems  
Standard transfer function of a second-order system:  

\[
G(s) = \frac{\omega_n^2}{s^2 + 2\zeta \omega_n s + \omega_n^2}
\]

where:  
- \(\omega_n\) = natural frequency  
- \(\zeta\) = damping ratio  

- The shape of the step response depends on the damping ratio:  

**a) Overdamped (\(\zeta > 1\))**
- Two distinct real poles.  
- Slow response, no oscillations.  

**b) Critically Damped (\(\zeta = 1\))**
- Repeated real pole.  
- Fastest possible response without oscillation.  

**c) Underdamped (\(0 < \zeta < 1\))**
- Complex conjugate poles.  
- Oscillatory response with overshoot.  

**d) Undamped (\(\zeta = 0\))**
- Pure sinusoidal oscillation, never settles. 

<p align="center">
  <img src="pic4.jpg" alt="different damping ratios" width="500"/>
</p>


---

### Step Response Characteristics (for 2nd-order systems)

For an **underdamped second-order system** \((0 < \zeta < 1)\), the step response has several important characteristics:


<p align="center">
  <img src="pic1.jpg" alt="step response characteristics" width="500"/>
</p>

---

#### 1) Rise Time \((t_r)\)  
- **Definition**: Time for the response to go from 0 to 100% of the final value (sometimes 10% → 90%).  

---

#### 2) Peak Time \((t_p)\)  
- **Definition**: Time at which the first peak (maximum value) of the response occurs.  
- Formula:  

\[
t_p = \frac{\pi}{\omega_d}
\]

---

#### 3) Maximum Overshoot \((M_p)\)  
- **Definition**: The amount by which the response exceeds the final value, relative to the final value.  
- Formula:  

\[
M_p = e^{-\tfrac{\zeta \pi}{\sqrt{1-\zeta^2}}} \times 100\%
\]

This depends only on the damping ratio \(\zeta\).  

---

#### 4) Settling Time \((t_s)\)  
- **Definition**: The time required for the response to remain within a certain error band (±2% or ±5%) of the final value.  
- Approximation formulas:  

For 2% criterion:  
\[
t_s \approx \frac{4}{\zeta \omega_n}
\]

For 5% criterion:  
\[
t_s \approx \frac{3}{\zeta \omega_n}
\]

## Example — Underdamped Second-Order Step Response

### Problem Setup
We analyze a standard second-order system with natural frequency and damping ratio:
- \( \omega_n = 5 \ \text{rad/s} \)
- \( \zeta = 0.3 \)  (underdamped)

The (closed-loop) transfer function is
\[
G(s) = \frac{\omega_n^2}{s^2 + 2\zeta \omega_n s + \omega_n^2}
     = \frac{25}{s^2 + 3s + 25}.
\]

**Goal**: compute the key step-response metrics (rise time, peak time, maximum overshoot, settling time) and verify them by simulation.

---

#### Step 1) Modeling
- This is already in second-order standard form.
- For a unit step input, the final value is \(1\) (unity DC gain in the chosen form).

---

#### Step 2) Analytical Calculations
First define the damped natural frequency:
\[
\omega_d = \omega_n \sqrt{1 - \zeta^2}
= 5 \sqrt{1-0.3^2}
= 5 \sqrt{0.91}
\approx 4.77 \ \text{rad/s}.
\]

**Peak Time (\(t_p\))**
\[
t_p = \frac{\pi}{\omega_d} \approx \frac{\pi}{4.77} \approx 0.659 \ \text{s}.
\]

**Maximum Overshoot (\(M_p\))**
\[
M_p = e^{-\tfrac{\zeta \pi}{\sqrt{1-\zeta^2}}} \times 100\%
= e^{-\tfrac{0.3 \pi}{\sqrt{0.91}}}\times 100\%
\approx 37.2\%.
\]

**Settling Time (\(t_s\), 2% criterion)**
\[
t_s \approx \frac{4}{\zeta \omega_n}
= \frac{4}{0.3\times 5}
= \frac{4}{1.5}
\approx 2.67 \ \text{s}.
\]

**Rise Time (\(t_r\), 0→100% convention for underdamped)**
Let \( \beta = \tan^{-1}\!\big(\tfrac{\sqrt{1-\zeta^2}}{\zeta}\big) \).
Then one common expression is
\[
t_r = \frac{\pi - \beta}{\omega_d},
\qquad
\beta = \tan^{-1}\!\left(\frac{\sqrt{0.91}}{0.3}\right)
\approx \tan^{-1}(3.18) \approx 1.265 \ \text{rad},
\]
\[
t_r \approx \frac{\pi - 1.265}{4.77} \approx \frac{1.877}{4.77} \approx 0.39 \ \text{s}.
\]

---

#### Step 3) MATLAB Verification

```matlab
% Parameters
zeta = 0.3;
wn   = 5;

% Transfer function: G(s) = wn^2 / (s^2 + 2*zeta*wn*s + wn^2)
num = wn^2;
den = [1, 2*zeta*wn, wn^2];
sys = tf(num, den);

% Step response and basic plot
figure; 
[y,t] = step(sys);
plot(t, y, 'LineWidth', 1.5); grid on; hold on;
xlabel('Time (s)'); ylabel('Output');
title('Step Response: \zeta=0.3, \omega_n=5 rad/s');
yline(1, '--'); % final value

% Extract step-response metrics (MATLAB uses standard conventions)
S = stepinfo(sys);    % contains RiseTime, SettlingTime, Overshoot, PeakTime, etc.

% Mark key metrics on the plot (if available from stepinfo)
if isfield(S, 'PeakTime') && ~isempty(S.PeakTime)
    [~, idxp] = min(abs(t - S.PeakTime));
    plot(S.PeakTime, y(idxp), 'o', 'MarkerSize', 6);
    text(S.PeakTime, y(idxp), sprintf('  Peak (t_p=%.3fs)', S.PeakTime));
end

if isfield(S, 'SettlingTime') && ~isempty(S.SettlingTime)
    xline(S.SettlingTime, ':', sprintf(' t_s=%.3fs', S.SettlingTime));
end

% Print metrics to Command Window
fprintf('--- Analytical (approx) ---\n');
wd   = wn*sqrt(1 - zeta^2);
tp   = pi/wd;
Mp   = exp(-(zeta*pi)/sqrt(1 - zeta^2))*100;
ts2  = 4/(zeta*wn);
beta = atan(sqrt(1 - zeta^2)/zeta);
tr   = (pi - beta)/wd;

fprintf('wd = %.4f rad/s\n', wd);
fprintf('t_p ≈ %.4fs\n', tp);
fprintf('M_p ≈ %.1f%%\n', Mp);
fprintf('t_s (2%%) ≈ %.4fs\n', ts2);
fprintf('t_r (0-100%%) ≈ %.4fs\n\n', tr);

fprintf('--- MATLAB stepinfo ---\n');
disp(S)

``` 

<p align="center">
  <img src="matlab plot.svg" alt="matlab plot" width="600"/>
</p>


---

## Conclusion  

The step response is one of the most fundamental tools for analyzing dynamical systems.  
- For **first-order systems**, it shows how the time constant controls the speed of the exponential rise.  
- For **second-order systems**, the damping ratio and natural frequency determine whether the system is oscillatory, how much overshoot it has, and how fast it settles.  
- Key performance measures such as **rise time, peak time, overshoot, and settling time** provide a clear way to compare systems and design controllers that meet specifications.  
- Analytical formulas give useful approximations, while simulation tools like **MATLAB** confirm results and handle more complex cases.  

In practice, step response analysis connects theory to real-world performance, helping engineers ensure systems are both **stable** and **responsive**.  

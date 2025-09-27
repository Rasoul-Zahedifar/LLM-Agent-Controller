# Pole Placement

## Introduction
Controllers can also be designed directly in the **frequency-domain** using the transfer function of the plant.  
Rather than working with state-space matrices and algebraic formulas, this approach uses the **pole–zero structure** of the system to guide controller design.  

- The **closed-loop poles** determine system behavior (stability, damping, speed).  
- The **root locus method** shows how the closed-loop poles move as the feedback gain \(K\) varies.  
- By adding controller poles or zeros, we can shape the root locus so that it passes through desired pole locations.

In the following example, we will analyze a third-order unity-feedback system and determine the feedback gain \(K\) to achieve a desired damping ratio using the root locus method.

---

## Review of Transfer Functions

- **LTI system (SISO).**  
  A single-input, single-output linear time-invariant system is described by  
  \[
  G(s) = \frac{N(s)}{D(s)},
  \]
  where  
  - \(N(s)\): numerator polynomial (zeros of the system),  
  - \(D(s)\): denominator polynomial (poles of the system).  

- **Feedback with controller.**  
  With a controller \(C(s)\), the open-loop transfer function becomes  
  \[
  G_{OL}(s) = C(s)G(s).
  \]  

- **Closed-loop system (unity feedback).**  
  The closed-loop transfer function is  
  \[
  T(s) = \frac{C(s)G(s)}{1 + C(s)G(s)}.
  \]  
  Its poles are the roots of  
  \[
  1 + C(s)G(s) = 0,
  \]  
  which is called the **characteristic equation**.

- **Interpretation.**  
  - The **location of closed-loop poles** determines stability, damping ratio, and transient speed.  
  - By varying the controller gain \(K\) (for example, \(C(s)=K\)), we can move the poles along predictable paths, visualized by the **root locus**.  

---

## Root Locus Basics

The **root locus** is a graphical method to visualize how the **closed-loop poles** of a system move as a feedback gain \(K\) varies from 0 to \(\infty\).

- **Characteristic equation (unity feedback):**
  \[
  1 + K G(s) = 0.
  \]
  The root locus is the set of all solutions \(s\) to this equation as \(K\) varies.


### Key Properties

1. **Starting and ending points**  
   - The locus starts at the open-loop **poles** of \(G(s)\) when \(K = 0\).  
   - The locus ends at the open-loop **zeros** of \(G(s)\) as \(K \to \infty\).  
   - If there are more poles than zeros, the extra branches go to infinity along asymptotes.

2. **Symmetry**  
   The root locus is always symmetric about the real axis.

3. **Number of branches**  
   Equal to the number of open-loop poles.

4. **Asymptotes**  
   When poles exceed zeros, branches tend to infinity along asymptotes defined by
   \[
   \theta = \frac{(2k+1)\pi}{n-m}, \quad k = 0,1,\dots,(n-m-1),
   \]
   where \(n =\) number of poles, \(m =\) number of zeros.

5. **Real-axis segments**  
   A point on the real axis belongs to the root locus if the total number of real poles and zeros to its right is odd.

6. **Breakaway and break-in points**  
   Multiple branches may leave (break away) or meet (break in) along the real axis. These points are determined by solving
   \[
   \frac{dK}{ds} = 0
   \]
   and indicate where the branches diverge or converge.

7. **Angle condition**  
   A point \(s\) is on the root locus if the phase of \(G(s)\) satisfies
   \[
   \angle G(s) = (2k+1)\pi, \quad k \in \mathbb{Z}.
   \]

8. **Magnitude condition**  
   For each point on the locus, the gain is
   \[
   K = \frac{1}{|G(s)|}.
   \]

---

### Pole Placement via Root Locus

The root locus method is a graphical technique in control theory used to analyze and design feedback systems. It illustrates how the closed-loop poles of a system move in the complex plane as a system parameter, typically the controller gain \(K\), is varied. By examining these trajectories, we can determine how different gain values affect system stability and transient response.

#### Concept
The location of closed-loop poles directly determines the behavior of a system:
- **Poles on the left half-plane (LHP):** Stable response.
- **Poles on the right half-plane (RHP):** Unstable response.
- **Poles near the imaginary axis:** Slower response with oscillations.
- **Poles further left in LHP:** Faster, more stable response.

The design goal in pole placement is to adjust the system gain \(K\) such that the closed-loop poles lie in desirable locations that meet performance criteria such as:
- Settling time
- Overshoot
- Damping ratio
- Natural frequency

#### Procedure
1. **Obtain the open-loop transfer function**  
   \[
   G(s)H(s) = \frac{N(s)}{D(s)}
   \]

2. **Construct the root locus plot**  
   Plot the trajectory of closed-loop poles as \(K\) varies from 0 to \(\infty\).

3. **Select desired pole locations**  
   Based on performance specifications, choose points on the root locus that correspond to acceptable damping ratio and natural frequency. When desired poles are complex, they appear as conjugate pairs \(s = \sigma \pm j\omega\), and both must be considered when selecting gain and ensuring proper damping ratio.

4. **Determine the corresponding gain \(K\)**  
   For the chosen pole locations, compute the gain that satisfies the characteristic equation:
   \[
   1 + K G(s)H(s) = 0
   \]
   > **Note:** The selected gain \(K\) must keep all closed-loop poles in the left half-plane (LHP) to ensure stability. This range can be determined using the root locus and checking imaginary-axis crossings.


5. **Verify system response**  
   Ensure that the resulting closed-loop system meets stability and performance requirements.

#### Example
For a second-order system:
\[
G(s) = \frac{K}{s(s+2)}
\]

The root locus shows how poles move as \(K\) increases. By selecting pole locations with a damping ratio \(\zeta \approx 0.7\), the designer can achieve a balance between fast response and limited overshoot. In the root locus plot (see figure below), the damping ratio line at angle \(\theta = \cos^{-1}(\zeta)\) is shown, and the intersection with the locus indicates the desired pole locations.

---

### Controller Design using Root Locus

In many practical systems, simply adjusting the proportional gain is not sufficient to achieve the desired performance specifications.  
The root locus provides a systematic way to design additional controllers (compensators) that shape the closed-loop pole locations.  
By analyzing the trajectory of poles, one can determine whether adding zeros or poles to the open-loop transfer function can shift the locus into more favorable regions of the complex plane.

Typical approaches include:

- **Proportional-Derivative (PD) Compensation**  
  Adding a zero to the system moves the root locus toward the left half-plane, improving transient response and stability.

- **Proportional-Integral (PI) Compensation**  
  Adding a pole at the origin increases system type and eliminates steady-state error for certain inputs, while the accompanying zero influences the locus shape.

- **Lead Compensation**  
  Introduces a zero and a nearby pole to provide phase lead. This increases stability margins and helps meet rise time and overshoot requirements.

- **Lag Compensation**  
  Introduces a pole and a nearby zero to provide phase lag. This reduces steady-state error without significantly affecting transient response.

The design process typically involves the following steps:
1. Plot the root locus of the uncompensated system.  
2. Evaluate system performance relative to design requirements.  
3. Add compensator poles and/or zeros to reshape the root locus.  
4. Adjust gain to place closed-loop poles at desired locations.  

This methodology highlights the flexibility of the root locus technique: it not only shows how poles move with gain but also how modifications to the open-loop dynamics influence the closed-loop behavior.

---

### Example: Step-by-Step Root Locus Analysis

Consider the unity-feedback system with open-loop transfer function:

\[
G(s)H(s) = \frac{K}{s(s+1)(s+2)}
\]


#### 1. System Parameters (Poles and Zeros)

The open-loop poles and zeros define the foundation of the root locus.

- **Open-loop Poles (P):**  
  \( n = 3 \) poles at \( s = 0, \, s = -1, \, s = -2 \).  
- **Open-loop Zeros (Z):**  
  \( m = 0 \) finite zeros.  
- **Number of Root Locus Branches:**  
  \( n - m = 3 \) branches.


#### 2. Root Locus Segments on the Real Axis

A point on the real axis belongs to the root locus if the total number of poles and zeros to its right is odd.

- **On the Locus:**  
  1. Between \( s = 0 \) and \( s = -1 \) (1 pole to the right).  
  2. For \( s < -2 \) (3 poles to the right).  
- **Not on the Locus:**  
  1. For \( s > 0 \).  
  2. Between \( s = -1 \) and \( s = -2 \) (2 poles to the right).  


#### 3. Asymptotes of the Root Locus

Since \( n - m = 3 \), there are three asymptotes.

- **Centroid (\( σ_a \)):**

\[
\sigma_a = \frac{\sum \text{Poles} - \sum \text{Zeros}}{n - m} 
= \frac{(0) + (-1) + (-2)}{3} 
= -1
\]

- **Angles (\( ϕ_a \)):**

\[
\phi_a = \frac{(2k + 1)180^\circ}{n - m}, \quad k = 0,1,2
\]

- \( k = 0: \phi_a = 60^\circ \)  
- \( k = 1: \phi_a = 180^\circ \)  
- \( k = 2: \phi_a = 300^\circ \) (or \( -60^\circ \))  


#### 4. Breakaway Point Calculation

The characteristic equation is:

\[
1 + G(s)H(s) = 0 \quad \Rightarrow \quad K = -\big(s^3 + 3s^2 + 2s\big)
\]

Breakaway points occur where \( \frac{dK}{ds} = 0 \):

\[
\frac{dK}{ds} = -(3s^2 + 6s + 2) = 0
\]

Solving:

\[
s = -1 \pm 0.577
\]

- \( s_1 \approx -0.423 \) (valid, lies between 0 and –1).  
- \( s_2 \approx -1.577 \) (not on a valid segment).  

Thus, the valid breakaway point is \( s \approx -0.423 \).  


#### 5. Imaginary Axis Crossing (Stability Boundary)

Substitute \( s = j\omega \) into the characteristic equation:

\[
K = -(s^3 + 3s^2 + 2s) \quad \Rightarrow \quad K = 3\omega^2 + j(\omega^3 - 2\omega)
\]

For crossing, the imaginary part must be zero:

\[
\omega^3 - 2\omega = 0 \quad \Rightarrow \quad \omega(\omega^2 - 2) = 0
\]

- \( \omega = 0 \) (corresponds to \( K = 0 \))  
- \( \omega = \pm \sqrt{2} \)  

At \( \omega = \pm \sqrt{2} \):

\[
K = 3\omega^2 = 3 \times 2 = 6
\]

Hence, the system is **marginally stable** at \( s = \pm j\sqrt{2} \) when \( K = 6 \).  
The closed-loop system is stable for:

\[
0 < K < 6
\]

##### Root Locus Illustration

The following figure shows the root locus for the system \(G(s)H(s) = \frac{K}{s(s+1)(s+2)}\):

- Open-loop poles are marked with ×  
- Closed-loop poles move along the locus as \(K\) varies  
- The breakaway point and the intersection with the desired damping line are indicated


  <p align="center">
    <img src="root_lucas.png" alt="state space" width="800"/>
  </p>


#### 6. Pole Placement for Desired Damping Ratio (ζ)

Suppose the desired damping ratio is \( \zeta = 0.5 \).

- **Required Angle:**  

\[
\beta = \cos^{-1}(\zeta) = \cos^{-1}(0.5) = 60^\circ
\]

- **Pole Locations:**  
  By intersecting the root locus with the \( 60^\circ \) line, the desired poles are approximately:

\[
s \approx -0.33 \pm j0.58
\]

- **Required Gain (K):**  

\[
K = |s| \cdot |s+1| \cdot |s+2|
\]

Substituting \( s = -0.33 + j0.58 \) (or the conjugate), we get:

\[
K \approx 1.05
\]

**Final Result:**  
Setting the controller gain to \( K \approx 1.05 \) places the closed-loop poles at the desired complex-conjugate locations, ensuring \( \zeta = 0.5 \).

---

## Conclusion

The root locus method is a powerful tool for **pole placement in the frequency domain**, allowing designers to visualize and shape the closed-loop response of a system.  

Key points from the Pole–Zero / Root Locus approach:  

1. **Closed-loop poles determine system behavior** — stability, damping, and transient response.  
2. **Root locus plots** show how poles move as the feedback gain \(K\) varies, helping identify feasible gains for desired performance.  
3. **Breakaway points, asymptotes, and intersections with damping lines** provide guidance for selecting appropriate pole locations.  
4. **Controller design using compensators** (PD, PI, lead, or lag) can reshape the root locus to meet specific performance requirements.  

By combining transfer-function analysis with graphical visualization, the root locus method offers both insight and practical guidance, enabling engineers to place poles effectively while maintaining system stability and desired dynamic behavior.

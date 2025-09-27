# Ackermann's Formula

## Introduction
Controllers shape a system's behavior so the **closed-loop response** satisfies design goals such as stability, response speed, and damping.

A common approach is **state-feedback control**
\[
u(t)=r(t)-Kx(t),
\]
which places the closed-loop dynamics at the eigenvalues of \(A-BK\). This lets you change closed-loop poles (and thus speed and damping) without altering the plant, **provided the pair \((A,B)\) is controllable**.

<p align="center">
  <img src="acker_introduction.png" alt="Illustration of state-feedback moving closed-loop poles" width="600"/>
</p>

---

## Review of state-space representation
- **Model**
  \[
  \dot{x}(t)=Ax(t)+Bu(t),\qquad y(t)=Cx(t)+Du(t),
  \]
  where \(x\in\mathbb{R}^n\), \(u\in\mathbb{R}^m\), \(y\in\mathbb{R}^p\), and \(I\) is the \(n\times n\) identity.

- **Input–output form (SISO).**  For single-input, single-output systems (\(m=p=1\)):
  \[
  G(s)=C(sI-A)^{-1}B+D
  =\frac{C\,\operatorname{adj}(sI-A)\,B}{\det(sI-A)}+D.
  \]
  The denominator \(\det(sI-A)\) is the **characteristic polynomial** of \(A\); its roots are the system poles unless cancellations occur.

- **Special case (SISO, \(D=0,\,C=1\)).**  
  For a single-input, single-output system with \(D=0\) and \(C=1\), the state-space model can be illustrated as follows:

  <p align="center">
    <img src="state_space.png" alt="state space" width="400"/>
  </p>

---

## Controllability
\((A,B)\) is **controllable** if we can move \(x(t)\) from any initial state to any final state in finite time with a suitable input.
- **Controllability matrix.**
  \[
  W_c=[\,B\ \ AB\ \ A^2B\ \ \dots\ \ A^{n-1}B\,].
  \]
  If \(\mathrm{rank}(W_c)=n\), the pair \((A,B)\) is controllable.  

---

## Pole Placement Problem
Choose \(K\) so that the closed-loop characteristic polynomial equals a designer-chosen one:
  \[
  \Delta_{\text{new}}(s)=\prod_{i=1}^n (s-p_i)
  = s^n+\alpha_{n-1}s^{n-1}+\cdots+\alpha_0,
  \]
- where \(\{p_i\}\) are the desired pole locations.
- Here, \(\Delta_{\text{new}}(s)\) is the **desired closed-loop characteristic polynomial**, whose roots are exactly the poles we want the system to have.

---

## Ackermann’s Method (with Formula)

Ackermann’s method gives a **direct closed-form** way to compute the state-feedback gain \(K\) for **SISO** controllable systems so that the closed-loop poles match a desired set.  
It avoids solving systems of equations or trial-and-error, and is simple enough for hand or small script calculations.


**Step 1. Desired polynomial.**  
If the system order is \(n\) and the desired poles are \(p_1,\dots,p_n\), define the polynomial
\[
\varphi(s)=(s-p_1)(s-p_2)\cdots(s-p_n)
= s^n+\alpha_{n-1}s^{n-1}+\cdots+\alpha_1 s+\alpha_0.
\]


**Step 2. Substitute \(A\) for \(s\).**  
\[
\varphi(A)=A^n+\alpha_{n-1}A^{n-1}+\cdots+\alpha_1 A+\alpha_0 I,
\]
where \(I\) is the \(n\times n\) identity.  
This works because by the Cayley–Hamilton theorem, any polynomial in \(A\) can be written as a linear combination of \(\{I, A, \dots, A^{n-1}\}\).


**Step 3. Build the controllability matrix.**
\[
W_c=\big[\,B\ \ AB\ \ A^2B\ \ \dots\ \ A^{n-1}B\,\big].
\]
For SISO, \(W_c\in\mathbb{R}^{n\times n}\). If \(\mathrm{rank}(W_c)=n\), then \((A,B)\) is controllable and \(W_c\) is invertible.


**Step 4. Ackermann’s formula (SISO).**  
\[
K^{\mathsf T}=\underbrace{[\,0\ \cdots\ 0\ 1\,]}_{\text{selector row}}\;W_c^{-1}\;\varphi(A).
\]

- The selector row picks out the correct linear combination in \(W_c^{-1}\) to yield \(K^{\mathsf T}\).  
- You may also see the formula written as
  \[
  K^{\mathsf T}=[\,0\ \cdots\ 0\ 1\,]\,W_c^{-1}\,\Delta_{\text{new}}(A),
  \]
  where \(\Delta_{\text{new}}(s)=\varphi(s)\) is the desired polynomial.

---

## Example

Consider the SISO system
\[
A=\begin{bmatrix}0&1\\-2&-3\end{bmatrix},\qquad
B=\begin{bmatrix}0\\1\end{bmatrix},\qquad
u=-Kx,\; K=\begin{bmatrix}k_1&k_2\end{bmatrix}.
\]

#### Step 1 — Choose desired poles and polynomial.
Pick closed-loop poles at \(-2\) and \(-4\). Then
\[
\varphi(s)=(s+2)(s+4)=s^2+6s+8.
\]

#### Step 2 — Build controllability matrix and check rank.
\[
AB=\begin{bmatrix}0&1\\-2&-3\end{bmatrix}\begin{bmatrix}0\\1\end{bmatrix}
=\begin{bmatrix}1\\-3\end{bmatrix}.
\]
\[
W_c=[\,B\;AB\,]=\begin{bmatrix}0&1\\1&-3\end{bmatrix},
\qquad \det(W_c)=-1\neq0 \;\Rightarrow\; \mathrm{rank}(W_c)=2.
\]
So the system is controllable.

#### Step 3 — Compute \(\varphi(A)=A^2+6A+8I\).
\[
A^2=\begin{bmatrix}-2&-3\\6&7\end{bmatrix},
\]
\[
\varphi(A)=A^2+6A+8I
=\begin{bmatrix}-2&-3\\6&7\end{bmatrix}
+\begin{bmatrix}0&6\\-12&-18\end{bmatrix}
+\begin{bmatrix}8&0\\0&8\end{bmatrix}
=\begin{bmatrix}6&3\\-6&-3\end{bmatrix}.
\]

#### Step 4 — Apply Ackermann’s formula (SISO).
\[
W_c^{-1}=\frac{1}{-1}\begin{bmatrix}-3&-1\\-1&0\end{bmatrix}
=\begin{bmatrix}3&1\\1&0\end{bmatrix}.
\]
\[
K^{\mathsf T}=[\,0\;1\,]W_c^{-1}\varphi(A).
\]

First multiply:
\[
[\,0\;1\,]W_c^{-1}=[\,1\;0\,],\qquad
[\,1\;0\,]\varphi(A)=[\,6\;3\,].
\]

So
\[
K=\begin{bmatrix}6&3\end{bmatrix}.
\]

#### Step 5 — Verify the closed-loop characteristic.
\[
A_{\text{CL}} = A-BK
=\begin{bmatrix}0&1\\-2&-3\end{bmatrix}
-\begin{bmatrix}0\\1\end{bmatrix}\begin{bmatrix}6&3\end{bmatrix}
=\begin{bmatrix}0&1\\-8&-6\end{bmatrix}.
\]

\[
\det(sI - A_{\text{CL}}) = s^2 + 6s + 8
\;\;\Rightarrow\;\;
\text{poles at } -2, -4 \; \text{(as designed)}.
\]

---

### MATLAB — Method 1: Manual Ackermann (matrix formula)

  This code explicitly carries out all the mathematical steps (building the controllability matrix \(W_c\), computing \(\varphi(A)\), and applying the formula) to calculate the gain \(K\).  


```matlab
% System
A = [0 1; -2 -3];
B = [0; 1];

% Desired poles and polynomial: (s+2)(s+4) = s^2 + 6 s + 8
p_des = [-2 -4];
alpha = [6 8];  % [alpha_{n-1}, alpha_0] for s^2 + 6 s + 8

% Controllability
Wc = [B, A*B];
assert(rank(Wc)==2, 'System not controllable');

% phi(A) = A^2 + 6A + 8I
phiA = A^2 + alpha(1)*A + alpha(2)*eye(2);

% Ackermann (SISO): K^T = [0 1] * inv(Wc) * phi(A)
% Use backslash for numerical stability instead of explicit inv
K = [0 1] * (Wc \ phiA);
disp('K (manual Ackermann) ='), disp(K)     % expected [6 3]

% Closed-loop check
Acl = A - B*K;
cl_charpoly = poly(Acl);     % -> [1 6 8] for s^2 + 6 s + 8
disp('Closed-loop char poly ='), disp(cl_charpoly)
```
### MATLAB — Method 2: Using built-in acker

  This code uses MATLAB’s built-in `acker` function to achieve the same result more quickly and reliably.  

```matlab
% System
A = [0 1; -2 -3];
B = [0; 1];

% Desired poles
p_des = [-2 -4];

% Ackermann via toolbox (Control System Toolbox required)
K_acker = acker(A, B, p_des);
disp('K (acker) ='), disp(K_acker)

% Closed-loop check
Acl2 = A - B*K_acker;
disp('Closed-loop char poly (acker) ='), disp(poly(Acl2))  % should be [1 6 8]

```

---

## Observability and Observer Design via Ackermann’s Formula

So far we designed a **state-feedback controller** using Ackermann’s formula, which requires controllability.  
Similarly, if we cannot measure all states directly, we may design a **state observer** (estimator) to reconstruct \(x(t)\) from the output \(y(t)\).  
The **observer poles** can also be placed at desired locations using a dual version of Ackermann’s formula.


### Step 1 — Observability

A system \((A,C)\) is **observable** if, given the output \(y(t)\) over a finite time interval, we can uniquely determine the initial state \(x(0)\).  

- **Observability matrix:**
\[
W_o =
\begin{bmatrix}
C \\ CA \\ CA^2 \\ \vdots \\ CA^{n-1}
\end{bmatrix}.
\]
- If \(\mathrm{rank}(W_o)=n\), the system is observable.


### Step 2 — Observer design problem

We want a **Luenberger observer** of the form
\[
\dot{\hat{x}} = A\hat{x} + Bu + L(y - C\hat{x}),
\]
so that the **estimation error** \(e = x - \hat{x}\) decays to zero with dynamics
\[
\dot{e} = (A - LC)e.
\]

The goal is to choose \(L\) such that the eigenvalues of \(A-LC\) match desired observer poles.


### Step 3 — Ackermann’s formula for observer

By **duality** (controller ↔ observer), the observer gain is
\[
L^\mathsf{T} = \underbrace{[\,0\ \cdots\ 0\ 1\,]}_{\text{selector row}}\; W_o^{-1}\;\varphi(A^\mathsf{T}),
\]
where

- \(W_o\) is the observability matrix,  
- \(\varphi(s)\) is the desired characteristic polynomial for the observer,  
- \(A^\mathsf{T}\) is the transpose of \(A\).  

This is analogous to the state-feedback formula:
\[
K^\mathsf{T} = [0\ \cdots\ 0\ 1]\, W_c^{-1}\, \varphi(A).
\]


### Step 4 — Notes

- Place observer poles **faster** than controller poles (more negative real part) for rapid error convergence.  
- Just like with Ackermann for controllers, this method is exact for small systems but can be numerically sensitive for large \(n\).  
- MATLAB built-in functions `acker(A', C', p_des)'` or `place(A', C', p_des)'` implement the observer formula directly.


---

## Conclusion — A Direct Approach to Pole Placement

Ackermann's formula offers a direct and elegant solution to the **pole placement problem** for single-input, single-output (SISO) systems. Instead of solving a complex system of equations, it provides a straightforward, closed-form expression for the state-feedback gain \(K\).

The method's power lies in its ability to directly link your **desired closed-loop pole locations**—which determine the system's speed and damping—to the required feedback gain. This is achieved by combining the **desired characteristic polynomial** with the system's **controllability matrix**.

While the formula is perfect for understanding the fundamentals of pole placement and for smaller-scale projects, for larger or numerically sensitive systems, it's best to rely on robust computational tools like MATLAB's `acker` or `place` functions. Ultimately, Ackermann's method serves as a crucial conceptual bridge, demystifying how state feedback reshapes a system's dynamics to achieve a desired performance.

# Ackermann's Formulas
## Introduction
Controllers are used to shape how a system behaves, so the **closed-loop response** meets goals like stability, speed, and damping.

A common method is **state feedback control**, where \( u(t) = r(t) - Kx(t) \). Adjusting the gain \( K \) moves the closed-loop poles (eigenvalues of \( A - BK \)) to desired positions, making the system faster, more stable, and better damped without altering the plant itself.

<p align="center">
  <img src="acker_introduction.png" alt="Ackermann's Introduction Diagram" width="600"/>
</p>

---

## Review of State-Space Representation
- **Model**
  \[
  \dot{x}(t) = Ax(t) + Bu(t), \quad y(t) = Cx(t) + Du(t).
  \]
  Here \( x \in \mathbb{R}^n \), \( u \in \mathbb{R}^m \), \( y \in \mathbb{R}^p \).
- **Input–Output form (SISO).**
  \[
  G(s) = C (sI - A)^{-1} B + D = \frac{C \cdot \mathrm{adj}(sI - A) \cdot B}{\det(sI - A)} + D.
  \]
  The denominator \( \det(sI - A) \) is the **characteristic polynomial** of \( A \), so the poles of \( G(s) \) are eigenvalues of \( A \) (unless cancellations occur). The matrix \( I \) denotes the \( n \times n \) identity.

- **If \( D = 0 \) and \( C = 1 \), we have the following system:**

<p align="center">
  <img src="state_space.png" alt="State Space Diagram" width="400"/>
</p>

---

## Controllability
\((A, B)\) is **controllable** if we can move \( x(t) \) from any initial state to any final state in finite time with a suitable input.
- **Controllability matrix.**
  \[
  W_c = [B \ AB \ A^2B \ \dots \ A^{n-1}B].
  \]
  If \( \mathrm{rank}(W_c) = n \), the pair \((A, B)\) is controllable.

---

## Pole Placement Problem
Choose \( K \) so that the closed-loop characteristic polynomial equals a designer-chosen one:
\[
\Delta_{\text{new}}(s) = \prod_{i=1}^n (s - p_i) = s^n + \alpha_{n-1} s^{n-1} + \cdots + \alpha_0,
\]
- where \( \{p_i\} \) are the desired pole locations.
- Here, \( \Delta_{\text{new}}(s) \) is the **desired closed-loop characteristic polynomial**, whose roots are exactly the poles we want the system to have.

---

## Ackermann’s Method (with Formula)
Ackermann’s method gives a **direct closed-form** way to compute the state-feedback gain \( K \) for **SISO** controllable systems so that the closed-loop poles match a desired set. It avoids trial-and-error and is simple enough for hand or small scripts.

**Start from the desired closed-loop polynomial.** If the system order is \( n \) and the desired poles are \( p_1, \dots, p_n \), define
\[
\varphi(s) = (s - p_1)(s - p_2) \cdots (s - p_n) = s^n + \alpha_{n-1} s^{n-1} + \cdots + \alpha_1 s + \alpha_0.
\]
The numbers \( \alpha_0, \dots, \alpha_{n-1} \) are the polynomial coefficients determined by your chosen poles.

**Turn the polynomial into a matrix expression.** Replace \( s \) by the matrix \( A \):
\[
\varphi(A) = A^n + \alpha_{n-1} A^{n-1} + \cdots + \alpha_1 A + \alpha_0 I,
\]
where \( I \) is the \( n \times n \) identity. This operation is well-defined and standard in linear algebra.

**Build the controllability matrix.**
\[
W_c = [B \ AB \ A^2B \ \dots \ A^{n-1}B].
\]
For SISO, \( W_c \in \mathbb{R}^{n \times n} \). If \( \mathrm{rank}(W_c) = n \), then \((A, B)\) is controllable and \( W_c \) is invertible.

**Ackermann’s formula (SISO).** The feedback gain is obtained as
\[
K^{\mathsf{T}} = [0 \ \cdots \ 0 \ 1] \cdot W_c^{-1} \cdot \varphi(A).
\]
- The row vector \( [0 \ \cdots \ 0 \ 1] \) simply **selects** the correct linear combination to produce \( K^{\mathsf{T}} \).
- You may also see the formula written with \( \Delta_{\text{new}}(A) \) instead of \( \varphi(A) \); they are the same here.

## Example

Consider the SISO system
\[
A = \begin{bmatrix} 0 & 1 \\ -2 & -3 \end{bmatrix}, \qquad B = \begin{bmatrix} 0 \\ 1 \end{bmatrix}, \qquad u = -Kx, \quad K = \begin{bmatrix} k_1 & k_2 \end{bmatrix}.
\]

#### Step 1 — Choose desired poles and polynomial.
Pick closed-loop poles at \( -2 \) and \( -4 \). Then
\[
\varphi(s) = (s + 2)(s + 4) = s^2 + 6s + 8.
\]

#### Step 2 — Build controllability matrix and check rank.
\[
W_c = [B \ AB], \quad AB = \begin{bmatrix} 1 \\ -3 \end{bmatrix}
\Rightarrow W_c = \begin{bmatrix} 0 & 1 \\ 1 & -3 \end{bmatrix},
\]
\( \det(W_c) = -1 \neq 0 \Rightarrow \mathrm{rank}(W_c) = 2 \) (controllable).

#### Step 3 — Compute \( \varphi(A) = A^2 + 6A + 8I \).
\[
A^2 = \begin{bmatrix} -2 & -3 \\ 6 & 7 \end{bmatrix},
\quad
\varphi(A) = \begin{bmatrix} -2 & -3 \\ 6 & 7 \end{bmatrix}
+ 6 \begin{bmatrix} 0 & 1 \\ -2 & -3 \end{bmatrix}
+ 8 \begin{bmatrix} 1 & 0 \\ 0 & 1 \end{bmatrix}
= \begin{bmatrix} 6 & 3 \\ -6 & -3 \end{bmatrix}.
\]

#### Step 4 — Apply Ackermann’s formula (SISO).
\[
W_c^{-1} = \frac{1}{-1} \begin{bmatrix} -3 & -1 \\ -1 & 0 \end{bmatrix}
= \begin{bmatrix} 3 & 1 \\ 1 & 0 \end{bmatrix},
\qquad
K^{\mathsf{T}} = [0 \ 1] \cdot W_c^{-1} \cdot \varphi(A)
= [0 \ 1] \begin{bmatrix} 3 & 1 \\ 1 & 0 \end{bmatrix} \begin{bmatrix} 6 & 3 \\ -6 & -3 \end{bmatrix}
= \begin{bmatrix} 6 & 3 \end{bmatrix}.
\]
Thus \( K = \begin{bmatrix} 6 & 3 \end{bmatrix} \).

#### Step 5 — Verify the closed-loop characteristic.
\[
A_{\text{CL}} = A - BK
\]
\[
A = \begin{bmatrix} 0 & 1 \\ -2 & -3 \end{bmatrix},
\quad
BK = \begin{bmatrix} 0 \\ 1 \end{bmatrix} \begin{bmatrix} 6 & 3 \end{bmatrix}
\]

Multiplying the two matrices gives
\[
A_{\text{CL}} = \begin{bmatrix} 0 & 1 \\ -8 & -6 \end{bmatrix}.
\]

\[
\det(sI - A_{\text{CL}}) = s^2 + 6s + 8
\Rightarrow \text{poles at } -2, -4 \text{ (as designed)}.
\]

---

### MATLAB — Method 1: Manual Ackermann (matrix formula)

This code explicitly carries out all the mathematical steps (building the controllability matrix \( W_c \), computing \( \varphi(A) \), and applying the formula) to calculate the gain \( K \).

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
# app_streamlit.py
import re
import streamlit as st

def render_math_text(text: str):
    """
    هر قطعه‌ی ریاضی (inline: $...$ یا display: $$...$$) را جدا کرده
    و با st.latex رندر می‌کند. باقی متن‌ها با st.write نمایش داده می‌شوند.
    """
    # الگوی تشخیص قطعات لاتک
    pattern = re.compile(r"(\$\$.*?\$\$|\$[^$]+\$)", re.DOTALL)
    parts = pattern.split(text)

    for part in parts:
        if not part:
            continue
        if part.startswith('$$') and part.endswith('$$'):
            st.latex(part[2:-2])  # محتوای داخل $$...$$
        elif part.startswith('$') and part.endswith('$'):
            st.latex(part[1:-1])  # محتوای داخل $...$
        else:
            # متن عادی
            st.write(part)

st.title("LQR Example (LaTeX safe rendering)")

# ⚠️ بهتر است برای راحتی از raw string استفاده کنیم تا نیازی به 4 تا بک‌اسلش نباشد.
text = r"""
The Linear Quadratic Regulator (LQR) gain for the system is:

$$ K = \begin{bmatrix} 0.236 & 0.236 \end{bmatrix} $$

The solution also provides additional information:

\( S \) (the solution to the continuous-time algebraic Riccati equation) is:
$$ S = \begin{bmatrix} 1.236 & 0.236 \\ 0.236 & 0.236 \end{bmatrix} $$

The eigenvalues of the closed-loop system are \( -1 \) and \( -2.236 \).
"""

render_math_text(text)

// frontend/public/content/ackermann.js
// Export an array of { id, title, questionHtml, answerHtml }

const ackermannMethodQuestions = [
    {
      id: 1,
      title: "Question 1 — 2×2 Ackermann",
      questionHtml: `
        <p><strong>System:</strong> SISO state-space
        \\[
          \\dot{x}=Ax+Bu,\\quad y=Cx,
        \\]
        \\[
          A=\\begin{bmatrix}1&1\\\\1&2\\end{bmatrix},\\;
          B=\\begin{bmatrix}1\\\\0\\end{bmatrix},\\;
          C=\\begin{bmatrix}1&0\\end{bmatrix}.
        \\]
        </p>
        <p><strong>Tasks:</strong></p>
        <ol>
          <li>Compute the open-loop characteristic polynomial and show the system is unstable.</li>
          <li>Choose \\(\\Delta_{\\rm des}(s)=s^2+11s+30\\) (poles at \\(-5,-6\\)).</li>
          <li>Use Ackermann’s formula to find \\(K\\) such that
          \\[\\mathrm{eig}(A-BK)=\\{-5,-6\\}.\\]</li>
        </ol>
      `,
      answerHtml: `
        <p><strong>Solution — Key steps</strong></p>
        <ol>
          <li><em>Open-loop:</em>
            \\[
              \\det(sI-A)=\\det\\begin{bmatrix}s-1&-1\\\\-1&s-2\\end{bmatrix}
              = s^2-3s+1,
            \\]
            roots \\(\\approx 2.618,\\ 0.382\\Rightarrow\\) unstable.
          </li>
          <li><em>Controllability:</em>
            \\[
              \\mathcal C=[B\\;AB]=\\begin{bmatrix}1&1\\\\0&1\\end{bmatrix},\\quad
              \\mathcal C^{-1}=\\begin{bmatrix}1&-1\\\\0&1\\end{bmatrix}.
            \\]
          </li>
          <li><em>Evaluate</em> \\(\\Delta_{\\rm des}(A)\\):
            \\[
              A^2=\\begin{bmatrix}2&3\\\\3&5\\end{bmatrix},\\quad
              \\Delta_{\\rm des}(A)=A^2+11A+30I=
              \\begin{bmatrix}43&14\\\\14&57\\end{bmatrix}.
            \\]
          </li>
          <li><em>Ackermann (SISO):</em>
            \\[
              K^\\top=e_2^\\top\\,\\mathcal C^{-1}\\,\\Delta_{\\rm des}(A)
              =[0\\;1]\\,\\begin{bmatrix}1&-1\\\\0&1\\end{bmatrix}
              \\begin{bmatrix}43&14\\\\14&57\\end{bmatrix}
              =[14\\;57],
            \\]
            hence \\[\\boxed{K=[\\,14\\;\\ 57\\,]}\\]
          </li>
          <li><em>Check:</em> eigenvalues of \\(A-BK\\) are \\(-5\\) and \\(-6\\).</li>
        </ol>
      `,
    },
    {
      id: 2,
      title: "Question 2 — 3×3 Ackermann",
      questionHtml: `
        <p><strong>System:</strong>
        \\[
          \\dot{x}=Ax+Bu,\\quad y=Cx,
        \\]
        \\[
          A=\\begin{bmatrix}0&1&0\\\\0&0&1\\\\-1&-5&-6\\end{bmatrix},\\;
          B=\\begin{bmatrix}0\\\\0\\\\1\\end{bmatrix},\\;
          C=\\begin{bmatrix}1&0&0\\end{bmatrix}.
        \\]
        </p>
        <p><strong>Task:</strong> Place poles at \\(s_1=-10\\), \\(s_{2,3}=-2\\pm4j\\).  
        Use Ackermann’s formula to compute \\(K\\) so that
        \\[\\mathrm{eig}(A-BK)=\\{-10,-2\\pm4j\\}.\\]</p>
      `,
      answerHtml: `
        <p><strong>Solution — Key steps</strong></p>
        <ol>
          <li><em>Desired polynomial:</em>
            \\[
              \\Delta_{\\rm des}(s)=(s+10)\\big((s+2)^2+16\\big)
              = s^3 + 14s^2 + 60s + 200.
            \\]
          </li>
          <li><em>Controllability:</em> \\(\\mathcal C=[B\\;AB\\;A^2B]\\)
            with
            \\[
              AB=\\begin{bmatrix}0\\\\1\\\\-6\\end{bmatrix},\\quad
              A^2B=\\begin{bmatrix}1\\\\-6\\\\31\\end{bmatrix},\\quad
              \\mathcal C=
              \\begin{bmatrix}
                 0 &  1 &  1\\\\
                 0 &  1 & -6\\\\
                 1 & -6 & 31
              \\end{bmatrix}
              \\text{ (columns }[B\\;AB\\;A^2B]).
            \\]
            Rank\\((\\mathcal C)=3\\Rightarrow\\) controllable.
          </li>
          <li><em>Evaluate</em> \\(\\Delta_{\\rm des}(A)\\):
            \\[
              \\Delta_{\\rm des}(A)=A^3+14A^2+60A+200I.
            \\]
          </li>
          <li><em>Ackermann (SISO):</em>
            \\[
              K^\\top=e_3^\\top\\,\\mathcal C^{-1}\\,\\Delta_{\\rm des}(A)
              \\quad\\Longrightarrow\\quad
              \\boxed{K=\\begin{bmatrix}199 & 55 & 8\\end{bmatrix}}.
            \\]
          </li>
          <li><em>Check:</em>
            \\[
              A_{\\rm cl}=A-BK=
              \\begin{bmatrix}
                0&1&0\\\\
                0&0&1\\\\
                -200&-60&-14
              \\end{bmatrix},
            \\]
            which has eigenvalues \\(\\{-10,-2\\pm4j\\}\\).
          </li>
        </ol>
      `,
    }
  ];
  
  export default ackermannMethodQuestions;
  
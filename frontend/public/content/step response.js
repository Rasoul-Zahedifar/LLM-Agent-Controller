// frontend/public/content/step response.js

const stepResponseMethodQuestions = [
    {
      id: 1,
      title: "Question 1 — Underdamped Second-Order Step Response",
      questionHtml: `
        <p><strong>Given:</strong> standard 2nd-order system with
        \\(\\omega_n=7\\,\\text{rad/s}\\), \\(\\zeta=0.45\\).</p>
        <p>Transfer function:
        \\[
          G(s)=\\frac{\\omega_n^2}{s^2+2\\zeta\\omega_n s+\\omega_n^2}
          =\\frac{49}{s^2+6.3s+49}.
        \\]</p>
        <p><strong>Tasks:</strong></p>
        <ol>
          <li>Compute \\(\\omega_d=\\omega_n\\sqrt{1-\\zeta^2}\\).</li>
          <li>Peak time \\(t_p=\\pi/\\omega_d\\).</li>
          <li>Overshoot \\(M_p=\\exp\\!\\big(-\\tfrac{\\zeta\\pi}{\\sqrt{1-\\zeta^2}}\\big)\\times100\\%\\).</li>
          <li>Settling time (2%): \\(t_s\\approx\\tfrac{4}{\\zeta\\omega_n}\\).</li>
          <li>Rise time (0→100%): with
            \\(\\beta=\\tan^{-1}\\!(\\tfrac{\\sqrt{1-\\zeta^2}}{\\zeta})\\),
            compute \\(t_r=\\tfrac{\\pi-\\beta}{\\omega_d}\\).</li>
        </ol>
      `,
      answerHtml: `
        <p><strong>Solution — Key results</strong></p>
        <ol>
          <li>\\(\\omega_d=7\\sqrt{1-0.45^2}=7\\sqrt{0.7975}\\approx 6.2512\\,\\text{rad/s}.\\)</li>
          <li>\\(t_p=\\pi/\\omega_d\\approx\\pi/6.2512\\approx 0.5026\\,\\text{s}.\\)</li>
          <li>\\(M_p=\\exp\\!\\big(-\\tfrac{0.45\\pi}{\\sqrt{0.7975}}\\big)\\times100\\%\\approx 20.53\\%\\, .\\)</li>
          <li>\\(t_s\\approx\\tfrac{4}{0.45\\cdot7}=\\tfrac{4}{3.15}\\approx 1.270\\,\\text{s}.\\)</li>
          <li>
            \\(\\beta=\\tan^{-1}(\\tfrac{\\sqrt{0.7975}}{0.45})\\approx 1.1040\\,\\text{rad},\\quad<br>
            t_r=\\tfrac{\\pi-\\beta}{\\omega_d}\\approx\\tfrac{\\pi-1.1040}{6.2512}\\,\\text{s}.\\)
          </li>
        </ol>
        <p><strong>Summary:</strong> \\(\\omega_d\\approx6.2512\\,\\text{rad/s}\\), \\(t_p\\approx0.5026\\,\\text{s}\\),</p>
        <p>\\(M_p\\approx20.53\\%\\), \\(t_s\\approx1.270\\,\\text{s}\\), \\(t_r\\approx0.3260\\,\\text{s}\\).</p>
      `,
    },
    {
      id: 2,
      title: "Question 2 — Critically Damped Second-Order System",
      questionHtml: `
        <p><strong>Closed-loop characteristic equation:</strong>
        \\[
          (1+k)s^2+(2+4k)s+2=0.
        \\]</p>
        <p><strong>Goal:</strong> For critical damping \\(\\zeta=1\\), find the settling time.</p>
        <p><strong>Notes:</strong></p>
        <ul>
          <li>Put into \\(s^2+2\\zeta\\omega_n s+\\omega_n^2=0\\).</li>
          <li>Use 2% approximation \\(t_s\\approx\\tfrac{4}{\\zeta\\omega_n}\\).</li>
          <li>(Optional) Exact 2% time from \\(e^{-\\omega_n t}(1+\\omega_n t)=0.02\\).</li>
        </ul>
      `,
      answerHtml: `
        <p><strong>Solution — Settling time at \\(\\zeta=1\\)</strong></p>
        <ol>
          <li><em>Standard form:</em> divide by \\((1+k)\\):
            \\[
              s^2+\\frac{2+4k}{1+k}s+\\frac{2}{1+k}=0
              \\equiv s^2+2\\zeta\\omega_n s+\\omega_n^2,
            \\]
            hence \\(2\\zeta\\omega_n=\\tfrac{2+4k}{1+k}\\), \\(\\omega_n^2=\\tfrac{2}{1+k}\\).</li>
          <li><em>Critical damping \\(\\zeta=1\\):</em>
            \\(2\\omega_n=\\tfrac{2+4k}{1+k}\\Rightarrow\\omega_n=\\tfrac{1+2k}{1+k}\\),
            \\[
              k=\\frac{\\sqrt{5}-1}{4}\\approx0.309016,\\quad
              \\omega_n=\\sqrt{\\tfrac{2}{1+k}}\\approx1.236068\\,\\text{rad/s}.
            \\]</li>
          <li><em>Settling time (2% approx):</em>
            \\[
              t_s\\approx\\frac{4}{\\zeta\\omega_n}=\\frac{4}{1\\cdot1.236068}\\approx3.2361\\,\\text{s}.
            \\]</li>
          <li><em>Exact 2% (critical step):</em> solve \\(e^{-\\omega_n t}(1+\\omega_n t)=0.02\\Rightarrow t\\approx\\tfrac{5.834}{\\omega_n}\\)
            \\[
              t_s^{\\text{exact}}\\approx\\frac{5.834}{1.236068}\\approx4.7198\\,\\text{s}.
            \\]</li>
        </ol>
        <p><strong>Summary:</strong> \\(k=\\tfrac{\\sqrt{5}-1}{4}\\approx0.309016\\), \\(\\omega_n\\approx1.236068\\,\\text{rad/s}\\),</p>
        <p>\\(t_s\\approx3.236\\,\\text{s}\\) (approx), \\(t_s\\approx4.720\\,\\text{s}\\) (exact 2%).</p>
      `,
    }
  ];
  
  export default stepResponseMethodQuestions;
  
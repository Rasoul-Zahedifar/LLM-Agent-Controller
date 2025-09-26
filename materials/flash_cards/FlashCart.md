qa_list = [
    {
        "question": "What does the power of the denominator in the transfer function represent?",
        "answer": "It determines the order of the system.",
        "reasoning": ""
    },
    {
        "question": "How is the Type of a system determined?",
        "answer": "By the number of integrator poles (poles at the origin).",
        "reasoning": ""
    },
    {
        "question": "What is the steady-state error of a Type 1 system to a step input?",
        "answer": "The steady-state error will be zero.",
        "reasoning": ""
    },
    {
        "question": "What is the steady-state error of a Type 0 system to a ramp input?",
        "answer": "The steady-state error will be infinite.",
        "reasoning": ""
    },
    {
        "question": "What does rise time mean in the step response?",
        "answer": "The time it takes for the output to change from 10% to 90% of the final value.",
        "reasoning": ""
    },
    {
        "question": "What is the effect of adding a pole near the origin on the time response?",
        "answer": "The system becomes slower and the settling time increases.",
        "reasoning": "Because a pole near the origin creates an exponential term with a small rate (e^(-at) with small a). This term decays very slowly, making the system response take longer to reach steady state."
    },
    {
        "question": "What is the effect of adding a zero near the origin on the time response?",
        "answer": "The initial speed of the system increases, but overshoot and oscillations also increase.",
        "reasoning": "A zero near the origin amplifies the input at early times (acts like a derivative), causing a faster initial response, but since more energy is injected, overshoot increases as well."
    },
    {
        "question": "In a Bode plot, what does a slope of −20 dB/dec indicate?",
        "answer": "The presence of a first-order pole.",
        "reasoning": ""
    },
    {
        "question": "In the Nyquist criterion, what is the condition for stability?",
        "answer": "The number of encirclements around the point (−1, j0) must equal the number of poles of the system in the right half-plane.",
        "reasoning": ""
    },
    {
        "question": "In the Routh-Hurwitz criterion, what condition is necessary for complete stability?",
        "answer": "All the coefficients in the first column of the table must be positive.",
        "reasoning": ""
    },
    {
        "question": "What is the steady-state error of a Type 2 system to a ramp input?",
        "answer": "Zero.",
        "reasoning": ""
    },
    {
        "question": "What role does the damping ratio (ζ) play in the transient response?",
        "answer": "It determines the size of oscillation and overshoot; the larger ζ is, the smaller the oscillation.",
        "reasoning": ""
    },
    {
        "question": "What does the natural frequency (ωn) represent?",
        "answer": "The inherent oscillation speed of the system in the absence of damping.",
        "reasoning": "If ζ=0, the system oscillates only at the frequency ωn."
    },
    {
        "question": "If a pole of the system lies in the right half-plane (RHP), what happens?",
        "answer": "The system becomes unstable.",
        "reasoning": "Because a pole in the RHP produces an exponential term e^(pt) that grows without bound as t increases, causing the system response to diverge."
    },
    {
        "question": "If all poles are in the left half-plane but there is a repeated pole on the imaginary axis, what happens?",
        "answer": "The system becomes unstable.",
        "reasoning": "A single pole on the imaginary axis would produce sustained oscillations, but a repeated pole leads to terms like t·e^(jωt), which grow unbounded over time, making the system unstable."
    },
    {
        "question": "What is the role of dominant poles in the time response, and why do we usually focus only on them?",
        "answer": "Dominant poles determine the overall transient behavior (speed, oscillation, damping).",
        "reasoning": "The system response is a combination of exponentials (e^(p·t)); poles far to the left (large negative Re(p)) decay very quickly, so after a short time only the poles near the imaginary axis (dominant poles) remain significant in shaping the main transient behavior."
    },
    {
        "question": "In a Bode plot, what does a slope of −20 dB/dec indicate?",
        "answer": "The presence of a first-order pole.",
        "reasoning": "A first-order pole contributes a −20 dB/decade slope to the magnitude plot, because its transfer function magnitude decreases proportionally to 1/ω beyond the corner frequency."
    },
    {
        "question": "What does the gain margin represent in frequency domain analysis?",
        "answer": "It indicates how much the gain can be increased before the system becomes unstable.",
        "reasoning": ""
    },
    {
        "question": "What is the physical meaning of phase margin?",
        "answer": "It measures the system's tolerance to time delays before instability occurs.",
        "reasoning": ""
    },
    {
        "question": "What is the main advantage of LQR (Linear Quadratic Regulator) design?",
        "answer": "It provides optimal control that minimizes a quadratic cost function balancing performance and control effort.",
        "reasoning": ""
    },
    {
        "question": "In root locus design, what happens when a zero is added to the left of existing poles?",
        "answer": "It pulls the root locus branches toward the left, improving stability.",
        "reasoning": "Zeros attract the root locus, so adding a zero in the left half-plane moves the dominant poles further left, increasing stability margins."
    },
    {
        "question": "In root locus design, what happens when a pole is added to the left of existing poles?",
        "answer": "It pushes the root locus branches toward the right, reducing stability.",
        "reasoning": "Poles repel the root locus, so adding a pole in the left half-plane shifts the dominant poles toward the right and closer to the imaginary axis, decreasing stability margins."
    },
    {
        "question": "What is the primary effect of increasing the proportional gain ($K_p$ / K<sub>p</sub>) in a PID controller?",
        "answer": "It reduces rise time but increases overshoot and may cause oscillations.",
        "reasoning": "Higher $K_p$ (K<sub>p</sub>) makes the system respond faster to errors, but reduces damping and can lead to instability if too high."
    },
    {
        "question": "How does the integral gain ($K_i$ / K<sub>i</sub>) affect steady-state performance?",
        "answer": "It eliminates steady-state error but may increase settling time and cause integral windup.",
        "reasoning": "$K_i$ (K<sub>i</sub>) accumulates past errors over time, ensuring zero steady-state error, but can cause overshoot and slow response if not properly tuned."
    },
    {
        "question": "What is the main purpose of the derivative gain ($K_d$ / K<sub>d</sub>) in PID control?",
        "answer": "It reduces overshoot and improves stability by damping oscillations.",
        "reasoning": "$K_d$ (K<sub>d</sub>) predicts future error trends and provides phase lead, which increases damping and suppresses oscillations."
    },
    {
        "question": "What happens when $K_d$ (K<sub>d</sub>) is set too high in a PID controller?",
        "answer": "It can amplify high-frequency noise and make the system sensitive to measurement errors.",
        "reasoning": "Derivative action responds to rapid changes, so excessive $K_d$ (K<sub>d</sub>) amplifies noise and can lead to control signal chatter."
    }
]


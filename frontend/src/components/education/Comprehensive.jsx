// frontend/src/components/education/Comprehensive.jsx

import { Link, useParams } from "react-router-dom";
import Notes from "./Notes";
import VideoPlayer from "../video/VideoPlayer";
import whatIsAControlSystemVideo from "../../assets/static/whatIsAControlSystem/whatIsAControlSystem.mp4";
import openVsClosedLoopVideo from "../../assets/static/openVsClosedLoop/openVsClosedLoop.mp4";
import differentialToTransferFunction from "../../assets/static/differentialToTransferFunction/differentialToTransferFunction.mp4"
import blockDiagramRepresentation from "../../assets/static/blockDiagramRepresentation/blockDiagramRepresentation.mp4"
import blockDiagramReduction from "../../assets/static/blockDiagramReduction/blockDiagramReduction.mp4"
import stateSpaceRepresentation from "../../assets/static/stateSpace/stateSpaceRepresentation.mp4"
import mathematicalModelingVideo from "../../assets/static/mathematicalModeling/mathematicalModeling.mp4"
import linearization from "../../assets/static/linearization/linearization.mp4"
import timeResponseVideo from "../../assets/static/timeResponse/timeResponse.mp4"
import firstOrderResponseVideo from "../../assets/static/firstOrderResponse/firstOrderResponse.mp4"
import secondOrderResponseVideo from "../../assets/static/secondOrderResponse/secondOrderResponse.mp4"
import higherOrderResponseVideo from "../../assets/static/higherOrderResponse/higherOrderResponse.mp4"
import stabilityConcept from "../../assets/static/stabilityConcept/stabilityConcept.mp4"
import characteristicEquation from "../../assets/static/characteristicEquation/characteristicEquation.mp4"
import routhCriterion from "../../assets/static/routh/routhCriterion.mp4"
import steadyStateError from "../../assets/static/steadyStateError/steadyStateError.mp4"
import rootLocus from "../../assets/static/rootLocus/rootLocus.mp4"
import rootLocusCompensator from "../../assets/static/rootLocusCompensator/rootLocusCompensator.mp4"
import bodePlotVideo from "../../assets/static/bodePlot/bodePlot.mp4";
import nyquistVideo from "../../assets/static/nyquist/nyquist.mp4";
import relativeStabilityVideo from "../../assets/static/relativeStability/relativeStability.mp4"
import frequencyResponseDesign from "../../assets/static/frequencyResponseDesign/frequencyResponseDesign.mp4"
import pidControllers from "../../assets/static/pid/pidControllers.mp4"
import stateVsTransfer from "../../assets/static/stateTransferfunction/stateVsTransfer.mp4"
import observability from "../../assets/static/observability/observability.mp4"
import polePlacement from "../../assets/static/polePlacement/polePlacement.mp4"
import ackermannVideo from "../../assets/static/ackermann/ackermann.mp4";
import servo from "../../assets/static/servo/servo.mp4"
import stateObserver from "../../assets/static/stateObserver/stateObserver.mp4"
import regulatorSystem from "../../assets/static/regulatorSystems/regulatorSystem.mp4"
import optimalRegulatorSystems from "../../assets/static/quadraticControl/optimalRegulatorSystems.mp4"
import QuestionBank from "./QuestionBank";
import Accordion from "../common/Accordion/Accordion";
import Quiz from "./Quiz";
import "./style/Sections.css";

const video_urls = {
    "what-is-a-control-system": {"videoURL": whatIsAControlSystemVideo},
    "open-vs-closed-loop": {"videoURL": openVsClosedLoopVideo},
    "differential-to-transfer": {"videoURL": differentialToTransferFunction},
    "block-diagram": {"videoURL": blockDiagramRepresentation},
    "block-diagram-reduction": {"videoURL": blockDiagramReduction},
    "state-space-representation": {"videoURL": stateSpaceRepresentation},
    "mathematical-modeling": {"videoURL": mathematicalModelingVideo},
    "linearization": {"videoURL": linearization},
    "time-response-foundations": {"videoURL": timeResponseVideo},
    "first-order-response": {"videoURL": firstOrderResponseVideo},
    "second-order-response": {"videoURL": secondOrderResponseVideo},
    "higher-order-response": {"videoURL": higherOrderResponseVideo},
    "stability-concept": {"videoURL": stabilityConcept},
    "characteristic-equation": {"videoURL": characteristicEquation},
    "routh-hurwitz": {"videoURL": routhCriterion},
    "steady-state-error": {"videoURL": steadyStateError},
    "root-locus": {"videoURL": rootLocus},
    "root-locus-compensation": {"videoURL": rootLocusCompensator},
    "bode-plot": { "videoURL": bodePlotVideo}, 
    "nyquist": { "videoURL": nyquistVideo},
    "relative-stability": {"videoURL": relativeStabilityVideo},
    "frequency-response-design": {"videoURL": frequencyResponseDesign},
    "pid-controls": {"videoURL": pidControllers},
    "state-vs-transfer": {"videoURL": stateVsTransfer},
    "observability-controllability": {"videoURL": observability},
    "pole-placement": {"videoURL": polePlacement},
    "ackermann": {"videoURL": ackermannVideo},
    "servo-systems": {"videoURL": servo},
    "state-observers": {"videoURL": stateObserver},
    "regulator-systems-with-observers": {"videoURL": regulatorSystem},
    "quadratic-optimal-regulators": {"videoURL": optimalRegulatorSystems}
};

const titles = {
    'what-is-a-control-system': "What Is A Control System?",
    'open-vs-closed-loop': "Open vs Closed Loop Systems",
    'differential-to-transfer': "Differential Equations to Transfer Function Conversion",
    'block-diagram': "Block Diagram Representation",
    'block-diagram-reduction': "Block Diagram Reduction",
    'state-space-representation': "State-space Representation",
    'mathematical-modeling': "Mathematical Modeling of Dynamic Systems",
    'linearization': "Linearization of Nonlinear Mathematical Models",
    'time-response-foundations': "Time-Response Analysis and System Stability Foundations",
    'first-order-response': "First-order System Response",
    'second-order-response': "Second-order System Response",
    'higher-order-response': "Higher-order Systems Response",
    'stability-concept': "Stability Concept",
    'characteristic-equation': "Characteristic Equation",
    'routh-hurwitz': "Routh-Hurwitz Criterion",
    'steady-state-error': "Steady-state Error",
    'root-locus': "Root-locus Design",
    'root-locus-compensation': "Root-locus Compensation",
    'bode-plot': "Bode Plots and Frequency Response",
    'nyquist': "Nyquist Plot & Stability Criterion",
    'relative-stability': "Relative Stability",
    'frequency-response-design': "Frequency Response Design",
    'pid-controls': "PID Controls",
    'state-vs-transfer': "State vs Transfer Function",
    'observability-controllability': "Observability and Controllability",
    'pole-placement': "Pole Placement",
    'ackermann': "Ackermann's Formulas Notes",
    'servo-systems': "Design of Servo Systems",
    'state-observers': "State Observer",
    'regulator-systems-with-observers': "Regulator Systems With Observers", 
    'quadratic-optimal-regulators': "Quadratic Optimal Regulator Systems"
};

const suggestedVideos = {
    'what-is-a-control-system': [
        { title: "Introduction to Control Engineering, Syllabus and Applications of Control Engineering", videoId: "u7u49FE5H-c" },
        { title: "How Centrifugal Governors Work", videoId: "ASIl3HWTT4U" },
    ],
    'open-vs-closed-loop': [
        { title: "Control Systems Lectures - Closed Loop Control", videoId: "O-OqgFE9SD4" },
        { title: "Open vs Closed Loop Systems in Control Systems: A Detailed Comparison", videoId: "0hRcdNbbE30" }
    ],
    'differential-to-transfer': [
        {title: "Control Systems Lectures - Transfer Functions", videoId: "RJleGwXorUk"},
        {title: "Transfer Function Explained: Basics, Types, Properties, Pros & Cons", videoId: "_VPHICiPWOI"}
    ],
    'block-diagram': [
        {title: "Introduction to Block Diagrams", videoId: "IqxJpaKuQGo"},
    ],
    'block-diagram-reduction': [
        {title: "Block Diagram Reduction Rules - Part 1", videoId: "t_k7oRICmWo"},
        {title: "Block Diagram Reduction Rules - Part 2", videoId: "iLSb89PK_ec"},
        {title: "Block Diagram Reduction", videoId: "NUUGOgkOd1A"}
    ],
    'state-space-representation': [
        {title: "Introduction to State-Space Equations", videoId: "hpeKrMG-WP0"}
    ],
    'mathematical-modeling': [
        {title: "Mathematical Models of Control Systems: Differential Equation, Transfer Function & State Space Model", videoId: "6OFKVwy8Xac"}
    ],
    'linearization': [
        {title: "Linearizing Nonlinear Differential Equations Near a Fixed Point", videoId: "RCWkzzLgwf0"}
    ],
    'time-response-foundations': [
        {title: "Test Signals Explained: Need, Types, (Impulse, Step, Ramp, and Parabolic Signals)", videoId: "dPpMLThxSME"}
    ],
    'first-order-response': [
        {title: "Unit Step Response of First-Order Systems: Concepts, Derivation, and Graphical Understanding", videoId: "9_1nprBoEbo"}
    ],
    'second-order-response': [
        {title: "Second Order System Parameters Solved Examples : Rise Time, Peak Time, and Peak Overshoot", videoId: "jnXwfM2PEwM"},
        {title: "Rise Time of Second Order System: Basics, Definition, and Derivation", videoId: "1mh_r_BnJiI"},
        {title: "Settling Time of Second Order System: Basics, Definition, and Derivation", videoId: "CJDoxNcvSSM"}
    ],
    'higher-order-response': [
        {title: "The Concept of Dominant Pole", videoId: "_s1Z33VXjbU"}
    ],
    'stability-concept': [
        {title: "Introduction to System Stability and Control", videoId: "uqjKG32AkC4"}
    ],
    'characteristic-equation': [
        {title: "Characteristic Equation in Control System", videoId: "ASmFkpUXAqs"}
    ],
    'routh-hurwitz': [
        {title: "Routh-Hurwitz Criterion, An Introduction", videoId: "WBCZBOB3LCA"},
        {title: "Routh-Hurwitz Criteria", videoId: "cyannwIgg1E"}
    ],
    'steady-state-error': [
        {title: "Final Value Theorem and Steady State Error", videoId: "PXxveGoNRUw"},
        {title: "Steady State Error", videoId: "gR5nDxw5lds"}
    ],
    'root-locus': [
        {title: "What is Root Locus Plot?", videoId: "4cMHfTsPz3M"},
        {title: "The Root Locus Method - Introduction", videoId: "CRvVDoQJjYI"}
    ],
    'root-locus-compensation': [
        {title: "Designing a Lag Compensator with Root Locus", videoId: "vXwOzDs5xKY"},
        {title: "Designing a Lead Compensator with Root Locus", videoId: "NMpmb0ihoFo"}
    ],
    'bode-plot': [ 
        { title: "Control System Lectures - Bode Plots, Introduction", videoId: "_eh1conN6YM" },
        { title: "Bode Plot Explained: Basics, Procedure, Parameters, Stability, and Advantages", videoId: "h4tOpurJbyg" },
        { title: "Bode Plot Example", videoId: "WQzu2rnHG9A" }
    ],
    'nyquist': [ 
        { title: "The Nyquist Stability Criterion", videoId: "XRDqbEVO2w0" },
        { title: "Nyquist Stability Criterion, Part 1", videoId: "sof3meN96MA" },
        { title: "Nyquist Plot: Steps, Drawing Procedure, and Solved Example 1", videoId: "cS9EtUbLHBc" }
    ],
    'relative-stability': [
        {title: "Gain and Phase Margins Explained!", videoId: "ThoA4amCAX4"}
    ],
    'frequency-response-design': [
        {title: "Designing a Lead Compensator with Bode Plot", videoId: "rH44ttR3G4Q"},
        {title: "ECE320 Lecture 9-2: Frequency Response Design - Lag Compensator", videoId: "HTMDsm4lhV0"}
    ],
    'pid-controls': [
        {title: "PID Controller Explained", videoId: "fv6dLTEvl74"},
        {title: "PID Control - A brief introduction", videoId: "UR0hOmjaHp0"}
    ],
    'state-vs-transfer': [
        {title: "Transfer Function to Controllable Canonical Form (State Space)", videoId: "1XxpgJJJ0Jk"}
    ],
    'observability-controllability': [
        {title: "A Conceptual Approach to Controllability and Observability | State Space, Part 3", videoId: "BYvTEfNAi38&t=168s"},
        {title: "1. Controllability and Observability by Kalman's Test in State Space Analysis", videoId: "X0kKIkycwiI"}
    ],
    'pole-placement': [
        { title: "What is Pole Placement (Full State Feedback) | State Space, Part 2", videoId: "FXSpHy8LvmY" },
        { title: "Pole Placement (Lectures on Control Systems)", videoId: "RBKesSfhA7o" },
        { title: "Controller Design Using Pole Placement", videoId: "LYWYxdPwBNI" }
    ],
    'ackermann': [
        { title: "State space feedback 4 - Ackermann's approach to pole placement", videoId: "0mI9So8fTdk" },
        { title: "L29C: Ackermann's Formula", videoId: "9x55qQkF4Hg" },
        { title: "Unit4_4-Pole Placement Using Ackermanns Formula Method", videoId: "28EDyyb96pQ" }
    ],
    'servo-systems': [
        {title: "Type 1 Servo (reference tracking) for Plants with no Integrator – Inverted pendulum with MATLAB Code", videoId: "PlWwDDyQ7C0"}
    ],
    'state-observers': [
        {title: "An Introduction to State Observers", videoId: "Fj4xO0K19fE"}
    ],
    'regulator-systems-with-observers': [
        {title: "An Introduction to State Observers", videoId: "Fj4xO0K19fE"}
    ],
    'quadratic-optimal-regulators': [
        {title: "What Is Linear Quadratic Regulator (LQR) Optimal Control? | State Space, Part 4", videoId: "E_RDCFOlJx4"}
    ]
    
};

const SuggestedVideos = ({ videos }) => {
    return (
        <div className="suggested-videos-container">
            {videos.map((video, index) => (
                <a 
                    key={index} 
                    href={`https://www.youtube.com/watch?v=${video.videoId}`} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="suggested-video-card"
                >
                    <img 
                        src={`https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`} 
                        alt={video.title} 
                        className="suggested-video-thumbnail"
                    />
                    <div className="suggested-video-overlay">
                        <h3 className="suggested-video-title">{video.title}</h3>
                        <p className="suggested-video-play">Watch on YouTube</p>
                    </div>
                </a>
            ))}
        </div>
    );
};

const Comprehensive = () => {
    const { slug } = useParams();

    const items = [
        { title: "Read And Learn", content: <Notes justShowContents /> },
        { title: "See Questions", content: <QuestionBank justShowContents /> },
        { title: "Test Yourself", content: <Quiz justShowContents /> },
        { title: "Suggested Videos", content: <SuggestedVideos videos={suggestedVideos[slug] || []} /> }
    ];

    return (
        <div className="section-wrapper">
            <header className="section-header">
                <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
                <h1>{titles[slug]}</h1>
            </header>
            <div className="section-card">
                <div style={{ "maxWidth": "90%", "margin": "auto" }}>
                    <VideoPlayer videoURL={video_urls[slug]?.videoURL ?? ""} />
                </div>
                <Accordion items={items} />
            </div>
        </div>
    );
};

export default Comprehensive;
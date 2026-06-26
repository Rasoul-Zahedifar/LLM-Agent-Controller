// frontend/src/constants/learningPath.constants.js

import whatIsAControlSystemVideo from "../assets/static/whatIsAControlSystem/whatIsAControlSystem.mp4";
import openVsClosedLoopVideo from "../assets/static/openVsClosedLoop/openVsClosedLoop.mp4";
import differentialToTransferFunction from "../assets/static/differentialToTransferFunction/differentialToTransferFunction.mp4"
import blockDiagramRepresentation from "../assets/static/blockDiagramRepresentation/blockDiagramRepresentation.mp4"
import blockDiagramReduction from "../assets/static/blockDiagramReduction/blockDiagramReduction.mp4"
import stateSpaceRepresentation from "../assets/static/stateSpace/stateSpaceRepresentation.mp4";
import mathematicalModelingVideo from "../assets/static/mathematicalModeling/mathematicalModeling.mp4"
import linearization from "../assets/static/linearization/linearization.mp4"
import timeResponseVideo from "../assets/static/timeResponse/timeResponse.mp4"
import firstOrderResponseVideo from "../assets/static/firstOrderResponse/firstOrderResponse.mp4"
import secondOrderResponseVideo from "../assets/static/secondOrderResponse/secondOrderResponse.mp4"
import higherOrderResponseVideo from "../assets/static/higherOrderResponse/higherOrderResponse.mp4"
import stabilityConcept from "../assets/static/stabilityConcept/stabilityConcept.mp4"
import characteristicEquation from "../assets/static/characteristicEquation/characteristicEquation.mp4"
import routhCriterion from "../assets/static/routh/routhCriterion.mp4"
import steadyStateError from "../assets/static/steadyStateError/steadyStateError.mp4"
import rootLocus from "../assets/static/rootLocus/rootLocus.mp4"
import rootLocusCompensator from "../assets/static/rootLocusCompensator/rootLocusCompensator.mp4"
import bodePlotVideo from "../assets/static/bodePlot/bodePlot.mp4"
import nyquistVideo from "../assets/static/nyquist/nyquist.mp4"
import relativeStabilityVideo from "../assets/static/relativeStability/relativeStability.mp4"
import frequencyResponseDesign from "../assets/static/frequencyResponseDesign/frequencyResponseDesign.mp4"
import pidControllers from "../assets/static/pid/pidControllers.mp4"
import stateVsTransfer from "../assets/static/stateTransferfunction/stateVsTransfer.mp4"
import observability from "../assets/static/observability/observability.mp4"
import polePlacement from "../assets/static/polePlacement/polePlacement.mp4"
import ackermannVideo from "../assets/static/ackermann/ackermann.mp4";
import servo from "../assets/static/servo/servo.mp4"
import stateObserver from "../assets/static/stateObserver/stateObserver.mp4"
import regulatorSystem from "../assets/static/regulatorSystems/regulatorSystem.mp4"
import optimalRegulatorSystems from "../assets/static/quadraticControl/optimalRegulatorSystems.mp4"

export const VIDEO_URLS = {
  "what-is-a-control-system": { videoURL: whatIsAControlSystemVideo, voiceGender: "male" },
  "open-vs-closed-loop": { videoURL: openVsClosedLoopVideo, voiceGender: "male" },
  "differential-to-transfer": { videoURL: differentialToTransferFunction, voiceGender: "male" },
  "block-diagram": { videoURL: blockDiagramRepresentation, voiceGender: "male" },
  "block-diagram-reduction": { videoURL: blockDiagramReduction, voiceGender: "male" },
  "state-space-representation": {videoURL: stateSpaceRepresentation, voiceGender: "male"},
  "mathematical-modeling": { videoURL: mathematicalModelingVideo, voiceGender: "male" },
  "linearization": { videoURL: linearization, voiceGender: "male" },
  "time-response-foundations": { videoURL: timeResponseVideo, voiceGender: "male" },
  "first-order-response": { videoURL: firstOrderResponseVideo, voiceGender: "male" },
  "second-order-response": { videoURL: secondOrderResponseVideo, voiceGender: "male" },
  "higher-order-response": { videoURL: higherOrderResponseVideo, voiceGender: "male" },
  "stability-concept": { videoURL: stabilityConcept, voiceGender: "male" },
  "characteristic-equation": { videoURL: characteristicEquation, voiceGender: "male" },
  "routh-hurwitz": { videoURL: routhCriterion, voiceGender: "male" },
  "steady-state-error": { videoURL: steadyStateError, voiceGender: "male" },
  "root-locus": { videoURL: rootLocus, voiceGender: "male" },
  "root-locus-compensation": { videoURL: rootLocusCompensator, voiceGender: "male" },
  "bode-plot": { videoURL: bodePlotVideo, voiceGender: "male" },
  "nyquist": { videoURL: nyquistVideo, voiceGender: "male" },
  "relative-stability": { videoURL: relativeStabilityVideo, voiceGender: "male" },
  "frequency-response-design": {videoURL: frequencyResponseDesign, voiceGender: "female"},
  "pid-controls": { videoURL: pidControllers, voiceGender: "male" },
  "state-vs-transfer": {videoURL: stateVsTransfer , voiceGender: "male"},
  "observability-controllability": {videoURL: observability, voiceGender: "male"},
  "pole-placement": {videoURL: polePlacement, voiceGender: "male"},
  "ackermann": { videoURL: ackermannVideo, voiceGender: "male" },
  "servo-systems": {videoURL: servo, voiceGender: "male"},
  "state-observers": {videoURL: stateObserver, voiceGender: "female"},
  "regulator-systems-with-observers": {videoURL: regulatorSystem, voiceGender: "male"},
  "quadratic-optimal-regulators": {videoURL: optimalRegulatorSystems, voiceGender: "male"}
};

export const SHELL = {
  container: {
    width: "100vw",
    height: "100vh",
    background: "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 50%, #dee2e6 100%)",
    color: "#212529",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  },
  page: { flex: 1, display: "flex", overflow: "hidden" },

  sidebar: {
    width: 300,
    padding: "16px 12px",
    background: "rgba(255,255,255,0.9)",
    overflowY: "auto",
    borderRight: "1px solid rgba(0,0,0,0.1)",
  },

  contentWrap: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },

  stage: { flex: 1, display: "flex", flexDirection: "column" },
};

export const SECTION_KEYS = ["video", "notes", "qb", "quiz", "suggested"];

export const SECTION_LABELS = {
  video: "Video",
  notes: "Notes",
  qb: "QuestionBank",
  quiz: "Quiz",
  suggested: "Suggested",
};

export const LESSONS = [
  { id: "ackermann", title: "Ackermann's Formula", topic: "State Feedback / Pole Placement" },
  { id: "pole-placement", title: "Pole Placement", topic: "State Feedback / Design" },
];

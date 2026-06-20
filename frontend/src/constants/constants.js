// frontend/src/constants/constants.js

// In dev, default to same-origin so Vite can proxy /api (works on mobile LAN without hardcoding PC IP).
const configuredApiBase = import.meta.env.VITE_API_BASE_URL;
export const API_BASE_URL =
  configuredApiBase !== undefined && configuredApiBase !== ''
    ? configuredApiBase
    : import.meta.env.DEV
      ? ''
      : 'http://localhost:8000';

// FloatingChatBot Constants
export const ICON_SIZE = 60;
export const MARGIN = 25;
export const INITIAL_CHATBOX_HEIGHT = 420;
export const INITIAL_CHATBOX_WIDTH = 320;
export const MIN_CHATBOX_HEIGHT = INITIAL_CHATBOX_HEIGHT;
export const MIN_CHATBOX_WIDTH = INITIAL_CHATBOX_WIDTH;
export const INITIAL_FONT_SIZE = 14;
export const DRAG_THRESHOLD = 5;
export const SHAKE_THRESHOLD = 10;

// Notes Constants
export const COURSE_FILES = {
  'what-is-a-control-system': '/content/what-is-a-control-system.json',
  'open-vs-closed-loop': '/content/open-vs-closed-loop.json',
  'differential-to-transfer': '/content/differential-to-transfer-function.json',
  'block-diagram': '/content/block-diagram.json',
  'block-diagram-reduction': '/content/block-diagram-reduction.json',
  'state-space-representation': '/content/state-space-representation.json',
  'mathematical-modeling': '/content/mathematical-modeling.json',
  'linearization': '/content/linearization.json',
  'time-response-foundations': '/content/time-response-foundation.json',
  'first-order-response': '/content/first-order-response.json',
  'second-order-response': '/content/second-order-response.json',
  'higher-order-response': '/content/higher-order-response.json',
  'stability-concept': '/content/stability-concept.json',
  'characteristic-equation': '/content/characteristic-equation.json',
  'routh-hurwitz': '/content/routh-hurwitz.json',
  'steady-state-error': '/content/steady-state-error.json',
  'root-locus': '/content/root-locus.json',
  'root-locus-compensation': '/content/root-locus-compensators.json',
  'bode-plot':'/content/bode-plot.json',
  'nyquist':'/content/nyquist.json',
  'relative-stability':'/content/relative-stability.json',
  'frequency-response-design': '/content/frequency-response-design.json',
  'pid-controls': '/content/pid.json',
  'state-vs-transfer': '/content/state-vs-transfer-function.json',
  'observability-controllability': '/content/observability.json',
  'pole-placement': '/content/pole-placement.json',
  'ackermann': '/content/ackermann.json',
  'servo-systems': '/content/servo.json',
  'state-observers': '/content/stateObserver.json',
  'regulator-systems-with-observers': '/content/regulator-systems-with-observers.json',
  'quadratic-optimal-regulators': '/content/quadratic-control.json'
}

export const TITLES = {
  'what-is-a-control-system': 'What Is A Control System',
  'open-vs-closed-loop': 'Open-loop vs Closed-loop Systems',
  'differential-to-transfer': 'Differential Equation to Transfer Function Conversion',
  'block-diagram': 'Block Diagram Representation',
  'block-diagram-reduction': 'Block Diagram Reduction',
  'state-space-representation': 'State-space Representation',
  'mathematical-modeling': 'Mathematical Modeling of Dynamic Systems',
  'linearization': 'Linearization of Nonlinear Mathematical Models',
  'time-response-foundations': 'Time-Response Analysis and System Stability Foundations',
  'first-order-response': 'First-order System Response',
  'second-order-response': 'Second-order System Response',
  'higher-order-response': 'Higher-order System Response',
  'stability-concept': 'Concept of Stability',
  'characteristic-equation': 'Characteristic Equation',
  'routh-hurwitz': 'Routh-Hurwitz Stability Criterion',
  'steady-state-error': 'Steady State Error',
  'root-locus': 'Root Locus',
  'root-locus-compensation': 'Lead, Lag, and Lag-Lead Compensator Design',
  'bode-plot': 'Bode Plot',
  'nyquist': 'Nyquist',
  'relative-stability': 'Relative Stability',
  'frequency-response-design': 'Frequency Response Design',
  'pid-controls': 'PID Control Strategies',
  'state-vs-transfer': 'State vs Transfer Function',
  'observability-controllability': 'Observability and Controllability',
  'pole-placement': 'Pole Placement',
  'ackermann': "Ackermann's Formulas Notes",
  'servo-systmes': 'Design of Servo Systems',
  'state-observers': 'State Observers',
  'regulator-systems-with-observers': 'Regulator Systems With Observers',
  'quadratic-optimal-regulators': 'Quadratic Optimal Regulator Systems'
};

// DeltaLearningPath Config Constants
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

// Onboarding Constants
export const EDUCATION_LEVELS = [
  { value: 'undergrad', label: 'Undergraduate', emoji: '🎓', hasGrade: true, gradeRange: [1, 5] },
  { value: 'grad-master', label: 'Graduate (Master)', emoji: '👨‍🎓', hasGrade: true, gradeRange: [1, 3] },
  { value: 'grad-phd', label: 'Graduate (PhD)', emoji: '🔬', hasGrade: true, gradeRange: [1, 8] },
];

export const ONBOARDING_COURSES = [
  { value: 'linear-control', label: 'Linear Control', emoji: '📐' },
  { value: 'nonlinear-control', label: 'Nonlinear Control', emoji: '🌀' },
  { value: 'advanced-control', label: 'Advanced Control', emoji: '⚡' },
  { value: 'robust-control', label: 'Robust Control', emoji: '💪' },
  { value: 'optimal-control', label: 'Optimal Control', emoji: '🎯' },
  { value: 'adaptive-control', label: 'Adaptive Control', emoji: '🔄' },
];

export const ALL_INTERESTS = [
  // Page 1 - STEM
  { value: 'science', label: 'Science', emoji: '🔬', page: 0 },
  { value: 'math', label: 'Mathematics', emoji: '🔢', page: 0 },
  { value: 'technology', label: 'Technology', emoji: '💻', page: 0 },
  { value: 'engineering', label: 'Engineering', emoji: '⚙️', page: 0 },
  { value: 'physics', label: 'Physics', emoji: '⚛️', page: 0 },
  { value: 'chemistry', label: 'Chemistry', emoji: '🧪', page: 0 },
  { value: 'biology', label: 'Biology', emoji: '🧬', page: 0 },
  { value: 'robotics', label: 'Robotics', emoji: '🤖', page: 0 },
  { value: 'ai-ml', label: 'AI & Machine Learning', emoji: '🧠', page: 0 },
  { value: 'data-science', label: 'Data Science', emoji: '📊', page: 0 },
  
  // Page 2 - Arts & Humanities
  { value: 'arts', label: 'Arts', emoji: '🎨', page: 1 },
  { value: 'music', label: 'Music', emoji: '🎵', page: 1 },
  { value: 'reading', label: 'Reading', emoji: '📖', page: 1 },
  { value: 'writing', label: 'Writing', emoji: '✍️', page: 1 },
  { value: 'history', label: 'History', emoji: '🏛️', page: 1 },
  { value: 'languages', label: 'Languages', emoji: '🌍', page: 1 },
  { value: 'philosophy', label: 'Philosophy', emoji: '🤔', page: 1 },
  { value: 'literature', label: 'Literature', emoji: '📚', page: 1 },
  { value: 'theater', label: 'Theater', emoji: '🎭', page: 1 },
  { value: 'film', label: 'Film & Cinema', emoji: '🎬', page: 1 },
  
  // Page 3 - Sports & Activities
  { value: 'sports', label: 'Sports', emoji: '⚽', page: 2 },
  { value: 'fitness', label: 'Fitness', emoji: '💪', page: 2 },
  { value: 'dance', label: 'Dance', emoji: '💃', page: 2 },
  { value: 'gaming', label: 'Gaming', emoji: '🎮', page: 2 },
  { value: 'cooking', label: 'Cooking', emoji: '🍳', page: 2 },
  { value: 'photography', label: 'Photography', emoji: '📷', page: 2 },
  { value: 'travel', label: 'Travel', emoji: '✈️', page: 2 },
  { value: 'nature', label: 'Nature', emoji: '🌿', page: 2 },
  { value: 'yoga', label: 'Yoga & Meditation', emoji: '🧘', page: 2 },
  { value: 'outdoor', label: 'Outdoor Activities', emoji: '🏕️', page: 2 },
  
  // Page 4 - Business & Social
  { value: 'business', label: 'Business', emoji: '💼', page: 3 },
  { value: 'economics', label: 'Economics', emoji: '📈', page: 3 },
  { value: 'psychology', label: 'Psychology', emoji: '🧠', page: 3 },
  { value: 'sociology', label: 'Sociology', emoji: '👥', page: 3 },
  { value: 'politics', label: 'Politics', emoji: '🏛️', page: 3 },
  { value: 'environment', label: 'Environment', emoji: '🌍', page: 3 },
  { value: 'volunteering', label: 'Volunteering', emoji: '🤝', page: 3 },
  { value: 'leadership', label: 'Leadership', emoji: '👑', page: 3 },
  { value: 'entrepreneurship', label: 'Entrepreneurship', emoji: '🚀', page: 3 },
  { value: 'marketing', label: 'Marketing', emoji: '📣', page: 3 },
];

export const INTERESTS_PER_PAGE = 10;

// Available 3D avatar models
export const AVATAR_MODELS = [
  { value: 'male_avatar_num1', label: 'Steve', gender: 'male', preview: '/assets/static/appUI/male1_preview.png' },
  { value: 'male_avatar_num2', label: 'Micheal', gender: 'male', preview: '/assets/static/appUI/male2_preview.png' },
  { value: 'female_avatar_num1', label: 'Mary', gender: 'female', preview: '/assets/static/appUI/female1_preview.png' },
];

export const DEFAULT_MALE_AVATAR = 'male_avatar_num1';
export const DEFAULT_FEMALE_AVATAR = 'female_avatar_num1';

// LLM Model Constants
export const LLM_MODELS = [
  { value: 'gpt-5', label: 'GPT-5' },
  { value: 'gpt-4o', label: 'GPT-4o' },
  { value: 'deepseek-chat', label: 'DeepSeek Chat' },
  { value: 'claude-3.5-sonnet-20240620', label: 'Claude 3.5 Sonnet' },
];

export const DEFAULT_MODEL = 'gpt-4o';
export const DEFAULT_TEMPERATURE = 0.0;

// MathJax Constants
export const MATHJAX_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-mml-chtml.js';
export const MATHJAX_CDN_URL_ALT = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js';

// Time Constants
export const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000;

export const POPUP_TIMING = {
  DAILY_QUESTION_DELAY_MS: 5 * 60 * 1000,
  JOURNEY_IDLE_DELAY_MS: 30 * 1000,
};

export const SESSION_KEYS = {
  START_AT: 'app_session_start_at',
  RETURN_VISIT: 'app_return_visit_today',
  POPUP_SESSION_INIT: 'popup_session_init',
};

// File Upload Constants
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif'];

// Route Constants
export const ROUTES = {
  LOGIN: '/login',
  HOME: '/',
  PROFILE: '/profile',
  CONTROLLER: '/controller',
};

// LocalStorage Keys
export const STORAGE_KEYS = {
  TOKEN: 'token',
  USER_PROFILE: 'userProfile',
  USERNAME: 'username',
  LAST_CONTROLLER_RATING: 'lastControllerRating',
};

export const clearUserSession = () => {
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
  localStorage.removeItem(STORAGE_KEYS.USERNAME);
};


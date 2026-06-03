// frontend/src/components/education/Video.jsx
import { useParams, Link } from 'react-router-dom';
import VideoPlayer from '../video/VideoPlayer';
import Avatar from '../avatar/avatar';
import whatIsAControlSystemVideo from "../../assets/static/whatIsAControlSystem/whatIsAControlSystem.mp4";
import openVsClosedLoopVideo from "../../assets/static/openVsClosedLoop/openVsClosedLoop.mp4";
import differentialToTransferFunction from "../../assets/static/differentialToTransferFunction/differentialToTransferFunction.mp4";
import blockDiagramRepresentation from "../../assets/static/blockDiagramRepresentation/blockDiagramRepresentation.mp4";
import blockDiagramReduction from "../../assets/static/blockDiagramReduction/blockDiagramReduction.mp4";
import stateSpaceRepresentation from "../../assets/static/stateSpace/stateSpaceRepresentation.mp4";
import mathematicalModelingVideo from "../../assets/static/mathematicalModeling/mathematicalModeling.mp4";
import linearization from "../../assets/static/linearization/linearization.mp4";
import timeResponseVideo from "../../assets/static/timeResponse/timeResponse.mp4";
import firstOrderResponseVideo from "../../assets/static/firstOrderResponse/firstOrderResponse.mp4";
import secondOrderResponseVideo from "../../assets/static/secondOrderResponse/secondOrderResponse.mp4";
import higherOrderResponseVideo from "../../assets/static/higherOrderResponse/higherOrderResponse.mp4";
import stabilityConcept from "../../assets/static/stabilityConcept/stabilityConcept.mp4";
import characteristicEquation from "../../assets/static/characteristicEquation/characteristicEquation.mp4";
import routhCriterion from "../../assets/static/routh/routhCriterion.mp4";
import steadyStateError from "../../assets/static/steadyStateError/steadyStateError.mp4";
import rootLocus from "../../assets/static/rootLocus/rootLocus.mp4";
import rootLocusCompensator from "../../assets/static/rootLocusCompensator/rootLocusCompensator.mp4"
import bodePlotVideo from "../../assets/static/bodePlot/bodePlot.mp4";
import nyquistVideo from "../../assets/static/nyquist/nyquist.mp4";
import relativeStabilityVideo from "../../assets/static/relativeStability/relativeStability.mp4";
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
import { useContext, useEffect, useState } from 'react';
import { PageDataContext } from '../../PageDataContext';
import "./style/Sections.css";

// Video entries with voice gender for avatar model selection
const video_urls = {
  'what-is-a-control-system': { videoURL: whatIsAControlSystemVideo, voiceGender: 'male' },
  'open-vs-closed-loop': { videoURL: openVsClosedLoopVideo, voiceGender: 'male' },
  'differential-to-transfer': { videoURL: differentialToTransferFunction, voiceGender: 'male' },
  'block-diagram': { videoURL: blockDiagramRepresentation, voiceGender: 'female' },
  'block-diagram-reduction': { videoURL: blockDiagramReduction, voiceGender: 'male' },
  'state-space-representation': { videoURL: stateSpaceRepresentation, voiceGender: 'male' },
  'mathematical-modeling': { videoURL: mathematicalModelingVideo, voiceGender: 'female' },
  'linearization': { videoURL: linearization, voiceGender: 'male' },
  'time-response-foundations': { videoURL: timeResponseVideo, voiceGender: 'male' },
  'first-order-response': { videoURL: firstOrderResponseVideo, voiceGender: 'male' },
  'second-order-response': { videoURL: secondOrderResponseVideo, voiceGender: 'female' },
  'higher-order-response': { videoURL: higherOrderResponseVideo, voiceGender: 'female' },
  'stability-concept': { videoURL: stabilityConcept, voiceGender: 'male' },
  'characteristic-equation': { videoURL: characteristicEquation, voiceGender: 'male' },
  'routh-hurwitz': { videoURL: routhCriterion, voiceGender: 'female' },
  'steady-state-error': { videoURL: steadyStateError, voiceGender: 'male' },
  'root-locus': { videoURL: rootLocus, voiceGender: 'male' },
  'root-locus-compensation': {videoURL: rootLocusCompensator, voiceGender: 'female'},
  'bode-plot': { videoURL: bodePlotVideo, voiceGender: 'female' },
  'nyquist': { videoURL: nyquistVideo, voiceGender: 'female' },
  'relative-stability': { videoURL: relativeStabilityVideo, voiceGender: 'female' },
  'frequency-response-design': {videoURL: frequencyResponseDesign, voiceGender: 'female'},
  'pid-controls': {videoURL: pidControllers, voiceGender: 'female'},
  'state-vs-transfer': {videoURL: stateVsTransfer, voiceGender: 'male'},
  'observability-controllability': {videoURL: observability, voiceGender: 'male'},
  'pole-placement': {videoURL: polePlacement, voiceGender: 'male'},
  'ackermann': { videoURL: ackermannVideo, voiceGender: 'female' },
  'servo-systems': {videoURL: servo, voiceGender: 'male'},
  'state-observers': {videoURL: stateObserver, voiceGender: 'female'},
  'regulator-systems-with-observers': {videoURL: regulatorSystem, voiceGender: 'male'},
  'quadratic-optimal-regulators': {videoURL: optimalRegulatorSystems, voiceGender: 'male'}
}


const Video = ({ course_slug = '' }) => {
  const { slug: slug_2 } = useParams();
  const slug = course_slug && course_slug.trim() !== '' ? course_slug : slug_2;
  const [prevCurrTime, setPrevCurrTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [bodyAnimation, setBodyAnimation] = useState('hello');
  const [faceAnimation, setFaceAnimation] = useState(null);
  const pageDataContext = useContext(PageDataContext);
  const video = video_urls[slug];

  // Resolve avatar model from user profile + video voice gender
  const profile = JSON.parse(localStorage.getItem('userProfile') || '{}');
  const maleModel = `/models/${profile.avatar_3d_male || 'male_avatar_num1'}.glb`;
  const femaleModel = `/models/${profile.avatar_3d_female || 'female_avatar_num1'}.glb`;
  const avatarModelPath = video?.voiceGender === 'female' ? femaleModel : maleModel;

  const handlePlayStateChange = (playing) => {
    if (currentTime === 0) {
      setBodyAnimation('hello');
      setFaceAnimation(null);
    } else if (playing) {
      setBodyAnimation('teaching');
      setFaceAnimation('speaking');
    } else {
      setBodyAnimation('Idle');
      setFaceAnimation(null);
    }
  };

  useEffect(() => {
    if (currentTime - prevCurrTime >= 5) {
      setPrevCurrTime(currentTime);
      pageDataContext.setPageData({
        ...pageDataContext.pageData,
        data: {
          slug_2,
          slug,
          currentTime,
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTime]);

  if (!video) {
    return (
      <div className="section-wrapper edu-video-page">
        <header className="section-header edu-video-header">
          <div className="edu-video-topbar">
            <Link to={`/education/course/${slug}`} className="edu-video-nav-link">
              <span aria-hidden="true">&lt;</span>
              <span>Back to Course Menu</span>
            </Link>
          </div>
          <h1 className="edu-video-title">Educational Video for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        </header>
        <p className="edu-video-empty">No video found for this lesson.</p>
      </div>
    );
  }

  return (
    <div className="section-wrapper edu-video-page">
      <header className="section-header edu-video-header">
        <div className="edu-video-topbar">
          <Link to={`/education/course/${slug}`} className="edu-video-nav-link">
            <span aria-hidden="true">&lt;</span>
            <span>Back to Course Menu</span>
          </Link>
        </div>
        <h1 className="edu-video-title">Educational Video for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
      </header>

      <div className="edu-video-frame">
        <div className="edu-video-player-shell">
          <VideoPlayer
            videoURL={video.videoURL}
            setCurrentTime={setCurrentTime}
            onPlayStateChange={handlePlayStateChange}
          />
        </div>
        <Avatar
          isVisible={true}
          position="video-overlay"
          bodyAnimation={bodyAnimation}
          faceAnimation={faceAnimation}
          modelPath={avatarModelPath}
        />
      </div>
    </div>
  );
};

export default Video;

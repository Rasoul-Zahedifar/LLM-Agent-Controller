// frontend/src/components/education/Video.jsx
import { useParams, Link } from 'react-router-dom';
import VideoPlayer from '../video/VideoPlayer';
import ackermannVideo from "../../assets/static/ackermann/ackermann.mp4"
import polePlacementVideo from "../../assets/static/polePlacement/polePlacement.mp4"
import stepResponseVideo from "../../assets/static/stepResponse/stepResponse.mp4"
import bodePlotVideo from "../../assets/static/bodePlot/bodePlot.mp4"
import nyquistVideo from "../../assets/static/nyquist/nyquist.mp4"
import whatIsAControlSystemVideo from "../../assets/static/whatIsAControlSystem/whatIsAControlSystem.mp4";
import openVsClosedLoopVideo from "../../assets/static/openVsClosedLoop/openVsClosedLoop.mp4";
import differentialToTransferFunction from "../../assets/static/differentialToTransferFunction/differentialToTransferFunction.mp4"
import blockDiagramRepresentation from "../../assets/static/blockDiagramRepresentation/blockDiagramRepresentation.mp4"
import blockDiagramReduction from "../../assets/static/blockDiagramReduction/blockDiagramReduction.mp4"
import impulseResponse from "../../assets/static/impulseResponse/impulseResponse.mp4"
import stateSpaceRepresentation from "../../assets/static/stateSpace/stateSpaceRepresentation.mp4"
import routhCriterion from "../../assets/static/routh/routhCriterion.mp4"
import steadyStateError from "../../assets/static/steadyStateError/steadyStateError.mp4"
import rootLocus from "../../assets/static/rootLocus/rootLocus.mp4"
import stabilityConcept from "../../assets/static/stabilityConcept/stabilityConcept.mp4"
import characteristicEquation from "../../assets/static/characteristicEquation/characteristicEquation.mp4"
import linearization from "../../assets/static/linearization/linearization.mp4"
import relativeStabilityVideo from "../../assets/static/relativeStability/relativeStability.mp4"
import mathematicalModelingVideo from "../../assets/static/mathematicalModeling/mathematicalModeling.mp4"
import timeResponseVideo from "../../assets/static/timeResponse/timeResponse.mp4"
import firstOrderResponseVideo from "../../assets/static/firstOrderResponse/firstOrderResponse.mp4"
import secondOrderResponseVideo from "../../assets/static/secondOrderResponse/secondOrderResponse.mp4"
import { useContext, useEffect, useState } from 'react';
import { PageDataContext } from '../../PageDataContext';
import "./style/Sections.css";

const video_urls = {
    "ackermann": {
        "videoURL": ackermannVideo
    },
    "pole-placement": {
        "videoURL": polePlacementVideo
    },
    "step-response": {
        "videoURL": stepResponseVideo
    },
    "bode-plot": {
        "videoURL": bodePlotVideo
    },
    "nyquist": {
        "videoURL": nyquistVideo
    },
    "relative-stability": {
        "videoURL": relativeStabilityVideo
    },
    "what-is-a-control-system": {
        "videoURL": whatIsAControlSystemVideo
    },
    "open-vs-closed-loop": {
        "videoURL": openVsClosedLoopVideo
    },
    "differential-to-transfer": {
      "videoURL": differentialToTransferFunction
    },
    "block-diagram": {
      "videoURL": blockDiagramRepresentation
    },
    "block-diagram-reduction": {
      "videoURL": blockDiagramReduction
    },
    "impulse-response": {
      "videoURL": impulseResponse
  },
    "state-space-representation": {
      "videoURL": stateSpaceRepresentation
    },
    "routh-hurwitz": {
      "videoURL": routhCriterion
    },
    "steady-state-error": {
      "videoURL": steadyStateError
    },
    "root-locus": {
      "videoURL": rootLocus
    },
    "stability-concept": {
      "videoURL": stabilityConcept
    },
    "characteristic-equation": {
      "videoURL": characteristicEquation
    },
    "linearization": {
      "videoURL": linearization
    },
    "mathematical-modeling": {
      "videoURL": mathematicalModelingVideo
    },
    "time-response-foundations": {
      "videoURL": timeResponseVideo
    },
    "first-order-response": {
      "videoURL": firstOrderResponseVideo
    },
    "second-order-response": {
      "videoURL": secondOrderResponseVideo
    }
}


const Video = ({course_slug=""}) => {
  const { slug:slug_2 } = useParams();
  const slug = course_slug && course_slug.trim() !== "" ? course_slug : slug_2;
  const [prevCurrTime, setPrevCurrTime] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const pageDataContext = useContext(PageDataContext);
  const video = video_urls[slug];

  useEffect(()=>{
    if(currentTime-prevCurrTime >= 5){
      setPrevCurrTime(currentTime)
      pageDataContext.setPageData({
        ...pageDataContext.pageData,
        data:{
          slug_2,
          slug,
          currentTime,
        }
      })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTime])

  if(!video){
    return (
        <div className="section-wrapper">
          <header className="section-header">
            <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
          </header>
          No Video Found
        </div>
    )
  }

  return (
    <div className="section-wrapper">
      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
        <h1>Educational Video for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        <p>Watch the video to learn more about the topic.</p>
      </header>
      <VideoPlayer videoURL={video["videoURL"]} setCurrentTime={setCurrentTime}/>
    </div>
  );
};

export default Video;
import { useParams, Link } from 'react-router-dom';
import VideoPlayer from '../video/VideoPlayer';
import ackermannVideo from "../../assets/static/ackermann.mp4"
import polePlacementVideo from "../../assets/static/polePlacement.mp4"
import stepResponseVideo from "../../assets/static/stepResponse.mp4"

const video_urls = {
    "ackermann": {
        "videoURL": ackermannVideo
    },
    "pole-placement": {
        "videoURL": polePlacementVideo
    },
    "step response": {
        "videoURL": stepResponseVideo
    }
}


const Video = () => {
  const { slug } = useParams();
  const video = video_urls[slug]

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
      <VideoPlayer videoURL={video["videoURL"]}/>
    </div>
  );
};

export default Video;
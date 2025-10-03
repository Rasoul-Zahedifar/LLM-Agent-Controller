import { useParams, Link } from 'react-router-dom';
import VideoPlayer from './video/VideoPlayer';
import videoUrl from "../assets/static/sample1.mp4"

const Video = () => {
  const { slug } = useParams();

  return (
    <div className="section-wrapper">
      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
        <h1>Educational Video for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        <p>Watch the video to learn more about the topic.</p>
      </header>
      <VideoPlayer videoURL={videoUrl}/>
    </div>
  );
};

export default Video;
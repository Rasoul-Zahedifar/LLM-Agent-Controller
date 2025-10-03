<<<<<<< HEAD:frontend/src/components/Video.jsx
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

=======
// frontend/src/components/Video.jsx

import { useParams, Link } from 'react-router-dom';

const Video = () => {
  const { slug } = useParams();

  // Sample video embed (replace with actual URLs)
  const videoUrl = 'https://www.youtube.com/embed/dQw4w9WgXcQ'; // Placeholder

  return (
    <div className="section-wrapper">
      <header className="section-header">
        <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
        <h1>Educational Video for {slug.replace(/-/g, ' ').toUpperCase()}</h1>
        <p>Watch the video to learn more about the topic.</p>
      </header>
      <div className="video-container">
        <iframe
          width="560"
          height="315"
          src={videoUrl}
          title="Educational Video"
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        ></iframe>
      </div>
    </div>
  );
};

>>>>>>> 891238f1e7dc16b8ac0db0eb183beef93fb5ac0a:frontend/src/components/education/Video.jsx
export default Video;
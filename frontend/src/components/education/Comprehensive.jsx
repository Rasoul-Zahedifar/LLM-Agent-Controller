// frontend/src/components/education/Comprehensive.jsx

import { Link, useParams } from "react-router-dom";
import Notes from "./Notes";
import VideoPlayer from "../video/VideoPlayer";
import ackermannVideo from "../../assets/static/ackermann.mp4";
import polePlacementVideo from "../../assets/static/polePlacement.mp4";
import stepResponseVideo from "../../assets/static/stepResponse.mp4";
import BodePlotsVideo from "../../assets/static/BodePlots.mp4";
import QuestionBank from "./QuestionBank";
import Accordion from "../common/Accordion/Accordion";
import Quiz from "./Quiz";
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
    "Bode plot": { 
        "videoURL": BodePlotsVideo
    }

};

const titles = {
    'ackermann': "Ackermann's Formulas Notes",
    'step-response': 'Step Response Notes',
    'pole-placement': 'Pole Placement',
    'Bode plot': 'Bode Plots and Frequency Response'
};

const suggestedVideos = {
    'ackermann': [
        { title: "State space feedback 4 - Ackermann's approach to pole placement", videoId: "0mI9So8fTdk" },
        { title: "L29C: Ackermann's Formula", videoId: "9x55qQkF4Hg" },
        { title: "Unit4_4-Pole Placement Using Ackermanns Formula Method", videoId: "28EDyyb96pQ" }
    ],
    'pole-placement': [
        { title: "What is Pole Placement (Full State Feedback) | State Space, Part 2", videoId: "FXSpHy8LvmY" },
        { title: "Pole Placement (Lectures on Control Systems)", videoId: "RBKesSfhA7o" },
        { title: "Controller Design Using Pole Placement", videoId: "LYWYxdPwBNI" }
    ],
    'step-response': [ 
        { title: "The Step Response | Control Systems in Practice", videoId: "USH75nuHV6w" },
        { title: "Step Response of a System", videoId: "virn3Nnwb3A" },
        { title: "Step Response | 1st Order System | CS | Control Systems", videoId: "PobJ0HdB71g" }
    ],
    'Bode plot': [ 
        { title: "Control System Lectures - Bode Plots, Introduction", videoId: "_eh1conN6YM&list=PLUMWjy5jgHK24TCFwngV5MeiruHxt1BQR&index=2" },
        { title: "Bode Plot Explained: Basics, Procedure, Parameters, Stability, and Advantages", videoId: "h4tOpurJbyg&list=PLgwJf8NK-2e5RK504Ik6tATzea8DiYKh_" },
        { title: "Bode Plot Example", videoId: "WQzu2rnHG9A" }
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
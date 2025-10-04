// frontend/src/components/Comprehensive.jsx

import { Link, useParams } from "react-router-dom";
import Notes from "./Notes";
import VideoPlayer from "../video/VideoPlayer";
import ackermannVideo from "../../assets/static/ackermann.mp4"
import polePlacementVideo from "../../assets/static/polePlacement.mp4"
import stepResponseVideo from "../../assets/static/stepResponse.mp4"
import QuestionBank from "./QuestionBank";
import Accordion from "../common/Accordion/Accordion";
import Quiz from "./Quiz";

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

const titles = {
    'ackermann': "Ackermann's Formulas Notes",
    'step-response': 'Step Response Notes',
    'pole-placement': 'Pole Placement'
};

const suggestedVideos = {
    'ackermann': [
        { title: "State space feedback 4 - Ackermann's approach to pole placement", id: "0mI9So8fTdk" },
        { title: "Feedback Controller Using Pole Placement Technique (Ackermann's Formula)", id: "691j6SSUIK0" },
        { title: "State space feedback 5 - tutorial examples and use of MATLAB", id: "6EqSWI_bCjo" }
    ],
    'step-response': [
        { title: "The Step Response | Control Systems in Practice", id: "USH75nuHV6w" },
        { title: "A real control system - how to start designing", id: "Mbx5IMICS_Y" },
        { title: "Time Response Analysis of a Second Order System to Unit Step Input", id: "VwoToI7SSN0" }
    ],
    'pole-placement': [
        { title: "What is Pole Placement (Full State Feedback) | State Space, Part 2", id: "FXSpHy8LvmY" },
        { title: "Pole Placement using State Feedback", id: "RHm00y0A5Uc" },
        { title: "State Feedback Design using Pole Placement with MATLAB", id: "SCiSJ9aYea0" }
    ]
};

const Comprehensive = () => {
    const { slug } = useParams();

    // Normalize slug for video_urls if needed (e.g., for 'step-response')
    const normalizedSlug = slug === 'step-response' ? 'step response' : slug;

    const items = [
        {title: "Read And Learn", content: <Notes justShowContents/> },
        {title: "See Questions", content:  <QuestionBank justShowContents/> },
        {title: "Test Yourself", content:  <Quiz justShowContents/> }
    ]

    return (
        <div className="section-wrapper">
            <header className="section-header">
                <Link to={`/education/course/${slug}`} className="section-back-link">← Back to Menu</Link>
                <h1>{titles[slug]}</h1>
            </header>
            <div className="section-card">
                <div style={{"maxWidth":"90%", "margin":"auto"}}>
                    <VideoPlayer videoURL={video_urls[normalizedSlug]?.["videoURL"] ?? ""}/>
                </div>
                <Accordion items={items}/>
                <div className="suggested-videos">
                    <h2>Suggested High-Level Educational Videos</h2>
                    <div className="video-grid">
                        {suggestedVideos[slug]?.map((video, index) => (
                            <div key={index} className="video-card">
                                <iframe
                                    width="100%"
                                    height="315"
                                    src={`https://www.youtube.com/embed/${video.id}`}
                                    title={video.title}
                                    frameBorder="0"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                ></iframe>
                                <h3>{video.title}</h3>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Comprehensive;
// frontend/src/components/Comprehensive.jsx

import { Link, useParams } from "react-router-dom";
import Notes from "./Notes";
import VideoPlayer from "../video/VideoPlayer";
import ackermannVideo from "../../assets/static/ackermann.mp4"
import polePlacementVideo from "../../assets/static/polePlacement.mp4"
import stepResponseVideo from "../../assets/static/stepResponse.mp4"
import QuestionBank from "./QuestionBank";
import Accordion from "../common/Accordion/Accordion";
import Quiz from "../quiz/Quiz";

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

const Comprehensive = () => {
    const { slug } = useParams();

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
                    <VideoPlayer videoURL={video_urls[slug]["videoURL"] ?? ""}/>
                </div>
                <Accordion items={items}/>
            </div>
        </div>
    );
}

export default Comprehensive;
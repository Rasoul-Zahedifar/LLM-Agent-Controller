// frontend/src/components/controller/components/Results.tsx

import React, { useEffect } from "react";
import { IControllerMessage } from "../interface";


interface IResultsProp {
    results: IControllerMessage["results"]
    step_side: IControllerMessage["step_side"]
}

const Results = ({
    results,
    step_side
}: IResultsProp) => {
    useEffect(() => {
        const renderMath = async () => {
        // @ts-ignore
        if (typeof window !== 'undefined' && window.MathJax && window.MathJax.typesetPromise) {
            try {
                // @ts-ignore
                await window.MathJax.typesetPromise();
            } catch (err) {
                console.error("MathJax render error:", err);
            }
        }
        };

        renderMath();
    }, [results, step_side]);

    return (
        <div className="controler_results">
            {step_side.map((item, i) => {
                if(i <= item.step_idx){
                    return (
                        <div className="step_card" key={i}>
                            <div className="step_header">
                                <span className="step_counter">Step {item.step_idx + 1}/{item.total_steps}</span>
                                <h2>{item.title}</h2>
                            </div>
                            {item.feedback_md && <div className="step_feedback" dangerouslySetInnerHTML={{__html: item.feedback_md}} />}
                            {item.explainer_md && <div className="step_explainer"><strong>Your turn:</strong> <span dangerouslySetInnerHTML={{__html: item.explainer_md}} /></div>}
                            {item.question && <div className="step_question" dangerouslySetInnerHTML={{__html: item.question}} />}
                        </div>
                    )
                }
            })}

            {results.map((item, i) => (
                <div className="result" key={i}>
                    <div className="result_msg" key={i}>
                        {item.message}
                    </div>
                    <div className="result_images">
                        {item.images.map((img, j) => (
                            <div key={j} className="result_image">
                                <img src={img.url} alt={`result_image_${j}`} />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    )
}

export default Results;
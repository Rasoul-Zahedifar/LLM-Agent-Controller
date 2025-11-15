// frontend/src/components/controller/components/Results.tsx

import { useEffect } from "react";
import { IControllerMessage } from "../interface";


interface IResultsProp {
    type: "STEP" | "RESULT"
    results: IControllerMessage["results"]
    step_side: IControllerMessage["step_side"]
}

const Results = ({
    type,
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
    }, [results, step_side, type]);

    return (
        <div className="controler_results">
            {type=="STEP" && step_side.map((item, i) => {
                if(i <= item.step_idx){
                    return (
                        <div className="step_card" key={i}>
                            <h2>{item.title}</h2>
                            {item.feedback_md && <p>{item.feedback_md}</p>}
                            {item.explainer_md && <p>Your turn: {item.explainer_md}</p>}
                            {item.question && <p>{item.question}</p>}
                        </div>
                    )
                }
            })}

            {type=="RESULT" && results.map((item, i) => (
                <div key={i}>
                    <div className="resault" key={i}>
                        {item.message}
                    </div>
                    {item.images.map((img, j) => (
                        <div key={j} className="resault_image">
                            <img src={img.url}/>
                        </div>
                    ))}
                </div>
            ))}
        </div>
    )
}

export default Results;
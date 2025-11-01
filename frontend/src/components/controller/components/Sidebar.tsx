import { Link } from "react-router-dom";
import useFetchJson from "../../../hooks/useFetchJson";
import { ISidebar, ISidebarData } from "./ISidebar";
import { useEffect, useState } from "react";

const onDeleteSession = (id: string) => {
    fetch(`http://localhost:8000/api/controller/sessions/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: "t",
            id: id
        }),
      }).catch((e)=>{
        console.log(e)
      })
}

const Sidebar = ({
    isSidebarOpen,
}: ISidebar) => {
    const [data, setData] = useState<ISidebarData|null>(null);

    useEffect(() => {
        fetch("http://localhost:8000/api/controller/sidebar")
        .then(response => {
            if (!response.ok) {
            throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => setData(data))
        .catch(error => console.error('There has been a problem with your fetch operation:', error));
    }, []);


    if(!data) return

    return (
        <div className={`controller-sidebar ${isSidebarOpen ? 'open' : ''}`}>
            <div className="controller-sidebar-content">
                <Link to={"/"} className="controller-button">
                    ⬅ Back to Menu
                </Link>
                <select className="controller-select" value={data.models.find(item=>item.active)?.title}>
                    {data.models.map((item, i)=>(
                        <option key={i} value={item.value}>{item.title}</option>
                    ))}
                </select>
                <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={data.temperature}
                    // onChange={(e) => onTemperatureChange(parseFloat(e.target.value))}
                    className="controller-slider"
                />
                <button className="controller-button">➕ New Chat</button>
                <div className="controller-sessions">
                    {data.sessionsTitle.map((item) => (
                        <div key={item.id} className={`controller-session-item`}>
                            <button>{item.title}</button>
                            <button>🗑️</button>
                            {/* <button onClick={() => onSetActiveSession(item.id)}>{item.title}</button>
                            <button onClick={() => onDeleteSession(item.id)}>🗑️</button> */}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    )
}

export default Sidebar
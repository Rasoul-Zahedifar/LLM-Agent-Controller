import { Link } from "react-router-dom";
import { ISidebar, ISidebarData } from "../interface";
import { useCallback, useEffect, useState } from "react";
import SessionsList from "./SessionsList";

const Sidebar = ({
    isSidebarOpen,
    activeSessionID,
    setActiveSession,
}: ISidebar) => {
    const [data, setData] = useState<ISidebarData|null>(null);
    
    useEffect(() => {
        fetch("http://localhost:8000/api/controller/sidebar", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: "t"
            })
        })
        .then(response => {
            if (!response.ok) {
            throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => {
            if(data.session_titles.length > 0){
                setActiveSession(data.session_titles.at(0).id)
            }
            setData(data);
        })
        .catch(error => console.error('There has been a problem with your fetch operation:', error));
    }, []);

    const onDeleteSession = useCallback((id: string) => {
        fetch("http://localhost:8000/api/controller/sessions", {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: "t",
                id: id
            }),
          }).then(response=>{
            if (!response.ok) throw new Error('Network response was not ok');
            return response.json();
          })
          .then(data => {
            if(data.session_titles.length > 0){
                setActiveSession(data.session_titles.at(0).id)
            }
            setData(data);
            })
          .catch((e)=>{
            console.log(e)
          })
    }, [])

    const onAddSession = useCallback(() => {
        fetch("http://localhost:8000/api/controller/sessions", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: "t",
            }),
          }).then(response=>{
            if (!response.ok) throw new Error('Network response was not ok');
            return response.json();
          })
          .then(data => {
            setActiveSession(data.session_titles.at(0).id)
            setData(data);
            })
          .catch((e)=>{
            console.log(e)
          })
    }, [])

    if(!data) return

    return (
        <div className={`controller-sidebar ${isSidebarOpen ? 'open' : ''}`}>
            <div className="controller-sidebar-content">
                <Link to={"/"} className="controller-button">
                    ⬅ Back to Menu
                </Link>
                <select className="controller-select" value={data.models.active_model}>
                    {data.models.list.map((item, i)=>(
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
                <button className="controller-button" onClick={()=>onAddSession()}>➕ New Chat</button>
                <SessionsList 
                    session_titles={data.session_titles} 
                    active_session={activeSessionID ?? ""} 
                    onDeleteSession={(id)=>onDeleteSession(id)} 
                    onSetActiveSession={(id)=>setActiveSession(id)}
                    />
            </div>
        </div>
    )
}

export default Sidebar
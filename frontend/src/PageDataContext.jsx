import { createContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

export const PageDataContextProvider = ({children})=>{
    const [pageData, setPageData] = useState({});
    const location = useLocation();

    const updatePageData = (data)=>{
        setPageData({
            ...data,
            page: location.pathname
        })
    }
    
    useEffect(()=>{
        console.log(pageData)
    }, [pageData])

    return(
        <PageDataContext.Provider value={{pageData, setPageData:updatePageData}}>
            {children}
        </PageDataContext.Provider>
    )
}

export const PageDataContext = createContext();
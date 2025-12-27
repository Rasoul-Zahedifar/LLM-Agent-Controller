// frontend/src/PageDataContext.jsx

import { createContext, useState, useCallback } from 'react';
import { useLocation } from 'react-router-dom';

export const PageDataContextProvider = ({children})=>{
    const [pageData, setPageData] = useState({});
    const location = useLocation();

    const updatePageData = useCallback((data)=>{
        setPageData({
            ...data,
            page: location.pathname
        })
    }, [location.pathname]);

    return(
        <PageDataContext.Provider value={{pageData, setPageData:updatePageData}}>
            {children}
        </PageDataContext.Provider>
    )
}

export const PageDataContext = createContext();
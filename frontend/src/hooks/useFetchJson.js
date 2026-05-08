// frontend/src/hooks/useFetchJson.js

import { useEffect, useState } from "react";

export default function useFetchJson(url) {
    const [data, setData] = useState(null);

    useEffect(() => {
        if (!url) return;
        fetch(url)
        .then(response => {
            if (!response.ok) {
            throw new Error('Network response was not ok');
            }
            return response.json();
        })
        .then(data => setData(data))
        .catch(error => console.error('There has been a problem with your fetch operation:', error));
    }, [url]);

    return data
}
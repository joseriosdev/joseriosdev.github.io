export default class ApiCalls
{
    static async getResumeData(isSpanish)
    {
        const response = await fetch(`./data/${isSpanish ? 'spanish' : 'english'}.json`);
        if (!response.ok) throw new Error(`HTTP ${response.status} loading resume data`);
        return await response.json();
    }

    static async getDailyVerse()
    {
        const response = await fetch('https://beta.ourmanna.com/api/v1/get?format=json&order=daily');
        if (!response.ok) throw new Error(`HTTP ${response.status} loading the daily verse`);
        const data = await response.json();
        return data.verse.details;
    }

    static async getFeelsLike(latitude, longitude)
    {
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=apparent_temperature`);
        if (!response.ok) throw new Error(`HTTP ${response.status} loading the weather`);
        const data = await response.json();
        return data.current.apparent_temperature;
    }

    static async getLocation()
    {
        const response = await fetch('https://ipapi.co/json/');
        if (!response.ok) throw new Error(`HTTP ${response.status} loading the location`);
        return await response.json();
    }
}

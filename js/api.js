class ApiService {
    async fetchModels(apiUrl, apiKey) {
        if (!apiUrl || !apiKey) {
            throw new Error("API URL and Key are required.");
        }
        if (apiUrl.endsWith('/')) {
            apiUrl = apiUrl.slice(0, -1);
        }
        try {
            const response = await fetch(`${apiUrl}/v1/models`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                }
            });
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const data = await response.json();
            return data.data || [];
        } catch (error) {
            console.error('Error fetching models:', error);
            throw error;
        }
    }

    async fetchTranslation(apiUrl, apiKey, model, prompt) {
        if (apiUrl.endsWith('/')) {
            apiUrl = apiUrl.slice(0, -1);
        }
        try {
            const response = await fetch(`${apiUrl}/v1/chat/completions`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: model,
                    messages: [
                        { "role": "user", "content": prompt }
                    ],
                    temperature: 0.1 // Low temp for more deterministic translation
                })
            });
            if (!response.ok) {
                const errorBody = await response.text();
                throw new Error(`HTTP error! status: ${response.status}, body: ${errorBody}`);
            }
            const data = await response.json();
            return data.choices[0].message.content;
        } catch (error) {
            console.error(`Error fetching translation for model ${model}:`, error);
            throw error;
        }
    }
    
    cleanJsonString(str) {
        // Remove markdown code block fences
        let cleaned = str.trim();
        if (cleaned.startsWith('```json')) {
            cleaned = cleaned.substring(7);
        } else if (cleaned.startsWith('```')) {
            cleaned = cleaned.substring(3);
        }
        if (cleaned.endsWith('```')) {
            cleaned = cleaned.slice(0, -3);
        }
        return cleaned.trim();
    }
}

const api = new ApiService();
